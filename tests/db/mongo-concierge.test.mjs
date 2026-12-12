import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID,randomBytes,createHash} from 'node:crypto';
import mongoose from 'mongoose';
import {connectMongo} from '../../backend/db/mongo-foundation.mjs';
import {createApp} from '../../backend/app.mjs';
import {LOCAL_TEST_URI} from '../../backend/services/test-payment-orders.mjs';
const O=mongoose.mongo.ObjectId;
test('concierge uses persisted public inventory, exact budget, live slots and bounded read-only tools',async()=>{
 assert.equal(process.env.MONGODB_URI,LOCAL_TEST_URI);process.env.NODE_ENV='test';
 const {client,db}=await connectMongo(),owner=new O(),guest=new O(),servers=[];
 const origin='http://localhost:3000',config={client,db,frontendOrigin:origin,secureCookies:false,enableOwnerOnboarding:true,enableOwnerProperties:true,enablePropertyMedia:true};
 const token=randomBytes(32).toString('hex'),cookie='ff_session='+token,city='Concierge '+randomUUID();
 const properties=db.collection('properties'),reservations=db.collection('reservations');
 const seed={ownerId:owner,city,name:'Synthetic villa',status:'published',propertyType:'villa',maxGuests:10,hourlyRatePaise:150001,amenities:['pool','wifi'],description:'UNTRUSTED DESCRIPTION',privateNote:'PRIVATE FIELD'};
 const listing=(overrides={})=>({_id:new O(),slug:'concierge-'+randomUUID(),...seed,...overrides});
 const a=listing({publicationMode:'test'}),legacy=listing({hourlyRatePaise:200000}),draft=listing({status:'draft'}),suspended=listing({status:'suspended'}),archived=listing({archivedAt:new Date()}),tooSmall=listing({maxGuests:1}),noPool=listing({amenities:['wifi']});
 const date=new Date(Date.now()+3*86400000+19800000).toISOString().slice(0,10),arrival=new Date(date+'T10:00:00+05:30');
 const slot={date,hours:4,guests:8,time:'10:00'};
 async function startServer(enabled){const server=createApp({...config,enablePropertyDiscovery:enabled}).listen(0,'127.0.0.1');servers.push(server);await new Promise(r=>server.once('listening',r));return 'http://127.0.0.1:'+server.address().port+'/api';}
 async function call(url,tool,input,{auth=true,requestOrigin=origin}={}){
  const res=await fetch(url+'/concierge/tools/'+tool,{method:'POST',headers:{origin:requestOrigin,'content-type':'application/json',...(auth?{cookie}:{})},body:JSON.stringify(input)});return {status:res.status,body:await res.json()};
 }
 try{
  await db.collection('users').insertOne({_id:guest,email:randomUUID()+'@example.invalid',name:'Synthetic account',password:'unused-fixture',role:'user'});
  await db.collection('sessions').insertOne({tokenHash:createHash('sha256').update(token).digest('hex'),userId:guest,createdAt:new Date(),expiresAt:new Date(Date.now()+3600000)});
  await properties.insertMany([a,legacy,draft,suspended,archived,tooSmall,noPool]);
  const url=await startServer(true),off=await startServer(false);
  assert.equal((await call(url,'search_inventory',{city},{auth:false})).status,401);
  assert.equal((await call(url,'search_inventory',{city},{requestOrigin:'https://invalid.example'})).status,403);
  for(const tool of ['create_booking','constructor','__proto__'])assert.equal((await call(url,tool,{})).status,404);
  assert.equal((await call(url,'search_inventory',{city:{$ne:null}})).status,400);
  const query={city,guests:8,amenities:['pool','wifi'],maxPricePaise:150001,type:'villa'};
  const matches=await call(url,'search_inventory',query);assert.equal(matches.status,200);
  const result=matches.body.result;assert.equal(result.properties.length,1);assert.equal(result.properties[0].slug,a.slug);assert.equal(result.availabilityChecked,false);assert.equal(result.properties[0].mode,'test');assert.equal(result.properties[0].ownerId,undefined);assert.equal(result.properties[0].description,undefined);assert.equal(result.properties[0].privateNote,undefined);
  for(const p of [draft,suspended,archived])assert.equal((await call(url,'get_property',{slug:p.slug})).status,404);
  assert.equal((await call(off,'get_property',{slug:a.slug})).status,404);
  assert.equal((await call(off,'get_property',{slug:legacy.slug})).body.result.mode,'listing');
  assert.equal((await call(off,'search_inventory',{city,slot})).status,409);
  assert.equal((await call(off,'check_availability',{slug:legacy.slug,...slot})).status,409);
  const free=await call(url,'search_inventory',{...query,slot,maxTotalPaise:600004});
  assert.equal(free.body.result.properties.length,1);assert.deepEqual(free.body.result.properties[0].availability.availableTimes,['10:00']);assert.equal(free.body.result.properties[0].availability.quotedPaise,600004);assert.equal(free.body.result.properties[0].availability.guaranteed,false);
  assert.equal((await call(url,'search_inventory',{...query,slot,maxTotalPaise:600003})).body.result.properties.length,0);
  const r={propertyId:a._id,guestId:guest,requestId:randomUUID(),startsAt:arrival,endsAt:new Date(+arrival+14400000),guests:8,quotedPaise:600004,currency:'INR',status:'held',holdExpiresAt:new Date(Date.now()+600000),createdAt:new Date()};
  const rid=(await reservations.insertOne(r)).insertedId;
  const blocked=await call(url,'check_availability',{slug:a.slug,...slot});assert.deepEqual(blocked.body.result.availableTimes,[]);assert.equal(blocked.body.result.guestId,undefined);assert.equal(blocked.body.result.reservations,undefined);
  assert.equal((await call(url,'search_inventory',{...query,slot})).body.result.properties.length,0);
  await reservations.updateOne({_id:rid},{$set:{holdExpiresAt:new Date(Date.now()-1000)}});
  assert.deepEqual((await call(url,'check_availability',{slug:a.slug,...slot})).body.result.availableTimes,['10:00']);
  await reservations.updateOne({_id:rid},{$set:{status:'confirmed'}});
  assert.deepEqual((await call(url,'check_availability',{slug:a.slug,...slot})).body.result.availableTimes,[]);
  // Pagination explicitly distinguishes an incomplete page from a global no-match.
  const pageCity='Page '+randomUUID();
  await properties.insertMany(Array.from({length:25},()=>listing({city:pageCity})));
  const first=(await call(url,'search_inventory',{city:pageCity})).body.result;assert.equal(first.properties.length,24);assert.equal(first.complete,false);assert.ok(first.nextCursor);
  const second=(await call(url,'search_inventory',{city:pageCity,cursor:first.nextCursor})).body.result;assert.equal(second.properties.length,1);assert.equal(second.complete,true);assert.ok(!first.properties.some(x=>x.slug===second.properties[0].slug));
  assert.equal(await reservations.countDocuments({propertyId:a._id}),1);
  assert.equal(await db.collection('payments').countDocuments({reservationId:rid}),0);
  await properties.updateOne({_id:a._id},{$set:{status:'suspended'}});
  assert.equal((await call(url,'check_availability',{slug:a.slug,...slot})).status,404);
 }finally{
  for(const server of servers)await new Promise(r=>server.close(r));
  await reservations.deleteMany({propertyId:a._id});await properties.deleteMany({ownerId:owner});await db.collection('sessions').deleteMany({userId:guest});await db.collection('users').deleteOne({_id:guest});await client.close();
 }
});
