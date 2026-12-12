import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import {randomUUID} from 'node:crypto';
import {connectMongo,collections} from '../../backend/db/mongo-foundation.mjs';
import {holdReservation} from '../../backend/services/reservations.mjs';

test('isolated MongoDB: concurrent overlap, price, idempotency and capacity',async()=>{
 // Tests insert synthetic records only into the local disposable CI container.
 assert.equal(process.env.MONGODB_URI,'mongodb://127.0.0.1:27017/?replicaSet=rs0');
 const {client,db}=await connectMongo();
 const {ObjectId}=mongoose.mongo;
 const ownerId=new ObjectId(),propertyId=new ObjectId(),guest1=new ObjectId(),guest2=new ObjectId();
 try{
  const names=(await db.listCollections().toArray()).map(x=>x.name);
  for(const name of Object.keys(collections))assert.ok(names.includes(name),name);
  await db.collection('properties').insertOne({_id:propertyId,ownerId,slug:'test-'+randomUUID(),name:'Test property',city:'Test',status:'published',maxGuests:10,hourlyRatePaise:200000});
  const start=new Date(Date.now()+86400000),end=new Date(+start+4*3600000);
  const input={propertyId:propertyId.toString(),startsAt:start.toISOString(),endsAt:end.toISOString(),guests:2,requestId:randomUUID()};
  const other={...input,requestId:randomUUID()};
  const results=await Promise.allSettled([holdReservation(client,db,guest1,input),holdReservation(client,db,guest2,other)]);
  assert.equal(results.filter(r=>r.status==='fulfilled').length,1);
  assert.equal(results.find(r=>r.status==='rejected').reason.status,409);
  const winner=results.findIndex(r=>r.status==='fulfilled'),r=results[winner].value;
  assert.equal(r.quotedPaise,800000);assert.equal(r.status,'held');
  const repeat=await holdReservation(client,db,winner===0?guest1:guest2,winner===0?input:other);
  assert.equal(String(repeat._id),String(r._id));
  await assert.rejects(holdReservation(client,db,guest1,{...input,requestId:randomUUID(),guests:11}),e=>e.status===400);
  await db.collection('reservations').updateOne({_id:r._id},{$set:{holdExpiresAt:new Date(Date.now()-1000)}});
  const next=await holdReservation(client,db,guest1,{...input,requestId:randomUUID()});
  assert.equal(next.status,'held');
  assert.equal((await db.collection('reservations').findOne({_id:r._id})).status,'expired');
 }finally{
  await db.collection('reservations').deleteMany({propertyId});
  await db.collection('properties').deleteOne({_id:propertyId});
  await db.collection('guest_locks').deleteMany({_id:{$in:[guest1,guest2]}});
  await client.close();
 }
});
