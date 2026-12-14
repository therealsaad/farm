import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID,randomBytes,createHash} from 'node:crypto';
import mongoose from 'mongoose';
import {connectMongo} from '../../backend/db/mongo-foundation.mjs';
import {createApp} from '../../backend/app.mjs';
import {period,dashboardAnalytics} from '../../backend/services/dashboard-analytics.mjs';
const O=mongoose.mongo.ObjectId;
test('IST period bounds and strict range',()=>{const r=period('7',new Date('2026-12-14T19:00:00Z'));assert.equal(r.dateKeys[0],'2026-12-09');assert.equal(r.dateKeys.at(-1),'2026-12-15');assert.throws(()=>period('999'),e=>e.status===400);assert.throws(()=>period(['7']),e=>e.status===400)});
test('analytics and outbox monitor are role scoped, read-only and exclude raw payloads',async()=>{
 assert.equal(process.env.MONGODB_URI,'mongodb://127.0.0.1:27017/?replicaSet=rs0');
 const {client,db}=await connectMongo(),ids=Array.from({length:5},()=>new O()),[guest,other,owner,owner2,platform]=ids,p1=new O(),p2=new O(),eventId='dashboard-'+randomUUID();
 const origin='http://localhost:3000',server=createApp({client,db,frontendOrigin:origin,secureCookies:false}).listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));const url='http://127.0.0.1:'+server.address().port+'/api';
 const cookies=[];const now=new Date();
 async function call(path,cookie){const res=await fetch(url+path,{headers:cookie?{cookie}:{}});return {status:res.status,body:await res.json()}}
 try{
  for(let i=0;i<ids.length;i++){const token=randomBytes(32).toString('hex');cookies.push('ff_session='+token);await db.collection('users').insertOne({_id:ids[i],name:'Synthetic',email:randomUUID()+'@example.invalid',password:'fixture',role:['user','user','admin','admin','superadmin'][i]});await db.collection('sessions').insertOne({tokenHash:createHash('sha256').update(token).digest('hex'),userId:ids[i],createdAt:now,expiresAt:new Date(+now+3600000)})}
  await db.collection('properties').insertMany([[p1,owner],[p2,owner2]].map(([_id,ownerId])=>({_id,ownerId,slug:'dashboard-'+randomUUID(),name:'Synthetic property',city:'Test',status:'published',maxGuests:8,hourlyRatePaise:100000})));
  function row(propertyId,guestId,status,extra={}){return {propertyId,guestId,requestId:randomUUID(),startsAt:new Date(+now+86400000),endsAt:new Date(+now+100800000),guests:2,quotedPaise:400000,currency:'INR',status,createdAt:now,holdExpiresAt:new Date(+now-1000),...extra}}
  await db.collection('reservations').insertMany([row(p1,guest,'held'),row(p1,other,'confirmed',{confirmationMode:'test'}),row(p2,other,'confirmed'),row(p2,guest,'cancelled',{createdAt:new Date(+now-100*86400000)})]);
  await db.collection('test_outbox_events').insertOne({eventId,type:'test.booking.confirmed',entityId:p1,mode:'test',status:'failed',createdAt:new Date(+now+1000),payload:{privateMarker:'NEVER_RETURN'},attempts:5,lastError:'retry_limit',leaseToken:'PRIVATE_LEASE'});
  const path='/dashboard/analytics?days=7&scope=';
  assert.equal((await call(path+'customer')).status,401);assert.equal((await call(path+'owner',cookies[0])).status,403);assert.equal((await call(path+'platform',cookies[2])).status,403);assert.equal((await call('/dashboard/analytics?days=7&days=30',cookies[0])).status,400);
  const customer=(await call(path+'customer',cookies[0])).body.analytics;assert.equal(customer.total,1);assert.equal(customer.counts.expired,1);assert.equal(customer.counts.held,0);
  const owned=(await call(path+'owner',cookies[2])).body.analytics;assert.equal(owned.total,2);assert.equal(owned.counts.confirmed,1);assert.equal(owned.testConfirmed,1);assert.equal(owned.inventory.published,1);assert.equal(owned.series.reduce((n,r)=>n+r.count,0),2);
  const otherOwned=(await call(path+'owner',cookies[3])).body.analytics;assert.equal(otherOwned.total,1);
  const all=await call(path+'platform',cookies[4]);assert.equal(all.status,200);assert.ok(all.body.analytics.total>=3);
  assert.equal((await call('/dashboard/automation',cookies[2])).status,403);assert.equal((await call('/dashboard/automation?status=unknown',cookies[4])).status,400);
  const monitor=await call('/dashboard/automation?status=failed',cookies[4]);assert.equal(monitor.status,200);assert.ok(monitor.body.monitor.events.some(e=>e.eventId===eventId&&e.attempts===5));assert.ok(!JSON.stringify(monitor.body).includes('NEVER_RETURN'));assert.ok(!JSON.stringify(monitor.body).includes('PRIVATE_LEASE'));
  assert.equal((await db.collection('test_outbox_events').findOne({eventId})).status,'failed');
  await db.collection('users').updateOne({_id:platform},{$set:{role:'user'}});assert.equal((await call('/dashboard/automation',cookies[4])).status,403);
 }finally{await new Promise(r=>server.close(r));await db.collection('test_outbox_events').deleteOne({eventId});await db.collection('reservations').deleteMany({propertyId:{$in:[p1,p2]}});await db.collection('properties').deleteMany({_id:{$in:[p1,p2]}});await db.collection('sessions').deleteMany({userId:{$in:ids}});await db.collection('users').deleteMany({_id:{$in:ids}});await client.close()}
});
