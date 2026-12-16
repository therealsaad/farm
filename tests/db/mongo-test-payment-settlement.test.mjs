import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID,randomBytes} from 'node:crypto';
import mongoose from 'mongoose';
import {connectMongo} from '../../backend/db/mongo-foundation.mjs';
import {createApp} from '../../backend/app.mjs';
import {holdReservation} from '../../backend/services/reservations.mjs';
import {createTestPaymentOrder,readTestPaymentOrder,LOCAL_TEST_URI} from '../../backend/services/test-payment-orders.mjs';
import {WEBHOOK_PATH} from '../../backend/providers/payments/test-webhook.mjs';
import {signTestWebhook,testWebhookEvent} from '../helpers/test-webhook-signing.mjs';
const ObjectId=mongoose.mongo.ObjectId;
test('atomic test settlement: signed delivery, deduplication, locking, rollback and isolated outbox',async()=>{
 assert.equal(process.env.MONGODB_URI,LOCAL_TEST_URI);
 process.env.NODE_ENV='test';
 const {client,db}=await connectMongo(),secret=randomBytes(32).toString('hex');
 const propertyId=new ObjectId(),guests=Array.from({length:5},()=>new ObjectId()),servers=[],reservationIds=[],orderIds=[];
 const origin='http://localhost:3000',config={client,db,frontendOrigin:origin,secureCookies:false,enableTestPayments:true,testWebhookSecret:secret};
 async function start(){
  const server=createApp({...config,enableTestSettlement:true}).listen(0,'127.0.0.1');servers.push(server);
  await new Promise(resolve=>server.once('listening',resolve));return 'http://127.0.0.1:'+server.address().port+WEBHOOK_PATH;
 }
 async function send(url,event,invalid=false){
  const raw=Buffer.from(JSON.stringify(event)),timestamp=String(Math.floor(Date.now()/1000));
  const res=await fetch(url,{method:'POST',headers:{'content-type':'application/json','x-funfarm-timestamp':timestamp,'x-funfarm-signature':invalid?'v1='+'0'.repeat(64):signTestWebhook(raw,timestamp,secret)},body:raw});
  return {status:res.status,body:await res.json()};
 }
 async function hold(guest,offset){
  // Stable slot boundaries for subsequent competing holds.
  const start=new Date(Math.ceil(Date.now()/3600000)*3600000+86400000+offset*3600000);
  const r=await holdReservation(client,db,guest,{propertyId:String(propertyId),startsAt:start.toISOString(),endsAt:new Date(+start+14400000).toISOString(),guests:2,requestId:randomUUID()});reservationIds.push(r._id);return r;
 }
 async function order(guest,r){
  const x=await createTestPaymentOrder(client,db,guest,{reservationId:String(r._id),requestId:randomUUID()});orderIds.push(new ObjectId(x.order.id));return x.order;
 }
 const eventFor=(o,overrides={})=>testWebhookEvent({orderId:o.providerOrderId,amountPaise:o.amountPaise,...overrides});
 const reservations=db.collection('reservations'),states=db.collection('test_payment_states'),ledger=db.collection('test_payment_events'),outbox=db.collection('test_outbox_events');
 const countEffects=(r,type)=>outbox.countDocuments({entityId:r._id,...(type?{type}:{})});
 try{
  assert.throws(()=>createApp({...config,enableTestPayments:false,enableTestSettlement:true}),/test payments/);
  assert.throws(()=>createApp({...config,testWebhookSecret:null,enableTestSettlement:true}),/settlement requires/);
  await db.collection('properties').insertOne({_id:propertyId,ownerId:guests[0],slug:'settlement-'+randomUUID(),name:'Synthetic settlement property',city:'Test',status:'published',maxGuests:10,hourlyRatePaise:150001});
  const a=await hold(guests[0],0),oa=await order(guests[0],a);
  const url=await start(),capture=eventFor(oa);
  assert.equal((await send(url,capture,true)).status,401);
  assert.equal(await ledger.countDocuments({eventId:capture.id}),0);
  assert.equal((await send(url,{...capture,amountPaise:1})).status,409);
  assert.equal(await ledger.countDocuments({eventId:capture.id}),0);
  assert.equal((await send(url,testWebhookEvent())).status,404);
  const auth=eventFor(oa,{paymentId:capture.paymentId,type:'authorized'});
  const authorized=await send(url,auth);assert.equal(authorized.status,200);assert.equal(authorized.body.paymentStatus,'authorized');assert.equal(authorized.body.reservationStatus,'held');assert.equal(await countEffects(a),0);
  const parallel=await Promise.all(Array.from({length:4},()=>send(url,capture)));
  assert.ok(parallel.every(r=>r.status===200&&r.body.processed&&r.body.paymentStatus==='captured'&&r.body.reservationStatus==='confirmed'));
  assert.equal(parallel.filter(r=>!r.body.duplicate).length,1);
  assert.equal(await ledger.countDocuments({eventId:capture.id}),1);
  assert.equal(await countEffects(a,'test.booking.confirmed'),1);
  assert.equal((await reservations.findOne({_id:a._id})).confirmationMode,'test');
  const queued=await outbox.findOne({entityId:a._id});assert.equal(queued.status,'pending');assert.equal(queued.mode,'test');assert.equal(queued.payload.schemaVersion,1);assert.equal(queued.payload.reservationId,String(a._id));assert.equal(queued.payload.orderId,oa.id);
  assert.equal(await db.collection('outbox_events').countDocuments({entityId:a._id}),0);
  assert.equal(await db.collection('payments').countDocuments({reservationId:a._id}),0);
  assert.equal((await readTestPaymentOrder(db,guests[0],oa.id)).status,'captured');
  const restarted=await start();
  assert.equal((await send(restarted,capture)).body.duplicate,true);
  assert.equal((await send(restarted,{...capture,type:'failed'})).status,409);
  const distinct=eventFor(oa,{paymentId:capture.paymentId});
  assert.equal((await send(url,distinct)).status,200);assert.equal(await countEffects(a,'test.booking.confirmed'),1);
  await assert.rejects(hold(guests[1],0),e=>e.status===409);
  // Cross-order attempt reuse causes a uniqueness violation and rolls back every write.
  const b=await hold(guests[1],5),ob=await order(guests[1],b);
  const conflict=eventFor(ob,{paymentId:capture.paymentId});
  assert.equal((await send(url,conflict)).status,409);
  assert.equal(await ledger.countDocuments({eventId:conflict.id}),0);assert.equal(await states.countDocuments({orderId:new ObjectId(ob.id)}),0);
  assert.equal((await reservations.findOne({_id:b._id})).status,'held');assert.equal(await countEffects(b),0);
  // A legitimate capture after expiry cannot displace a newer reservation.
  await reservations.updateOne({_id:b._id},{$set:{holdExpiresAt:new Date(Date.now()-1000)}});
  const competing=await hold(guests[2],5);
  const late=await send(url,eventFor(ob));assert.equal(late.status,200);assert.equal(late.body.resolution,'review_required');assert.equal(late.body.reservationStatus,'expired');
  assert.equal((await reservations.findOne({_id:competing._id})).status,'held');assert.equal(await countEffects(b,'test.payment.reconciliation_required'),1);assert.equal(await countEffects(b,'test.booking.confirmed'),0);
  const c=await hold(guests[3],10),oc=await order(guests[3],c);
  await db.collection('properties').updateOne({_id:propertyId},{$set:{status:'suspended'}});
  const suspended=await send(url,eventFor(oc));assert.equal(suspended.status,200);assert.equal(suspended.body.resolution,'review_required');assert.equal(suspended.body.reservationStatus,'held');assert.equal(await countEffects(c,'test.booking.confirmed'),0);
  const refund=eventFor(oa,{paymentId:capture.paymentId,type:'refunded'});const refunded=await send(url,refund);
  assert.equal(refunded.status,200);assert.equal(refunded.body.paymentStatus,'refunded');assert.equal(refunded.body.reservationStatus,'confirmed');assert.equal(await countEffects(a,'test.payment.refunded'),1);
  assert.equal((await send(url,refund)).body.duplicate,true);
  assert.equal((await send(url,capture)).body.paymentStatus,'captured'); // historical committed outcome
  assert.equal((await readTestPaymentOrder(db,guests[0],oa.id)).status,'refunded');
  assert.equal(await countEffects(a,'test.booking.confirmed'),1);
 }finally{
  for(const server of servers)await new Promise(resolve=>server.close(resolve));
  await outbox.deleteMany({entityId:{$in:reservationIds}});
  await ledger.deleteMany({orderId:{$in:orderIds}});
  await states.deleteMany({orderId:{$in:orderIds}});
  await db.collection('test_payment_requests').deleteMany({guestId:{$in:guests}});
  await db.collection('test_payment_orders').deleteMany({guestId:{$in:guests}});
  await reservations.deleteMany({propertyId});
  await db.collection('properties').deleteOne({_id:propertyId});
  await db.collection('guest_locks').deleteMany({_id:{$in:guests}});
  await client.close();
 }
});
