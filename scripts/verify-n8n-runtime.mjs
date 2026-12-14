import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {setTimeout as delay} from 'node:timers/promises';
import {connectMongo} from '../backend/db/mongo-foundation.mjs';
import {assertTestOrderMode} from '../backend/services/test-payment-orders.mjs';
import {holdReservation} from '../backend/services/reservations.mjs';
import {envelope} from '../backend/services/test-workflow-contract.mjs';
assertTestOrderMode();
if(process.env.CI!=='true'||process.env.FUNFARM_SHOWCASE_SEED!=='YES'||process.argv.slice(2).join(' ')!=='--fresh-ci')throw Error('Disposable CI fixture only');
const api='http://127.0.0.1:5000/api',origin='http://localhost:3000',webhook='http://127.0.0.1:5678/webhook/funfarm-showcase';
const request=async(path,cookie,body,expected=200)=>{
 const r=await fetch(api+path,{method:body?'POST':'GET',redirect:'error',signal:AbortSignal.timeout(10000),headers:{origin,...(cookie?{cookie}:{}),...(body?{'content-type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});
 assert.equal(r.status,expected,'HTTP status for '+path.split('/').slice(0,4).join('/'));
 return {data:await r.json(),cookie:r.headers.get('set-cookie')?.split(';')[0]};
};
const login=async role=>{const r=await request('/auth/login',null,{email:role+'@showcase.example.invalid',password:process.env['SHOWCASE_'+role.toUpperCase()+'_PASSWORD']});assert.ok(r.cookie);return r.cookie};
const {client,db}=await connectMongo();
let phase='fixture validation';
try{
 assert.equal(await db.collection('users').countDocuments({}),3);
 assert.equal(await db.collection('users').countDocuments({showcaseFixture:true}),3);
 assert.equal(await db.collection('properties').countDocuments({}),3);
 assert.equal(await db.collection('properties').countDocuments({showcaseFixture:true,publicationMode:'test'}),3);
 for(const name of ['reservations','test_payment_orders','test_outbox_events','test_workflow_events'])assert.equal(await db.collection(name).countDocuments({}),0);
 const guest=await db.collection('users').findOne({email:'guest@showcase.example.invalid',showcaseFixture:true,role:'user'}),property=await db.collection('properties').findOne({slug:'demo-sage-retreat',showcaseFixture:true,publicationMode:'test'});
 assert.ok(guest&&property);
 phase='real sandbox checkout';
 const guestCookie=await login('guest'),ownerCookie=await login('owner'),adminCookie=await login('admin');
 const start=new Date(Date.now()+3*3600000);
 const r=await holdReservation(client,db,guest._id,{propertyId:String(property._id),startsAt:start.toISOString(),endsAt:new Date(+start+4*3600000).toISOString(),guests:12,requestId:randomUUID()},{allowTestPublication:true});
 const {data:{order}}=await request('/test/payments/orders',guestCookie,{reservationId:String(r._id),requestId:randomUUID()},201);
 const {data:{checkout}}=await request('/test/payments/orders/'+order.id+'/simulate',guestCookie,{outcome:'success'});
 assert.equal(checkout.reservation.status,'confirmed');assert.equal(checkout.receipt.mode,'test');assert.equal(checkout.receipt.amountPaise,720000);
 console.log('PASS signed sandbox checkout and exact receipt');
 phase='scheduled n8n delivery';
 const event=await db.collection('test_outbox_events').findOne({entityId:r._id,type:'test.booking.confirmed',mode:'test'});
 assert.ok(event);const eventId=event.eventId,delivery=db.collection('test_workflow_deliveries');
 const support=(await request('/workflows/support',guestCookie,{category:'technical_issue',requestId:randomUUID()},201)).data.ticket;
 const supportId='support:'+support.id,reminderId='reminder:'+String(r._id);
 const deadline=Date.now()+190000;
 let monitor;
 // Never call the tick endpoint here: a genuine published Schedule Trigger must run.
 while(Date.now()<deadline){
  const row=await db.collection('test_outbox_events').findOne({eventId});
  const work=await db.collection('test_workflow_events').findOne({eventId:supportId});
  monitor=(await request('/dashboard/automation',adminCookie)).data.monitor;
  if(row?.status==='delivered'&&work?.status==='delivered'&&monitor.scheduler?.state==='completed'&&await delivery.countDocuments({eventId:{$in:[eventId,supportId,reminderId]}})===3)break;
  await delay(4000);
 }
 assert.equal((await db.collection('test_outbox_events').findOne({eventId})).status,'delivered');
 assert.equal((await db.collection('test_workflow_events').findOne({eventId:supportId})).status,'delivered');
 assert.equal(monitor?.scheduler?.state,'completed');
 assert.equal(await delivery.countDocuments({eventId:reminderId}),1);
 const yesterday=new Date(Date.now()+19800000-86400000).toISOString().slice(0,10);
 assert.equal(await delivery.countDocuments({eventId:'daily-report:'+yesterday}),1);
 console.log('PASS real scheduled n8n booking/support delivery, reminder and daily report');
 phase='real duplicate webhook replay';
 const body=JSON.stringify(envelope(event));
 const post=key=>fetch(webhook,{method:'POST',redirect:'error',signal:AbortSignal.timeout(12000),headers:{'content-type':'application/json','x-funfarm-relay-key':key},body});
 const denied=await post('0'.repeat(64));assert.ok([401,403].includes(denied.status),'Router must reject wrong credential');
 const responses=await Promise.all([post(process.env.FUNFARM_N8N_RELAY_KEY),post(process.env.FUNFARM_N8N_RELAY_KEY),post(process.env.FUNFARM_N8N_RELAY_KEY)]);
 for(const res of responses){assert.equal(res.status,200);const ack=await res.json();assert.equal(ack.eventId,eventId);assert.equal(ack.mode,'test');assert.equal(ack.route,'booking_confirmation');assert.equal(ack.duplicate,true)}
 assert.equal(await delivery.countDocuments({eventId}),1);
 const bundle=await delivery.findOne({eventId});
 assert.equal(bundle.outputs.filter(x=>x.kind==='test_receipt').length,1);
 console.log('PASS authenticated real webhook replay: one receipt bundle');
 phase='role-scoped inbox and health';
 const inbox=(await request('/workflows/inbox',guestCookie)).data.items;
 const receipt=inbox.filter(x=>x.eventId===eventId&&x.kind==='test_receipt');
 assert.equal(receipt.length,1);assert.equal(receipt[0].amountPaise,720000);
 assert.ok(inbox.some(x=>x.eventId===reminderId&&x.kind==='booking_reminder'));
 assert.ok(inbox.some(x=>x.eventId===supportId&&x.kind==='support_acknowledged'));
 const owner=(await request('/workflows/inbox',ownerCookie)).data.items;
 assert.equal(owner.filter(x=>x.eventId===eventId&&x.kind==='owner_booking_notice').length,1);
 assert.equal(owner.filter(x=>x.kind==='test_receipt').length,0);
 const platform=(await request('/workflows/platform',adminCookie)).data.items;
 assert.ok(platform.some(x=>x.eventId===supportId&&x.kind==='support_triage'));
 assert.ok(platform.some(x=>x.kind==='daily_report'));
 await request('/dashboard/automation',guestCookie,null,403);
 assert.equal(await db.collection('outbox_events').countDocuments({}),0);
 console.log('PASS customer/owner/platform isolation and delivery evidence');
 console.log('REAL N8N RUNTIME PASS — isolated synthetic data only');
}catch{
 console.error('FAIL n8n runtime phase: '+phase);process.exitCode=1;
}finally{await client.close()}
