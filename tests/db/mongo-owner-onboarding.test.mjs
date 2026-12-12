import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID,randomBytes,createHash} from 'node:crypto';
import mongoose from 'mongoose';
import {connectMongo} from '../../backend/db/mongo-foundation.mjs';
import {createApp} from '../../backend/app.mjs';
import {LOCAL_TEST_URI} from '../../backend/services/test-payment-orders.mjs';
const O=mongoose.mongo.ObjectId;
test('owner onboarding: authorization, immutable pending applications, revision review, atomic role grant and audit',async()=>{
 assert.equal(process.env.MONGODB_URI,LOCAL_TEST_URI);process.env.NODE_ENV='test';
 const {client,db}=await connectMongo(),ids=Array.from({length:5},()=>new O()),cookies=[],servers=[];
 const origin='http://localhost:3000',config={client,db,frontendOrigin:origin,secureCookies:false};
 const users=db.collection('users'),apps=db.collection('owner_verifications'),events=db.collection('owner_application_events');
 const base='/owner-onboarding',path=base+'/application',queue=base+'/reviews';
 async function start(enabled){const s=createApp({...config,enableOwnerOnboarding:enabled}).listen(0,'127.0.0.1');servers.push(s);await new Promise(r=>s.once('listening',r));return 'http://127.0.0.1:'+s.address().port+'/api';}
 async function call(url,p,method='GET',body,cookie,requestOrigin=origin){
  const res=await fetch(url+p,{method,headers:{origin:requestOrigin,'content-type':'application/json',...(cookie?{cookie}:{})},...(body===undefined?{}:{body:JSON.stringify(body)})});
  return {status:res.status,body:await res.json()};
 }
 const form={propertyName:'Synthetic Green Villa',city:'Test city',relationship:'owner',authorizedAdultRepresentative:true};
 try{
  for(let i=0;i<ids.length;i++){
   const userId=ids[i],token=randomBytes(32).toString('hex');cookies.push('ff_session='+token);
   await users.insertOne({_id:userId,email:randomUUID()+'@example.invalid',name:'Synthetic account',password:'unused-fixture',role:['user','user','admin','superadmin','superadmin'][i]});
   await db.collection('sessions').insertOne({tokenHash:createHash('sha256').update(token).digest('hex'),userId,createdAt:new Date(),expiresAt:new Date(Date.now()+3600000)});
  }
  const [guest,other,owner,admin,admin2]=cookies,off=await start(false),url=await start(true);
  assert.equal((await call(off,base+'/capabilities','GET',undefined,guest)).body.enabled,false);
  assert.equal((await call(off,path,'POST',form,guest)).status,404);
  assert.equal((await call(url,base+'/capabilities','GET',undefined,guest)).body.enabled,true);
  assert.equal((await call(url,path,'POST',form)).status,401);
  assert.equal((await call(url,path,'POST',form,guest,'https://wrong.example')).status,403);
  assert.equal((await call(url,path,'POST',{...form,role:'superadmin'},guest)).status,400);
  assert.equal((await call(url,path,'POST',{...form,authorizedAdultRepresentative:false},guest)).status,400);
  assert.equal((await call(url,path,'POST',{...form,city:{bad:true}},guest)).status,400);
  assert.equal((await call(url,path,'POST',form,owner)).status,409);
  const submissions=await Promise.all([call(url,path,'POST',form,guest),call(url,path,'POST',form,guest)]);
  assert.deepEqual(submissions.map(x=>x.status).sort(),[200,201]);
  const a=submissions[0].body.application;assert.equal(a.status,'pending');assert.equal(a.revision,1);
  assert.equal(submissions[1].body.application.id,a.id);
  assert.equal(await events.countDocuments({ownerId:ids[0],action:'submitted'}),1);
  assert.equal((await call(url,path,'POST',{...form,city:'Different city'},guest)).status,409);
  assert.equal((await call(url,path,'GET',undefined,other)).body.application,null);
  assert.equal((await call(url,'/management','GET',undefined,guest)).status,403);
  assert.equal((await call(url,queue,'GET',undefined,guest)).status,403);
  assert.equal((await call(url,queue,'GET',undefined,owner)).status,403);
  const review=queue+'/'+a.id,approve={decision:'approved',revision:1,authorityConfirmed:true,adultRepresentativeConfirmed:true};
  assert.equal((await call(url,review,'POST',approve,guest)).status,403);
  assert.equal((await call(url,review,'POST',{...approve,adultRepresentativeConfirmed:false},admin)).status,400);
  assert.equal((await call(url,review,'POST',{...approve,role:'superadmin'},admin)).status,400);
  const pending=await call(url,queue+'?status=pending','GET',undefined,admin);assert.equal(pending.status,200);assert.ok(pending.body.applications.some(x=>x.id===a.id));assert.equal(pending.body.applications.find(x=>x.id===a.id).password,undefined);
  const reject={decision:'rejected',revision:1,reason:'authority_not_verified'};
  assert.equal((await call(url,review,'POST',reject,admin)).body.application.status,'rejected');
  assert.equal((await call(url,review,'POST',reject,admin)).body.duplicate,true);
  assert.equal((await users.findOne({_id:ids[0]})).role,'user');
  const revised=(await call(url,path,'POST',{...form,relationship:'authorized_representative'},guest)).body.application;assert.equal(revised.id,a.id);assert.equal(revised.revision,2);
  assert.equal((await call(url,review,'POST',approve,admin)).status,409);
  const next={...approve,revision:2},results=await Promise.all([call(url,review,'POST',next,admin),call(url,review,'POST',next,admin2)]);
  assert.ok(results.every(r=>r.status===200&&r.body.application.status==='approved'));assert.equal(results.filter(r=>r.body.duplicate).length,1);
  assert.equal((await users.findOne({_id:ids[0]})).role,'admin');
  assert.equal((await call(url,'/auth/verify','GET',undefined,guest)).body.user.role,'admin');
  assert.equal((await call(url,'/management','GET',undefined,guest)).status,200);
  assert.equal((await call(url,queue,'GET',undefined,guest)).status,403);
  assert.equal(await events.countDocuments({ownerId:ids[0]}),4);
  assert.equal(await events.countDocuments({ownerId:ids[0],action:'approved'}),1);
  assert.equal((await call(url,review,'POST',{...reject,revision:2},admin)).status,409);
  assert.equal((await call(url,path,'POST',form,guest)).status,409);
  const restarted=await start(true),own=await call(restarted,path,'GET',undefined,guest);
  assert.equal(own.body.role,'admin');assert.equal(own.body.application.status,'approved');
  const otherApp=(await call(url,path,'POST',form,other)).body.application;
  await users.updateOne({_id:ids[1]},{$set:{disabled:true}});
  assert.equal((await call(url,queue+'/'+otherApp.id,'POST',approve,admin)).status,409);
  assert.equal((await apps.findOne({ownerId:ids[1]})).status,'pending');
  await users.updateOne({_id:ids[3]},{$set:{role:'user'}});
  assert.equal((await call(url,queue,'GET',undefined,admin)).status,403);
  assert.equal((await call(url,review,'POST',next,admin)).status,403);
  try{process.env.NODE_ENV='production';assert.throws(()=>createApp({...config,enableOwnerOnboarding:true}),/isolated local/);}
  finally{process.env.NODE_ENV='test'}
 }finally{
  for(const s of servers)await new Promise(r=>s.close(r));
  await events.deleteMany({ownerId:{$in:ids}});await apps.deleteMany({ownerId:{$in:ids}});await db.collection('sessions').deleteMany({userId:{$in:ids}});await users.deleteMany({_id:{$in:ids}});await client.close();
 }
});
