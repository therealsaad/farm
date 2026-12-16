import express from 'express';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import {randomBytes,createHash} from 'node:crypto';
import {holdReservation} from './services/reservations.mjs';
import {assertTestOrderMode,createTestPaymentOrder,readTestPaymentOrder} from './services/test-payment-orders.mjs';
import {WEBHOOK_PATH,MAX_WEBHOOK_BYTES,validateTestWebhookSecret,verifyTestWebhook} from './providers/payments/test-webhook.mjs';
import {settleVerifiedTestEvent} from './services/test-payment-settlement.mjs';
import {readTestCheckout,simulateTestCheckout} from './services/test-checkout.mjs';
import {cancelTestReservation,resolveTestRefund,listTestPayments} from './services/test-payment-operations.mjs';
import {assertOwnerOnboardingMode,readOwnerApplication,submitOwnerApplication,listOwnerApplications,reviewOwnerApplication} from './services/owner-onboarding.mjs';
import {listOwnerProperties,readOwnerProperty,createOwnerProperty,updateOwnerProperty,archiveOwnerProperty} from './services/owner-properties.mjs';
import {uploadMedia,listMedia,readMedia,moderationQueue,moderateMedia} from './services/property-media.mjs';
import {MAX_UPLOAD_BYTES} from './services/property-image.mjs';
import {getPublication,submitPublication,reviewQueue,reviewPublication} from './services/property-publication.mjs';
import {searchProperties,propertyDetail,publicPhoto,availability} from './services/property-discovery.mjs';
import {createConciergeTools} from './services/concierge-tools.mjs';
import {detectLanguage,tr,LANGUAGES} from '../lib/concierge-language.mjs';
import {validateChat,runConciergeChat} from './services/concierge-chat.mjs';
import {dashboardAnalytics,automationMonitor} from './services/dashboard-analytics.mjs';
import {receiveWorkflow,validateReceiverKey,receiverAuthorized,createSupport,workflowInbox} from './services/test-workflow-delivery.mjs';
import {schedulerTick} from './services/test-workflow-scheduler.mjs';
const {ObjectId}=mongoose.mongo;
const hash=v=>createHash('sha256').update(v).digest('hex');
const fail=(status,message)=>Object.assign(new Error(message),{status});
const safeUser=u=>({id:String(u._id),name:u.name,email:u.email,role:u.role,phone:u.phone||'',avatar:u.avatar||null});
const wrap=fn=>(req,res,next)=>Promise.resolve().then(()=>fn(req,res,next)).catch(next);
const cookieName='ff_session';
const sessionMs=24*60*60*1000;
const effectiveReservation=(r,now)=>({...r,status:r.status==='held'&&r.holdExpiresAt<=now?'expired':r.status});
const validEmail=v=>typeof v==='string'&&v.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
const validPassword=v=>typeof v==='string'&&v.length>=8&&Buffer.byteLength(v)<=72;
const cookieValue=req=>(req.headers.cookie||'').split(';').map(v=>v.trim()).find(v=>v.startsWith(cookieName+'='))?.slice(cookieName.length+1);
const tokenHash=req=>{const token=cookieValue(req);return /^[a-f0-9]{64}$/.test(token||'')?hash(token):null;};
export function createApp({client,db,frontendOrigin,secureCookies=true,enableTestPayments=false,testWebhookSecret=null,enableTestSettlement=false,enableTestCheckout=false,enableTestOperations=false,enableOwnerOnboarding=false,enableOwnerProperties=false,enablePropertyMedia=false,enablePropertyDiscovery=false,conciergeModel=null,conciergePlanner='native',externalPlaces=null,workflowReceiverKey=null,schedulerKey=null,schedulerRelayKey=null}){
 if(db.databaseName!=='funfarm_v2'||!frontendOrigin)throw Error('Invalid API configuration');
 if(enableTestPayments)assertTestOrderMode();
 if(testWebhookSecret!==null){if(!enableTestPayments)throw Error('Enable isolated test payments before test webhooks');validateTestWebhookSecret(testWebhookSecret);}
 if(enableTestSettlement&&(!enableTestPayments||testWebhookSecret===null||!client))throw Error('Test settlement requires isolated test payments, webhook secret and database client');
 if(enableTestCheckout&&!enableTestSettlement)throw Error('Test checkout requires test settlement');
 if(enableTestOperations&&!enableTestCheckout)throw Error('Test operations require test checkout');
 if(enableOwnerOnboarding){assertOwnerOnboardingMode();if(!client)throw Error('Owner onboarding requires database client');}
 if(enableOwnerProperties&&!enableOwnerOnboarding)throw Error('Owner properties require isolated owner onboarding');
 if(enablePropertyMedia&&!enableOwnerProperties)throw Error('Property media requires isolated owner properties');
 if(enablePropertyDiscovery&&!enablePropertyMedia)throw Error('Property discovery requires isolated property media');
 if(conciergeModel)assertTestOrderMode();
 if(workflowReceiverKey!==null){assertTestOrderMode();validateReceiverKey(workflowReceiverKey);if(!client)throw Error('Workflow receiver requires database client');}
 if(schedulerKey!==null){assertTestOrderMode();validateReceiverKey(schedulerKey);validateReceiverKey(schedulerRelayKey);if(!workflowReceiverKey||schedulerKey===workflowReceiverKey||schedulerKey===schedulerRelayKey||workflowReceiverKey===schedulerRelayKey)throw Error('Separate scheduler, receiver and relay credentials required');}
 const app=express(),users=db.collection('users'),sessions=db.collection('sessions');
 const cookieOptions={httpOnly:true,secure:secureCookies,sameSite:'lax',path:'/'};
 app.disable('x-powered-by');
 app.use((req,res,next)=>{
  res.set('Cache-Control','no-store');res.set('X-Content-Type-Options','nosniff');
  next();
 });
 if(workflowReceiverKey!==null){
  app.post('/internal/test-workflows/receive',(req,_res,next)=>{
   if(req.get('origin')||req.get('cookie')||!['127.0.0.1','::ffff:127.0.0.1','::1'].includes(req.socket.remoteAddress)||!receiverAuthorized(workflowReceiverKey,req.get('x-funfarm-receiver-key')))return next(fail(403,'Local workflow authentication required'));
   next();
  },express.json({limit:'4kb'}),wrap(async(req,res)=>res.json(await receiveWorkflow(db,req.body))));
 }
 if(schedulerKey!==null){
  app.post('/internal/test-workflows/tick',(req,_res,next)=>{
   if(req.get('origin')||req.get('cookie')||!['127.0.0.1','::ffff:127.0.0.1','::1'].includes(req.socket.remoteAddress)||!receiverAuthorized(schedulerKey,req.get('x-funfarm-scheduler-key')))return next(fail(403,'Local scheduler authentication required'));
   next();
  },express.json({limit:'1kb'}),wrap(async(req,res)=>{
   if(!req.body||Array.isArray(req.body)||Object.keys(req.body).length)throw fail(400,'Empty scheduler request required');
   const result=await schedulerTick(db,{secret:schedulerRelayKey});res.json(result);
  }));
 }
 // A provider-to-server route has its own authentication, not browser cookies.
 // Mount only the explicit test route before the browser Origin/JSON middleware.
 if(testWebhookSecret!==null){
  const singleHeader=(req,name)=>{
   const values=[];for(let i=0;i<req.rawHeaders.length;i+=2)if(req.rawHeaders[i].toLowerCase()===name)values.push(req.rawHeaders[i+1]);
   return values.length===1?values[0]:null;
  };
  app.post(WEBHOOK_PATH,(req,_res,next)=>{
   if(req.get('origin')||req.get('cookie'))return next(fail(403,'Server-to-server webhook only'));
   if(!/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(req.get('content-type')||''))return next(fail(415,'JSON content type required'));
   if(req.get('content-encoding')&&req.get('content-encoding').toLowerCase()!=='identity')return next(fail(415,'Compressed webhook bodies not supported'));
   next();
  },express.raw({type:'application/json',limit:MAX_WEBHOOK_BYTES,inflate:false}),wrap(async(req,res)=>{
   assertTestOrderMode();
   const event=verifyTestWebhook({rawBody:req.body,timestamp:singleHeader(req,'x-funfarm-timestamp'),signature:singleHeader(req,'x-funfarm-signature'),secret:testWebhookSecret});
   if(enableTestSettlement){
    const outcome=await settleVerifiedTestEvent(client,db,event);
    return res.json({success:true,mode:'test',verified:true,processed:true,...outcome});
   }
   res.json({success:true,mode:'test',verified:true,processed:false});
  }));
 }
 app.use((req,_res,next)=>{
  if(!['GET','HEAD','OPTIONS'].includes(req.method)&&req.get('origin')!==frontendOrigin)return next(fail(403,'Untrusted request origin'));
  next();
 });
 app.use(express.json({limit:'32kb'}));
 async function rate(key,max=10){
  const now=Date.now(),window=Math.floor(now/600000);
  const k=hash(key+':'+window),col=db.collection('auth_rate_limits');
  let r;
  try{r=await col.findOneAndUpdate({key:k},{$inc:{count:1},$setOnInsert:{expiresAt:new Date((window+2)*600000)}},{upsert:true,returnDocument:'after'});}
  catch(e){if(e.code!==11000)throw e;r=await col.findOneAndUpdate({key:k},{$inc:{count:1}},{returnDocument:'after'});}
  if((r?.value??r)?.count>max)throw fail(429,'Too many attempts. Try again later.');
 }
 async function issue(req,res,user){
  const previous=tokenHash(req);if(previous)await sessions.deleteOne({tokenHash:previous});
  const token=randomBytes(32).toString('hex'),now=new Date();
  await sessions.insertOne({tokenHash:hash(token),userId:user._id,createdAt:now,expiresAt:new Date(+now+sessionMs)});
  res.cookie(cookieName,token,{...cookieOptions,maxAge:sessionMs});
  return safeUser(user);
 }
 const protect=wrap(async(req,res,next)=>{
  const h=tokenHash(req);if(!h)throw fail(401,'Sign in required');
  const session=await sessions.findOne({tokenHash:h,expiresAt:{$gt:new Date()}});
  if(!session)throw fail(401,'Session expired');
  const user=await users.findOne({_id:session.userId},{projection:{password:0}});
  if(!user||user.disabled===true)throw fail(401,'Account unavailable');
  req.user=user;req.session=session;next();
 });
 app.get('/api/health',wrap(async(_req,res)=>{await db.command({ping:1});res.json({success:true});}));
 app.post('/api/auth/register',wrap(async(req,res)=>{
  const {name,email,password,confirmPassword}=req.body||{};
  if(typeof name!=='string'||name.trim().length<2||name.trim().length>100||!validEmail(email)||!validPassword(password)||password!==confirmPassword)throw fail(400,'Invalid registration details');
  const normalized=email.trim().toLowerCase();await rate('register:'+normalized,5);await rate('register:global',300);
  const user={name:name.trim(),email:normalized,password:await bcrypt.hash(password,12),role:'user',createdAt:new Date()};
  try{user._id=(await users.insertOne(user)).insertedId;}catch(e){if(e.code===11000)throw fail(409,'Account already exists');throw e;}
  res.status(201).json({success:true,user:await issue(req,res,user)});
 }));
 app.post('/api/auth/login',wrap(async(req,res)=>{
  const {email,password}=req.body||{};
  if(!validEmail(email)||typeof password!=='string'||Buffer.byteLength(password)>72)throw fail(401,'Invalid credentials');
  const normalized=email.trim().toLowerCase();await rate('login:'+normalized);await rate('login:global',1000);
  const user=await users.findOne({email:normalized});
  // A valid fixed bcrypt hash equalizes the missing-account comparison path.
  const digest=user?.password||'$2b$12$C6UzMDM.H6dfI/f/IKcEe.8Tbfzk8x8qW8HlaA3UGZ6LPgKg1H8Ey';
  const matches=await bcrypt.compare(password,digest);
  if(!user||user.disabled===true||!matches)throw fail(401,'Invalid credentials');
  res.json({success:true,user:await issue(req,res,user)});
 }));
 app.get('/api/auth/verify',protect,(req,res)=>res.json({success:true,user:safeUser(req.user)}));
 app.post('/api/auth/logout',wrap(async(req,res)=>{
  const h=tokenHash(req);if(h)await sessions.deleteOne({tokenHash:h});
  res.clearCookie(cookieName,cookieOptions);res.json({success:true});
 }));
 app.get('/api/profile',protect,(req,res)=>res.json({success:true,user:safeUser(req.user)}));
 app.patch('/api/profile',protect,wrap(async(req,res)=>{
  const fields={};
  if(typeof req.body?.name==='string'&&req.body.name.trim().length>=2&&req.body.name.trim().length<=100)fields.name=req.body.name.trim();
  if(typeof req.body?.phone==='string'&&/^[+0-9 ()-]{0,25}$/.test(req.body.phone))fields.phone=req.body.phone;
  if(!Object.keys(fields).length)throw fail(400,'No valid editable fields');
  await users.updateOne({_id:req.user._id},{$set:fields});
  res.json({success:true,user:safeUser({...req.user,...fields})});
 }));
 const propertyFields={slug:1,name:1,city:1,maxGuests:1,hourlyRatePaise:1,description:1,images:1,status:1};
 app.get('/api/properties',wrap(async(req,res)=>res.json({success:true,...await searchProperties(db,req.query,enablePropertyDiscovery)})));
 app.get('/api/properties/:slug',wrap(async(req,res)=>res.json({success:true,property:await propertyDetail(db,req.params.slug,enablePropertyDiscovery)})));
 app.get('/api/properties/:slug/availability',wrap(async(req,res)=>res.json({success:true,...await availability(db,req.params.slug,req.query,enablePropertyDiscovery)})));
 app.get('/api/public-property-photos/:mediaId/:variant',wrap(async(req,res)=>{
  const bytes=await publicPhoto(db,req.params.mediaId,req.params.variant,enablePropertyDiscovery);res.set('Content-Type','image/webp');res.set('Content-Disposition','inline');res.send(bytes);
 }));
 app.get('/api/external-discovery/capabilities',protect,(_req,res)=>res.json({success:true,enabled:!!externalPlaces}));
 if(externalPlaces){
  app.post('/api/external-discovery/search',protect,wrap(async(req,res)=>{
   await rate('external-search:'+String(req.user._id),6);await rate('external-search-global',30);
   res.json({success:true,places:await externalPlaces.search(req.body)});
  }));
  app.post('/api/external-discovery/photo',protect,wrap(async(req,res)=>{
   await rate('external-photo:'+String(req.user._id),30);await rate('external-photo-global',120);
   res.json({success:true,uri:await externalPlaces.photo(req.body)});
  }));
 }
 // Authenticated read-only tool gateway; no model credentials or write tools.
 const concierge=createConciergeTools(db,{availabilityEnabled:enablePropertyDiscovery});
 app.get('/api/concierge/capabilities',protect,(_req,res)=>res.json({success:true,inventory:true,availability:enablePropertyDiscovery,model:!!conciergeModel,planner:conciergeModel?conciergePlanner:null,languages:LANGUAGES}));
 app.post('/api/concierge/tools/:tool',protect,wrap(async(req,res)=>{
  const name=req.params.tool;
  if(!['search_inventory','get_property','check_availability'].includes(name))throw fail(404,'Unknown concierge tool');
  await rate('concierge:'+String(req.user._id),30);
  res.json({success:true,tool:name,result:await concierge[name](req.body)});
 }));
 let activeChat=false;
 if(conciergeModel)app.post('/api/concierge/chat',protect,wrap(async(req,res)=>{
  assertTestOrderMode();
  const messages=validateChat(req.body),language=detectLanguage(messages,req.body.language??'auto');
  if(activeChat)throw fail(429,'Local model is busy. Try again shortly.');
  activeChat=true;
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),100000);
  const closed=()=>controller.abort();res.once('close',closed);
  try{
   await rate('concierge-chat:'+String(req.user._id),8);
   await rate('concierge-chat-global',40);
   res.set('Content-Type','application/x-ndjson; charset=utf-8');res.set('X-Accel-Buffering','no');res.flushHeaders();
   for await(const event of runConciergeChat({provider:conciergeModel,tools:concierge,messages,language,signal:controller.signal,availabilityEnabled:enablePropertyDiscovery})){
    if(res.destroyed||controller.signal.aborted)break;
    res.write(JSON.stringify(event)+'\n');
   }
  }catch(e){
   if(!res.headersSent)throw e;
   if(!res.destroyed)res.write(JSON.stringify({type:'error',language,text:tr(language,'error')})+'\n');
  }finally{clearTimeout(timer);res.off('close',closed);activeChat=false;if(res.headersSent&&!res.destroyed)res.end();}
 }));
 app.post('/api/reservations/hold',protect,wrap(async(req,res)=>{
  const reservation=await holdReservation(client,db,req.user._id,req.body,{allowTestPublication:enablePropertyDiscovery});
  res.status(201).json({success:true,reservation});
 }));
 app.get('/api/reservations',protect,wrap(async(req,res)=>{
  const list=await db.collection('reservations').find({guestId:req.user._id}).sort({createdAt:-1}).limit(100).toArray();
  const now=new Date();res.json({success:true,reservations:list.map(r=>effectiveReservation(r,now))});
 }));
 if(enableTestPayments){
  app.post('/api/test/payments/orders',protect,wrap(async(req,res)=>{
   await rate('test-order:'+String(req.user._id),40);
   const result=await createTestPaymentOrder(client,db,req.user._id,req.body);
   res.status(result.created?201:200).json({success:true,mode:'test',order:result.order});
  }));
  app.get('/api/test/payments/orders/:orderId',protect,wrap(async(req,res)=>{
   res.json({success:true,mode:'test',order:await readTestPaymentOrder(db,req.user._id,req.params.orderId)});
  }));
 }
 app.get('/api/payment-capabilities',protect,(_req,res)=>res.json({success:true,testCheckout:enableTestCheckout,livePayments:false,...(enableTestOperations?{testOperations:true}: {})}));
 if(enableTestCheckout){
  app.get('/api/test/payments/checkout/:reservationId',protect,wrap(async(req,res)=>{
   await rate('test-checkout-read:'+String(req.user._id),300);
   res.json({success:true,checkout:await readTestCheckout(client,db,req.user._id,req.params.reservationId)});
  }));
  app.post('/api/test/payments/orders/:orderId/simulate',protect,wrap(async(req,res)=>{
   await rate('test-checkout-simulate:'+String(req.user._id),40);
   res.json({success:true,checkout:await simulateTestCheckout(client,db,req.user._id,req.params.orderId,req.body,testWebhookSecret)});
  }));
 }
 if(enableTestOperations){
  const requireSuperadmin=(req,_res,next)=>req.user.role==='superadmin'?next():next(fail(403,'Superadmin access required'));
  app.post('/api/test/payments/cancellations/:reservationId',protect,wrap(async(req,res)=>{
   if(Object.keys(req.body??{}).length)throw fail(400,'No cancellation fields accepted');
   await rate('test-cancel:'+String(req.user._id),30);
   res.json({success:true,result:await cancelTestReservation(client,db,req.user._id,req.params.reservationId)});
  }));
  app.get('/api/test/payments/admin',protect,requireSuperadmin,wrap(async(req,res)=>{
   res.json({success:true,mode:'test',orders:await listTestPayments(db,req.user._id)});
  }));
  app.post('/api/test/payments/admin/:orderId/resolve',protect,requireSuperadmin,wrap(async(req,res)=>{
   if(Object.keys(req.body??{}).length)throw fail(400,'No refund amount or status fields accepted');
   await rate('test-refund:'+String(req.user._id),30);
   res.json({success:true,result:await resolveTestRefund(client,db,req.user._id,req.params.orderId)});
  }));
 }
 app.get('/api/owner-onboarding/capabilities',protect,(_req,res)=>res.json({success:true,enabled:enableOwnerOnboarding}));
 if(enableOwnerOnboarding){
  const requireReviewer=(req,_res,next)=>req.user.role==='superadmin'?next():next(fail(403,'Superadmin access required'));
  app.get('/api/owner-onboarding/application',protect,wrap(async(req,res)=>{
   res.json({success:true,application:await readOwnerApplication(db,req.user._id),role:req.user.role});
  }));
  app.post('/api/owner-onboarding/application',protect,wrap(async(req,res)=>{
   await rate('owner-apply:'+String(req.user._id),10);
   const result=await submitOwnerApplication(client,db,req.user._id,req.body);
   res.status(result.duplicate?200:201).json({success:true,...result});
  }));
  app.get('/api/owner-onboarding/reviews',protect,requireReviewer,wrap(async(req,res)=>{
   res.json({success:true,...await listOwnerApplications(db,req.user._id,{status:req.query.status??'pending',cursor:req.query.cursor})});
  }));
  app.post('/api/owner-onboarding/reviews/:applicationId',protect,requireReviewer,wrap(async(req,res)=>{
   await rate('owner-review:'+String(req.user._id),60);
   res.json({success:true,...await reviewOwnerApplication(client,db,req.user._id,req.params.applicationId,req.body)});
  }));
 }
 app.get('/api/owner-properties/capabilities',protect,(_req,res)=>res.json({success:true,enabled:enableOwnerProperties}));
 if(enableOwnerProperties){
  app.get('/api/owner-properties',protect,wrap(async(req,res)=>{
   res.json({success:true,...await listOwnerProperties(db,req.user._id,req.query.cursor)});
  }));
  app.get('/api/owner-properties/:propertyId',protect,wrap(async(req,res)=>{
   res.json({success:true,property:await readOwnerProperty(db,req.user._id,req.params.propertyId)});
  }));
  app.post('/api/owner-properties',protect,wrap(async(req,res)=>{
   await rate('owner-property-write:'+String(req.user._id),60);
   const result=await createOwnerProperty(client,db,req.user._id,req.body);res.status(result.duplicate?200:201).json({success:true,...result});
  }));
  app.patch('/api/owner-properties/:propertyId',protect,wrap(async(req,res)=>{
   await rate('owner-property-write:'+String(req.user._id),60);
   res.json({success:true,property:await updateOwnerProperty(client,db,req.user._id,req.params.propertyId,req.body)});
  }));
  app.delete('/api/owner-properties/:propertyId',protect,wrap(async(req,res)=>{
   await rate('owner-property-write:'+String(req.user._id),60);
   res.json({success:true,...await archiveOwnerProperty(client,db,req.user._id,req.params.propertyId,req.body)});
  }));
 }
 app.get('/api/property-media/capabilities',protect,(_req,res)=>res.json({success:true,enabled:enablePropertyMedia}));
 if(enablePropertyMedia){
  app.get('/api/property-media/properties/:propertyId',protect,wrap(async(req,res)=>res.json({success:true,media:await listMedia(db,req.user._id,req.params.propertyId)})));
  app.post('/api/property-media/properties/:propertyId',protect,wrap(async(req,_res,next)=>{
   await rate('property-media-upload:'+String(req.user._id),30);
   if(!['image/jpeg','image/png','image/webp'].includes(req.get('content-type')))throw fail(415,'Only JPEG, PNG and WebP accepted');
   if(req.get('content-encoding')&&req.get('content-encoding')!=='identity')throw fail(415,'Compressed request unsupported');
   next();
  }),express.raw({type:['image/jpeg','image/png','image/webp'],limit:MAX_UPLOAD_BYTES,inflate:false}),wrap(async(req,res)=>{
   const result=await uploadMedia(client,db,req.user._id,req.params.propertyId,req.body,req.get('content-type'));res.status(result.duplicate?200:201).json({success:true,...result});
  }));
  app.get('/api/property-media/images/:mediaId/:variant',protect,wrap(async(req,res)=>{
   const bytes=await readMedia(db,req.user._id,req.user.role,req.params.mediaId,req.params.variant);res.set('Content-Type','image/webp');res.set('Content-Disposition','inline');res.send(bytes);
  }));
  app.get('/api/property-media/reviews',protect,wrap(async(req,res)=>res.json({success:true,...await moderationQueue(db,req.user._id,req.query.cursor)})));
  app.post('/api/property-media/reviews/:mediaId',protect,wrap(async(req,res)=>{
   await rate('property-media-review:'+String(req.user._id),60);res.json({success:true,...await moderateMedia(client,db,req.user._id,req.params.mediaId,req.body)});
  }));
 }
 app.get('/api/property-publication/capabilities',protect,(_req,res)=>res.json({success:true,enabled:enablePropertyDiscovery}));
 if(enablePropertyDiscovery){
  app.get('/api/property-publication/owner/:propertyId',protect,wrap(async(req,res)=>res.json({success:true,property:await getPublication(db,req.user._id,req.params.propertyId)})));
  app.post('/api/property-publication/owner/:propertyId',protect,wrap(async(req,res)=>{await rate('publish-submit:'+String(req.user._id),30);res.json({success:true,property:await submitPublication(client,db,req.user._id,req.params.propertyId,req.body)});}));
  app.get('/api/property-publication/reviews',protect,wrap(async(req,res)=>res.json({success:true,...await reviewQueue(db,req.user._id,req.query)})));
  app.post('/api/property-publication/reviews/:propertyId',protect,wrap(async(req,res)=>{await rate('publish-review:'+String(req.user._id),60);res.json({success:true,property:await reviewPublication(client,db,req.user._id,req.params.propertyId,req.body)});}));
 }
 app.get('/api/workflows/capabilities',protect,(_req,res)=>res.json({success:true,enabled:workflowReceiverKey!==null}));
 if(workflowReceiverKey!==null){
  app.get('/api/workflows/inbox',protect,wrap(async(req,res)=>res.json({success:true,items:await workflowInbox(db,req.user)})));
  app.get('/api/workflows/platform',protect,wrap(async(req,res)=>res.json({success:true,items:await workflowInbox(db,req.user,true)})));
  app.post('/api/workflows/support',protect,wrap(async(req,res)=>{await rate('test-support:'+String(req.user._id),6);res.status(201).json({success:true,ticket:await createSupport(client,db,req.user._id,req.body)})}));
 }
 app.get('/api/dashboard/analytics',protect,wrap(async(req,res)=>{
  if(Object.keys(req.query).some(k=>!['scope','days'].includes(k)))throw fail(400,'Unsupported analytics filter');
  await rate('dashboard-analytics:'+String(req.user._id),60);
  res.json({success:true,analytics:await dashboardAnalytics(db,req.user,req.query.scope??'customer',req.query.days??'30')});
 }));
 app.get('/api/dashboard/automation',protect,wrap(async(req,res)=>{
  if(req.user.role!=='superadmin')throw fail(403,'Superadmin access required');
  if(Object.keys(req.query).some(k=>k!=='status'))throw fail(400,'Unsupported monitor filter');
  await rate('dashboard-automation:'+String(req.user._id),60);
  res.json({success:true,monitor:await automationMonitor(db,req.user,req.query.status??'all')});
 }));
 app.get('/api/management',protect,wrap(async(req,res)=>{
  if(!['admin','superadmin'].includes(req.user.role))throw fail(403,'Management access required');
  const all=req.user.role==='superadmin',filter=all?{}:{ownerId:req.user._id};
  const properties=await db.collection('properties').find(filter,{projection:propertyFields}).limit(100).toArray();
  const reservations=await db.collection('reservations').find(all?{}:{propertyId:{$in:properties.map(p=>p._id)}}).sort({createdAt:-1}).limit(100).toArray();
  const now=new Date();res.json({success:true,properties,reservations:reservations.map(r=>effectiveReservation(r,now))});
 }));
 app.use((_req,_res,next)=>next(fail(404,'Not found')));
 app.use((err,_req,res,_next)=>{const status=Number.isInteger(err.status)&&err.status>=400&&err.status<500?err.status:500;if(status===500)console.error('API error:',err.name);res.status(status).json({success:false,message:status===500?'Internal service error':err.message});});
 return app;
}
