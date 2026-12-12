import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID,randomBytes,createHash} from 'node:crypto';
import mongoose from 'mongoose';
import {connectMongo} from '../../backend/db/mongo-foundation.mjs';
import {createApp} from '../../backend/app.mjs';
import {holdReservation} from '../../backend/services/reservations.mjs';
import {LOCAL_TEST_URI} from '../../backend/services/test-payment-orders.mjs';
const ObjectId=mongoose.mongo.ObjectId;
test('checkout API: disabled default, auth, persisted status, receipt, replay and failure',async()=>{
 assert.equal(process.env.MONGODB_URI,LOCAL_TEST_URI);process.env.NODE_ENV='test';
 const {client,db}=await connectMongo(),guests=[new ObjectId(),new ObjectId()],propertyId=new ObjectId(),servers=[],cookies=[];
 const origin='http://localhost:3000',config={client,db,frontendOrigin:origin,secureCookies:false,enableTestPayments:true,testWebhookSecret:randomBytes(32).toString('hex'),enableTestSettlement:true};
 const orders=db.collection('test_payment_orders');
 async function start(enabled){
  const server=createApp({...config,enableTestCheckout:enabled}).listen(0,'127.0.0.1');servers.push(server);await new Promise(resolve=>server.once('listening',resolve));return 'http://127.0.0.1:'+server.address().port+'/api';
 }
 async function call(url,path,method='GET',body,cookie,requestOrigin=origin){
  const res=await fetch(url+path,{method,headers:{origin:requestOrigin,'content-type':'application/json',...(cookie?{cookie}:{})},...(body===undefined?{}:{body:JSON.stringify(body)})});return {status:res.status,body:await res.json()};
 }
 async function hold(offset){
  const start=new Date(Date.now()+86400000+offset*3600000);
  return holdReservation(client,db,guests[0],{propertyId:String(propertyId),startsAt:start.toISOString(),endsAt:new Date(+start+14400000).toISOString(),guests:2,requestId:randomUUID()});
 }
 const orderPath='/test/payments/orders',checkoutPath=r=>'/test/payments/checkout/'+r._id;
 try{
  for(const guest of guests){
   await db.collection('users').insertOne({_id:guest,name:'Synthetic checkout guest',email:randomUUID()+'@example.invalid',password:'unused-fixture',role:'user'});
   const token=randomBytes(32).toString('hex');cookies.push('ff_session='+token);
   await db.collection('sessions').insertOne({tokenHash:createHash('sha256').update(token).digest('hex'),userId:guest,createdAt:new Date(),expiresAt:new Date(Date.now()+3600000)});
  }
  await db.collection('properties').insertOne({_id:propertyId,ownerId:guests[0],slug:'checkout-'+randomUUID(),name:'Test property',city:'Test',status:'published',maxGuests:5,hourlyRatePaise:150001});
  const a=await hold(0),b=await hold(5),c=await hold(10),[one,two]=cookies;
  assert.throws(()=>createApp({...config,enableTestSettlement:false,enableTestCheckout:true}),/requires test settlement/);
  const disabled=await start(false);
  assert.equal((await call(disabled,'/payment-capabilities','GET',undefined,one)).body.testCheckout,false);
  assert.equal((await call(disabled,checkoutPath(a),'GET',undefined,one)).status,404);
  const url=await start(true);
  assert.deepEqual((await call(url,'/payment-capabilities','GET',undefined,one)).body,{success:true,testCheckout:true,livePayments:false});
  assert.equal((await call(url,checkoutPath(a))).status,401);
  assert.equal((await call(url,checkoutPath(a),'GET',undefined,two)).status,404);
  const initial=(await call(url,checkoutPath(a),'GET',undefined,one)).body.checkout;
  assert.equal(initial.canCreate,true);assert.equal(initial.order,null);assert.equal(initial.receipt,null);
  async function order(r){const response=await call(url,orderPath,'POST',{reservationId:String(r._id),requestId:randomUUID()},one);assert.equal(response.status,201);return response.body.order;}
  const oa=await order(a),simulate=id=>orderPath+'/'+id+'/simulate';
  const ready=(await call(url,checkoutPath(a),'GET',undefined,one)).body.checkout;
  assert.equal(ready.order.amountPaise,600004);assert.equal(ready.canSimulate,true);assert.equal(ready.receipt,null);
  assert.equal((await call(url,simulate(oa.id),'POST',{outcome:'success'},two)).status,404);
  assert.equal((await call(url,simulate(oa.id),'POST',{outcome:'success'},one,'https://invalid.example')).status,403);
  assert.equal((await call(url,simulate(oa.id),'POST',{outcome:'success',amountPaise:1},one)).status,400);
  assert.equal((await call(disabled,simulate(oa.id),'POST',{outcome:'success'},one)).status,404);
  const parallel=await Promise.all([call(url,simulate(oa.id),'POST',{outcome:'success'},one),call(url,simulate(oa.id),'POST',{outcome:'success'},one)]);
  for(const x of parallel){assert.equal(x.status,200);assert.equal(x.body.checkout.order.status,'captured');assert.equal(x.body.checkout.reservation.status,'confirmed');assert.equal(x.body.checkout.receipt.mode,'test');assert.equal(x.body.checkout.receipt.amountPaise,600004);assert.match(x.body.checkout.receipt.label,/NOT PROOF/);}
  assert.equal(await db.collection('test_outbox_events').countDocuments({entityId:a._id,type:'test.booking.confirmed'}),1);
  assert.equal((await call(url,simulate(oa.id),'POST',{outcome:'failure'},one)).status,409);
  const resumed=await start(true),receipt=(await call(resumed,checkoutPath(a),'GET',undefined,one)).body.checkout.receipt;
  assert.equal(receipt.receiptId,parallel[0].body.checkout.receipt.receiptId);
  const ob=await order(b),failed=await call(url,simulate(ob.id),'POST',{outcome:'failure'},one);
  assert.equal(failed.status,200);assert.equal(failed.body.checkout.order.status,'failed');assert.equal(failed.body.checkout.reservation.status,'held');assert.equal(failed.body.checkout.receipt,null);assert.equal(failed.body.checkout.canSimulate,false);
  assert.equal((await call(url,simulate(ob.id),'POST',{outcome:'success'},one)).status,409);
  const oc=await order(c);
  await db.collection('reservations').updateOne({_id:c._id},{$set:{holdExpiresAt:new Date(Date.now()-1000)}});
  assert.equal((await call(url,simulate(oc.id),'POST',{outcome:'success'},one)).status,409);
  const expired=(await call(url,checkoutPath(c),'GET',undefined,one)).body.checkout;
  assert.equal(expired.reservation.status,'expired');assert.equal(expired.canSimulate,false);assert.equal(expired.receipt,null);
  assert.equal(await db.collection('payments').countDocuments({reservationId:{$in:[a._id,b._id,c._id]}}),0);
 }finally{
  for(const server of servers)await new Promise(resolve=>server.close(resolve));
  const reservations=await db.collection('reservations').find({propertyId}).toArray(),rids=reservations.map(r=>r._id);
  const ids=(await orders.find({guestId:{$in:guests}}).toArray()).map(o=>o._id);
  await db.collection('test_outbox_events').deleteMany({entityId:{$in:rids}});
  await db.collection('test_payment_events').deleteMany({orderId:{$in:ids}});
  await db.collection('test_payment_states').deleteMany({orderId:{$in:ids}});
  await db.collection('test_payment_requests').deleteMany({guestId:{$in:guests}});
  await orders.deleteMany({guestId:{$in:guests}});
  await db.collection('reservations').deleteMany({propertyId});
  await db.collection('properties').deleteOne({_id:propertyId});
  await db.collection('guest_locks').deleteMany({_id:{$in:guests}});
  await db.collection('sessions').deleteMany({userId:{$in:guests}});
  await db.collection('users').deleteMany({_id:{$in:guests}});
  await client.close();
 }
});
