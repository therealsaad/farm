import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID,randomBytes,createHash} from 'node:crypto';
import mongoose from 'mongoose';
import {connectMongo} from '../../backend/db/mongo-foundation.mjs';
import {createApp} from '../../backend/app.mjs';
import {holdReservation} from '../../backend/services/reservations.mjs';
import {LOCAL_TEST_URI} from '../../backend/services/test-payment-orders.mjs';
const origin='http://localhost:3000',ObjectId=mongoose.mongo.ObjectId;
test('isolated test-order API: ownership, immutable quotes, concurrency, persistence and production guards',async()=>{
 assert.equal(process.env.MONGODB_URI,LOCAL_TEST_URI);
 process.env.NODE_ENV='test';
 const {client,db}=await connectMongo();
 const guests=[new ObjectId(),new ObjectId()],propertyId=new ObjectId(),servers=[];
 const cookies=[];
 const path='/test/payments/orders';
 async function start(enabled){
  const app=createApp({client,db,frontendOrigin:origin,secureCookies:false,enableTestPayments:enabled});
  const server=app.listen(0,'127.0.0.1');servers.push(server);
  await new Promise(resolve=>server.once('listening',resolve));return 'http://127.0.0.1:'+server.address().port+'/api';
 }
 async function call(url,path,method='GET',body,cookie,requestOrigin=origin){
  const res=await fetch(url+path,{method,headers:{origin:requestOrigin,'content-type':'application/json',...(cookie?{cookie}:{})},...(body===undefined?{}:{body:JSON.stringify(body)})});
  return {status:res.status,body:await res.json()};
 }
 async function hold(guest,offset){
  const start=new Date(Date.now()+86400000+offset*3600000);
  return holdReservation(client,db,guest,{propertyId:String(propertyId),startsAt:start.toISOString(),endsAt:new Date(+start+4*3600000).toISOString(),guests:2,requestId:randomUUID()});
 }
 try{
  for(const guest of guests){
   await db.collection('users').insertOne({_id:guest,name:'Synthetic guest',email:randomUUID()+'@example.invalid',password:'unused-synthetic-test-value',role:'user'});
   const token=randomBytes(32).toString('hex');cookies.push('ff_session='+token);
   await db.collection('sessions').insertOne({tokenHash:createHash('sha256').update(token).digest('hex'),userId:guest,createdAt:new Date(),expiresAt:new Date(Date.now()+3600000)});
  }
  await db.collection('properties').insertOne({_id:propertyId,ownerId:guests[0],slug:'test-order-'+randomUUID(),name:'Test property',city:'Test',status:'published',maxGuests:10,hourlyRatePaise:150001});
  const a=await hold(guests[0],0),b=await hold(guests[0],5),c=await hold(guests[1],10);
  const input={reservationId:String(a._id),requestId:randomUUID()},[cookie1,cookie2]=cookies;
  const off=await start(false);
  assert.equal((await call(off,path,'POST',input,cookie1)).status,404);
  const url=await start(true);
  assert.equal((await call(url,path,'POST',input)).status,401);
  assert.equal((await call(url,path,'POST',input,cookie1,'https://wrong.example')).status,403);
  assert.equal((await call(url,path,'POST',input,cookie2)).status,404);
  assert.equal((await call(url,path,'POST',{...input,amountPaise:1},cookie1)).status,400);
  assert.equal((await call(url,path,'POST',{...input,guestId:String(guests[1])},cookie1)).status,400);
  assert.equal((await call(url,path,'POST',{...input,status:'captured'},cookie1)).status,400);
  assert.equal((await call(url,path,'POST',{...input,requestId:'invalid'},cookie1)).status,400);
  assert.equal((await call(url,path,'POST',{...input,reservationId:'invalid'},cookie1)).status,400);
  const parallel=await Promise.all([call(url,path,'POST',input,cookie1),call(url,path,'POST',input,cookie1),call(url,path,'POST',{...input,requestId:randomUUID()},cookie1)]);
  assert.deepEqual(parallel.map(x=>x.status).sort(),[200,200,201]);
  const order=parallel[0].body.order;
  for(const p of parallel){assert.equal(p.body.order.id,order.id);assert.equal(p.body.mode,'test');}
  assert.equal(order.amountPaise,600004);assert.equal(order.currency,'INR');assert.equal(order.status,'created');assert.equal(order.mode,'test');
  assert.equal(await db.collection('test_payment_orders').countDocuments({reservationId:a._id}),1);
  assert.equal(await db.collection('test_payment_requests').countDocuments({reservationId:a._id}),2);
  assert.equal(await db.collection('payments').countDocuments({reservationId:a._id}),0);
  assert.equal((await db.collection('reservations').findOne({_id:a._id})).status,'held');
  assert.equal((await call(url,path,'POST',{...input,reservationId:String(b._id)},cookie1)).status,409);
  assert.equal((await call(url,path+'/'+order.id,'GET',undefined,cookie2)).status,404);
  assert.equal((await call(url,path+'/'+order.id,'GET',undefined,cookie1)).body.order.id,order.id);
  const restarted=await start(true);
  assert.equal((await call(restarted,path,'POST',input,cookie1)).body.order.id,order.id);
  assert.equal((await call(restarted,path+'/'+order.id,'GET',undefined,cookie1)).body.order.amountPaise,600004);
  await db.collection('reservations').updateOne({_id:a._id},{$set:{holdExpiresAt:new Date(Date.now()-1000)}});
  assert.equal((await call(restarted,path,'POST',input,cookie1)).status,409);
  assert.equal((await call(restarted,path+'/'+order.id,'GET',undefined,cookie1)).status,200);
  await db.collection('reservations').updateOne({_id:b._id},{$set:{status:'cancelled'}});
  assert.equal((await call(url,path,'POST',{reservationId:String(b._id),requestId:randomUUID()},cookie1)).status,409);
  await db.collection('properties').updateOne({_id:propertyId},{$set:{status:'suspended'}});
  assert.equal((await call(url,path,'POST',{reservationId:String(c._id),requestId:randomUUID()},cookie2)).status,409);
  // No simulation/capture route exists.
  assert.equal((await call(url,path+'/'+order.id+'/capture','POST',{},cookie1)).status,404);
  const config={client,db,frontendOrigin:origin,enableTestPayments:true};
  try{
   process.env.NODE_ENV='production';assert.throws(()=>createApp(config),/isolated local/);
   process.env.NODE_ENV='test';process.env.MONGODB_URI='mongodb://example.invalid/';
   assert.throws(()=>createApp(config),/isolated local/);
  }finally{process.env.NODE_ENV='test';process.env.MONGODB_URI=LOCAL_TEST_URI;}
 }finally{
  for(const s of servers)await new Promise(resolve=>s.close(resolve));
  await db.collection('test_payment_requests').deleteMany({guestId:{$in:guests}});
  await db.collection('test_payment_orders').deleteMany({guestId:{$in:guests}});
  await db.collection('reservations').deleteMany({propertyId});
  await db.collection('properties').deleteOne({_id:propertyId});
  await db.collection('guest_locks').deleteMany({_id:{$in:guests}});
  await db.collection('sessions').deleteMany({userId:{$in:guests}});
  await db.collection('users').deleteMany({_id:{$in:guests}});
  await client.close();
 }
});
