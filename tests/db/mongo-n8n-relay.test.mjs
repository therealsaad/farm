import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID,randomBytes} from 'node:crypto';
import mongoose from 'mongoose';
import {connectMongo} from '../../backend/db/mongo-foundation.mjs';
import {LOCAL_TEST_URI} from '../../backend/services/test-payment-orders.mjs';
import {relayOne} from '../../backend/services/test-n8n-relay.mjs';
test('sandbox outbox lease, acknowledgment, retries and isolation',async()=>{
 assert.equal(process.env.MONGODB_URI,LOCAL_TEST_URI);process.env.NODE_ENV='test';
 const {client,db}=await connectMongo(),col=db.collection('test_outbox_events'),entityId=new mongoose.mongo.ObjectId(),orderId=new mongoose.mongo.ObjectId(),secret=randomBytes(32).toString('hex');
 const eventId='relay-fixture-'+randomUUID();
 let current=new Date(),calls=0;
 const now=()=>current;
 const fetchImpl=async(url,opts)=>{calls++;assert.equal(url,'http://127.0.0.1:5678/webhook/funfarm-showcase');assert.equal(opts.headers['x-funfarm-relay-key'],secret);assert.equal(opts.redirect,'error');const body=JSON.parse(opts.body);assert.equal(body.mode,'test');assert.equal(body.privateNote,undefined);return new Response(JSON.stringify({accepted:true,eventId:body.eventId,mode:'test',route:'booking_confirmation'}))};
 const opts={secret,now,eventId,fetchImpl};
 try{
  await col.insertOne({eventId,type:'test.booking.confirmed',entityId,status:'pending',mode:'test',createdAt:current,payload:{schemaVersion:1,mode:'test',reservationId:String(entityId),orderId:String(orderId),paymentStatus:'captured',reservationStatus:'confirmed',resolution:'confirmed',privateNote:'not forwarded'}});
  const retry=await relayOne(db,{...opts,fetchImpl:async()=>new Response('{}')});assert.equal(retry.status,'retry');
  assert.equal((await relayOne(db,opts)).status,'idle');
  current=new Date(+current+5000);
  const both=await Promise.all([relayOne(db,opts),relayOne(db,opts)]);assert.deepEqual(both.map(x=>x.status).sort(),['delivered','idle']);assert.equal(calls,1);
  assert.equal((await col.findOne({eventId})).status,'delivered');assert.equal((await relayOne(db,opts)).status,'idle');
  await col.updateOne({eventId},{$set:{status:'processing',attempts:4,leaseUntil:new Date(+current-1)}});
  assert.equal((await relayOne(db,{...opts,fetchImpl:async()=>{throw Error('offline')}})).status,'failed');
  assert.equal((await relayOne(db,opts)).status,'idle');
  assert.equal(await db.collection('outbox_events').countDocuments({entityId}),0);
  try{process.env.NODE_ENV='production';await assert.rejects(relayOne(db,opts),/isolated local/)}finally{process.env.NODE_ENV='test'}
 }finally{await col.deleteOne({eventId});await client.close()}
});
