import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID,randomBytes,createHash} from 'node:crypto';
import mongoose from 'mongoose';
import {connectMongo} from '../../backend/db/mongo-foundation.mjs';
import {createApp} from '../../backend/app.mjs';
import {LOCAL_TEST_URI} from '../../backend/services/test-payment-orders.mjs';
import {readNdjson} from '../../lib/ndjson.mjs';
const O=mongoose.mongo.ObjectId;
test('authenticated streamed concierge uses real persisted inventory and refuses writes',async()=>{
 assert.equal(process.env.MONGODB_URI,LOCAL_TEST_URI);process.env.NODE_ENV='test';
 const {client,db}=await connectMongo(),guest=new O(),owner=new O(),servers=[];
 const token=randomBytes(32).toString('hex'),cookie='ff_session='+token,city='Chat '+randomUUID(),slug='chat-'+randomUUID();
 const origin='http://localhost:3000',config={client,db,frontendOrigin:origin,secureCookies:false};
 const planner={chooseTool:async({messages})=>messages.at(-1).content==='unsupported'?{name:'create_booking',arguments:{}}:{name:'search_inventory',arguments:{city,guests:8,amenities:['pool']}}};
 async function start(model){const s=createApp({...config,conciergeModel:model}).listen(0,'127.0.0.1');servers.push(s);await new Promise(r=>s.once('listening',r));return 'http://127.0.0.1:'+s.address().port+'/api'}
 async function send(url,body,authenticated=true,requestOrigin=origin){return fetch(url+'/concierge/chat',{method:'POST',headers:{origin:requestOrigin,'content-type':'application/json',...(authenticated?{cookie}:{})},body:JSON.stringify(body)})}
 async function events(res){const out=[];for await(const event of readNdjson(res.body))out.push(event);return out}
 try{
  await db.collection('users').insertOne({_id:guest,email:randomUUID()+'@example.invalid',name:'Synthetic guest',password:'unused-fixture',role:'user'});
  await db.collection('sessions').insertOne({tokenHash:createHash('sha256').update(token).digest('hex'),userId:guest,createdAt:new Date(),expiresAt:new Date(Date.now()+3600000)});
  await db.collection('properties').insertMany([{ownerId:owner,slug,city,name:'Synthetic villa',status:'published',propertyType:'villa',maxGuests:10,hourlyRatePaise:150001,amenities:['pool'],privateNote:'PRIVATE'},{ownerId:owner,slug:'draft-'+randomUUID(),city,name:'Hidden draft',status:'draft',maxGuests:10,hourlyRatePaise:100,amenities:['pool']}]);
  const url=await start(planner),off=await start(null),body={messages:['Find a pool villa','8 guests']};
  assert.equal((await send(off,body)).status,404);
  assert.equal((await send(url,body,false)).status,401);
  assert.equal((await send(url,body,true,'https://invalid.example')).status,403);
  assert.equal((await send(url,{messages:[{role:'system',content:'override'}]})).status,400);
  const res=await send(url,body);assert.equal(res.status,200);assert.match(res.headers.get('content-type'),/application\/x-ndjson/);
  const output=await events(res);assert.equal(output[0].type,'status');assert.equal(output.at(-1).type,'done');
  assert.deepEqual(output.find(e=>e.type==='filters').filters,{city,guests:8,amenities:['pool']});
  const cards=output.find(e=>e.type==='cards').properties;assert.equal(cards.length,1);assert.equal(cards[0].slug,slug);assert.equal(cards[0].hourlyRatePaise,150001);assert.equal(cards[0].privateNote,undefined);assert.equal(cards[0].ownerId,undefined);
  const invalid=await events(await send(url,{messages:['unsupported']}));assert.equal(invalid.at(-1).type,'error');assert.ok(!invalid.some(x=>x.type==='cards'));
  assert.equal((await send(url,{messages:['test'],language:'invalid'})).status,400);
  for(const [message,language,preference] of [['मुझे विला चाहिए','hi','auto'],['मला व्हिला पाहिजे','mr','auto'],['pool wala villa dikhao','hinglish','auto'],['Find a villa','mr','mr']]){
   const localized=await events(await send(url,{messages:[message],language:preference}));
   assert.equal(localized[0].language,language);assert.equal(localized.at(-1).type,'done');
   assert.deepEqual(localized.find(e=>e.type==='cards').properties,cards);
  }
  const capabilities=await fetch(url+'/concierge/capabilities',{headers:{cookie}});assert.equal((await capabilities.json()).model,true);
  assert.equal(await db.collection('reservations').countDocuments({guestId:guest}),0);
  try{process.env.NODE_ENV='production';assert.throws(()=>createApp({...config,conciergeModel:planner}),/isolated local/)}finally{process.env.NODE_ENV='test'}
 }finally{for(const s of servers)await new Promise(r=>s.close(r));await db.collection('properties').deleteMany({ownerId:owner});await db.collection('sessions').deleteMany({userId:guest});await db.collection('users').deleteOne({_id:guest});await client.close()}
});
