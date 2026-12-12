import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID,randomBytes,createHash} from 'node:crypto';
import mongoose from 'mongoose';
import {connectMongo} from '../../backend/db/mongo-foundation.mjs';
import {createApp} from '../../backend/app.mjs';
import {holdReservation} from '../../backend/services/reservations.mjs';
import {createTestPaymentOrder,LOCAL_TEST_URI} from '../../backend/services/test-payment-orders.mjs';
import {simulateTestCheckout} from '../../backend/services/test-checkout.mjs';
import {settleVerifiedTestEvent} from '../../backend/services/test-payment-settlement.mjs';
import {testWebhookEvent} from '../helpers/test-webhook-signing.mjs';
const O=mongoose.mongo.ObjectId;
test('sandbox cancellation, refund approval, reconciliation, authorization and atomic audit',async()=>{
 assert.equal(process.env.MONGODB_URI,LOCAL_TEST_URI);process.env.NODE_ENV='test';
 const {client,db}=await connectMongo(),ids=Array.from({length:4},()=>new O()),propertyId=new O(),cookies=[],servers=[];
 const secret=randomBytes(32).toString('hex'),origin='http://localhost:3000';
 const config={client,db,frontendOrigin:origin,secureCookies:false,enableTestPayments:true,testWebhookSecret:secret,enableTestSettlement:true,enableTestCheckout:true};
 async function start(enabled){const s=createApp({...config,enableTestOperations:enabled}).listen(0,'127.0.0.1');servers.push(s);await new Promise(r=>s.once('listening',r));return 'http://127.0.0.1:'+s.address().port+'/api';}
 async function call(url,path,method='GET',body,cookie){const res=await fetch(url+path,{method,headers:{origin,'content-type':'application/json',...(cookie?{cookie}:{})},...(body===undefined?{}:{body:JSON.stringify(body)})});return {status:res.status,body:await res.json()};}
 const base='/test/payments',cancel=r=>base+'/cancellations/'+r._id,resolve=o=>base+'/admin/'+o.id+'/resolve',checkout=r=>base+'/checkout/'+r._id;
 const reservations=db.collection('reservations'),states=db.collection('test_payment_states'),orders=db.collection('test_payment_orders'),cases=db.collection('test_payment_cases'),audit=db.collection('test_payment_audit'),outbox=db.collection('test_outbox_events');
 async function hold(offset,guest=ids[0]){const start=new Date(Date.now()+offset*3600000);return holdReservation(client,db,guest,{propertyId:String(propertyId),startsAt:start.toISOString(),endsAt:new Date(+start+14400000).toISOString(),guests:1,requestId:randomUUID()});}
 async function order(r){return (await createTestPaymentOrder(client,db,r.guestId,{reservationId:String(r._id),requestId:randomUUID()})).order;}
 try{
  for(let i=0;i<ids.length;i++){const userId=ids[i],token=randomBytes(32).toString('hex');cookies.push('ff_session='+token);await db.collection('users').insertOne({_id:userId,email:randomUUID()+'@example.invalid',name:'Synthetic user',password:'unused-fixture',role:['user','user','admin','superadmin'][i]});await db.collection('sessions').insertOne({tokenHash:createHash('sha256').update(token).digest('hex'),userId,createdAt:new Date(),expiresAt:new Date(Date.now()+3600000)});}
  await db.collection('properties').insertOne({_id:propertyId,ownerId:ids[2],slug:'ops-'+randomUUID(),name:'Synthetic property',city:'Test',status:'published',maxGuests:4,hourlyRatePaise:150001});
  const [guest,other,owner,admin]=cookies,url=await start(true),off=await start(false);
  const a=await hold(48),oa=await order(a);
  assert.equal((await call(off,cancel(a),'POST',{},guest)).status,404);
  assert.equal((await call(url,cancel(a),'POST',{},other)).status,404);
  assert.equal((await call(url,cancel(a),'POST',{amountPaise:1},guest)).status,400);
  assert.equal((await call(url,cancel(a),'POST',{},guest)).body.result.status,'cancelled_unpaid');
  assert.equal((await call(url,cancel(a),'POST',{},guest)).body.result.duplicate,true);
  assert.equal((await reservations.findOne({_id:a._id})).status,'cancelled');
  assert.equal(await audit.countDocuments({reservationId:a._id}),1);
  await settleVerifiedTestEvent(client,db,testWebhookEvent({orderId:oa.providerOrderId,amountPaise:oa.amountPaise}));
  assert.equal((await states.findOne({orderId:new O(oa.id)})).resolution,'review_required');
  assert.equal((await call(url,resolve(oa),'POST',{},owner)).status,403);
  assert.equal((await call(url,resolve(oa),'POST',{},admin)).body.result.status,'resolved');
  assert.equal((await states.findOne({orderId:new O(oa.id)})).status,'refunded');
  assert.equal(await outbox.countDocuments({entityId:a._id,type:'test.payment.refunded'}),1);
  const b=await hold(54),ob=await order(b);await simulateTestCheckout(client,db,ids[0],ob.id,{outcome:'success'},secret);
  assert.equal((await call(url,resolve(ob),'POST',{},admin)).status,409);
  assert.equal((await call(url,checkout(b),'GET',undefined,guest)).body.checkout.cancellation.action,'request_full_refund');
  assert.equal((await call(url,cancel(b),'POST',{},guest)).body.result.status,'refund_requested');
  assert.equal((await reservations.findOne({_id:b._id})).status,'confirmed');
  assert.equal((await call(url,base+'/admin','GET',undefined,guest)).status,403);
  assert.equal((await call(url,base+'/admin','GET',undefined,owner)).status,403);
  const listed=await call(url,base+'/admin','GET',undefined,admin);assert.equal(listed.status,200);assert.ok(listed.body.orders.some(o=>o._id===ob.id&&o.canResolve));
  assert.equal((await call(url,resolve(ob),'POST',{amountPaise:1},admin)).status,400);
  const both=await Promise.all([call(url,resolve(ob),'POST',{},admin),call(url,resolve(ob),'POST',{},admin)]);
  assert.ok(both.every(x=>x.status===200));assert.equal(both.filter(x=>x.body.result.duplicate).length,1);
  assert.equal((await reservations.findOne({_id:b._id})).status,'cancelled');
  assert.equal(await audit.countDocuments({reservationId:b._id}),2);
  assert.equal(await outbox.countDocuments({entityId:b._id,type:'test.payment.refunded'}),1);
  const snap=(await call(url,checkout(b),'GET',undefined,guest)).body.checkout;assert.equal(snap.receipt,null);assert.equal(snap.cancellation.status,'resolved');
  // Released inventory can be booked by another guest.
  const again=await holdReservation(client,db,ids[1],{propertyId:String(propertyId),startsAt:b.startsAt.toISOString(),endsAt:b.endsAt.toISOString(),guests:1,requestId:randomUUID()});assert.equal(again.status,'held');
  const c=await hold(12),oc=await order(c);await simulateTestCheckout(client,db,ids[0],oc.id,{outcome:'success'},secret);
  assert.equal((await call(url,cancel(c),'POST',{},guest)).status,409);
  assert.equal((await reservations.findOne({_id:c._id})).status,'confirmed');
  assert.equal(await db.collection('payments').countDocuments({reservationId:{$in:[a._id,b._id,c._id]}}),0);
  assert.equal(await db.collection('outbox_events').countDocuments({entityId:{$in:[a._id,b._id,c._id]}}),0);
  await db.collection('users').updateOne({_id:ids[3]},{$set:{role:'user'}});assert.equal((await call(url,base+'/admin','GET',undefined,admin)).status,403);
 }finally{
  for(const s of servers)await new Promise(r=>s.close(r));
  const rids=(await reservations.find({propertyId}).toArray()).map(r=>r._id),oids=(await orders.find({guestId:{$in:ids}}).toArray()).map(o=>o._id);
  await audit.deleteMany({reservationId:{$in:rids}});await cases.deleteMany({reservationId:{$in:rids}});await outbox.deleteMany({entityId:{$in:rids}});await db.collection('test_payment_events').deleteMany({orderId:{$in:oids}});await states.deleteMany({orderId:{$in:oids}});await db.collection('test_payment_requests').deleteMany({guestId:{$in:ids}});await orders.deleteMany({guestId:{$in:ids}});await reservations.deleteMany({propertyId});await db.collection('properties').deleteOne({_id:propertyId});await db.collection('guest_locks').deleteMany({_id:{$in:ids}});await db.collection('sessions').deleteMany({userId:{$in:ids}});await db.collection('users').deleteMany({_id:{$in:ids}});await client.close();
 }
});
