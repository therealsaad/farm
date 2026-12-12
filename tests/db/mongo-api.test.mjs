import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import mongoose from 'mongoose';
import {connectMongo} from '../../backend/db/mongo-foundation.mjs';
import {createApp} from '../../backend/app.mjs';
const origin='http://localhost:3000';
test('MongoDB API: sessions, user isolation, live inventory and unpaid holds',async()=>{
 assert.equal(process.env.MONGODB_URI,'mongodb://127.0.0.1:27017/?replicaSet=rs0');
 const {client,db}=await connectMongo();
 const app=createApp({client,db,frontendOrigin:origin,secureCookies:false});
 const server=app.listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));
 const url='http://127.0.0.1:'+server.address().port;
 const emails=[randomUUID()+'@example.invalid',randomUUID()+'@example.invalid'];
 const ids=[],propertyId=new mongoose.mongo.ObjectId();
 async function call(path,method='GET',body,cookie,requestOrigin=origin){
  const res=await fetch(url+'/api'+path,{method,headers:{origin:requestOrigin,'content-type':'application/json',...(cookie?{cookie}:{})},...(body===undefined?{}:{body:JSON.stringify(body)})});
  return {status:res.status,body:await res.json(),setCookie:res.headers.get('set-cookie')};
 }
 try{
  const register=(email)=>call('/auth/register','POST',{email,name:'Test Guest',password:'Example-test-password-2026!',confirmPassword:'Example-test-password-2026!',role:'superadmin'});
  assert.equal((await call('/auth/register','POST',{},null,'https://wrong.example')).status,403);
  const one=await register(emails[0]),two=await register(emails[1]);
  assert.equal(one.status,201);assert.equal(two.status,201);
  assert.equal(one.body.user.role,'user');assert.equal(one.body.token,undefined);
  assert.match(one.setCookie,/HttpOnly/i);assert.match(one.setCookie,/SameSite=Lax/i);
  const c1=one.setCookie.split(';')[0],c2=two.setCookie.split(';')[0];
  for(const u of [one.body.user,two.body.user])ids.push(new mongoose.mongo.ObjectId(u.id));
  assert.equal((await call('/auth/verify')).status,401);
  assert.equal((await call('/auth/verify','GET',undefined,c1)).body.user.id,one.body.user.id);
  assert.equal((await call('/management','GET',undefined,c1)).status,403);
  assert.equal((await call('/profile','PATCH',{role:'superadmin'},c1)).status,400);
  assert.equal((await call('/profile','PATCH',{name:'Updated Name',role:'superadmin'},c1)).body.user.role,'user');
  await db.collection('properties').insertOne({_id:propertyId,ownerId:ids[0],slug:'api-'+randomUUID(),name:'API test property',city:'Test',status:'published',maxGuests:5,hourlyRatePaise:150000});
  assert.ok((await call('/properties')).body.properties.some(p=>p._id===String(propertyId)));
  const start=new Date(Date.now()+86400000),end=new Date(+start+14400000);
  const input={propertyId:String(propertyId),startsAt:start.toISOString(),endsAt:end.toISOString(),guests:2,requestId:randomUUID(),quotedPaise:1,guestId:two.body.user.id};
  const hold=await call('/reservations/hold','POST',input,c1);
  assert.equal(hold.status,201);assert.equal(hold.body.reservation.status,'held');assert.equal(hold.body.reservation.quotedPaise,600000);assert.equal(hold.body.reservation.guestId,one.body.user.id);
  assert.equal((await call('/reservations','GET',undefined,c2)).body.reservations.length,0);
  assert.equal((await call('/reservations','GET',undefined,c1)).body.reservations.length,1);
  assert.equal((await call('/auth/logout','POST',undefined,c1)).status,200);
  assert.equal((await call('/auth/verify','GET',undefined,c1)).status,401);
  const login=await call('/auth/login','POST',{email:emails[0],password:'Example-test-password-2026!'});
  assert.equal(login.status,200);
  assert.equal((await call('/auth/login','POST',{email:emails[0],password:'wrong'})).status,401);
  await db.collection('users').updateOne({_id:ids[0]},{$set:{role:'admin'}});
  assert.equal((await call('/management','GET',undefined,login.setCookie.split(';')[0])).status,200);
 }finally{
  await db.collection('reservations').deleteMany({propertyId});
  await db.collection('properties').deleteOne({_id:propertyId});
  await db.collection('guest_locks').deleteMany({_id:{$in:ids}});
  await db.collection('sessions').deleteMany({userId:{$in:ids}});
  await db.collection('users').deleteMany({email:{$in:emails}});
  await new Promise(resolve=>server.close(resolve));await client.close();
 }
});
