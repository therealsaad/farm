import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID,randomBytes,createHash} from 'node:crypto';
import mongoose from 'mongoose';
import {connectMongo} from '../../backend/db/mongo-foundation.mjs';
import {createApp} from '../../backend/app.mjs';
import {LOCAL_TEST_URI} from '../../backend/services/test-payment-orders.mjs';
const O=mongoose.mongo.ObjectId;
test('approved owners manage only their own drafts with immutable identity, revision checks and audit',async()=>{
 assert.equal(process.env.MONGODB_URI,LOCAL_TEST_URI);process.env.NODE_ENV='test';
 const {client,db}=await connectMongo(),ids=Array.from({length:5},()=>new O()),cookies=[],servers=[];
 const origin='http://localhost:3000',config={client,db,frontendOrigin:origin,secureCookies:false,enableOwnerOnboarding:true};
 const users=db.collection('users'),apps=db.collection('owner_verifications'),properties=db.collection('properties'),events=db.collection('property_edit_events'),requests=db.collection('property_create_requests'),reservations=db.collection('reservations');
 const base='/owner-properties';
 async function start(enabled){const server=createApp({...config,enableOwnerProperties:enabled}).listen(0,'127.0.0.1');servers.push(server);await new Promise(r=>server.once('listening',r));return 'http://127.0.0.1:'+server.address().port+'/api';}
 async function call(url,path,method='GET',body,cookie,requestOrigin=origin){const res=await fetch(url+path,{method,headers:{origin:requestOrigin,'content-type':'application/json',...(cookie?{cookie}:{})},...(body===undefined?{}:{body:JSON.stringify(body)})});return {status:res.status,body:await res.json()};}
 const form={name:'Synthetic villa',city:'Test city',description:'Fictional test listing',propertyType:'villa',hourlyRatePaise:150001,maxGuests:10,amenities:['pool','parking']};
 const input={...form,requestId:randomUUID()};
 try{
  for(let i=0;i<ids.length;i++){const userId=ids[i],token=randomBytes(32).toString('hex');cookies.push('ff_session='+token);
   await users.insertOne({_id:userId,email:randomUUID()+'@example.invalid',name:'Synthetic account',password:'unused-fixture',role:['admin','admin','user','admin','superadmin'][i]});
   await db.collection('sessions').insertOne({tokenHash:createHash('sha256').update(token).digest('hex'),userId,createdAt:new Date(),expiresAt:new Date(Date.now()+3600000)});
   if(i<2)await apps.insertOne({ownerId:userId,status:'approved',revision:1});
  }
  const [owner,other,guest,unverified,superadmin]=cookies,off=await start(false),url=await start(true);
  assert.equal((await call(off,base+'/capabilities','GET',undefined,owner)).body.enabled,false);
  assert.equal((await call(off,base,'POST',input,owner)).status,404);
  assert.throws(()=>createApp({...config,enableOwnerOnboarding:false,enableOwnerProperties:true}),/require isolated owner onboarding/);
  assert.equal((await call(url,base,'POST',input)).status,401);
  assert.equal((await call(url,base,'POST',input,owner,'https://invalid.example')).status,403);
  for(const cookie of [guest,unverified,superadmin])assert.equal((await call(url,base,'POST',input,cookie)).status,403);
  for(const bad of [{status:'published'},{ownerId:String(ids[1])},{slug:'arbitrary'},{images:['https://example.invalid']},{hourlyRatePaise:0},{hourlyRatePaise:1.5},{maxGuests:1001},{maxGuests:'10'},{amenities:['unknown']},{amenities:['pool','pool']},{propertyType:'unknown'},{description:'x'.repeat(2001)}])assert.equal((await call(url,base,'POST',{...input,...bad},owner)).status,400);
  const both=await Promise.all([call(url,base,'POST',input,owner),call(url,base,'POST',input,owner)]);
  assert.deepEqual(both.map(r=>r.status).sort(),[200,201]);
  const p=both[0].body.property,pid=new O(p.id),path=base+'/'+p.id;
  assert.equal(both[1].body.property.id,p.id);assert.equal(p.status,'draft');assert.equal(p.revision,1);assert.equal(p.hourlyRatePaise,150001);
  assert.equal(await properties.countDocuments({ownerId:ids[0]}),1);
  assert.equal(await events.countDocuments({propertyId:pid}),1);
  assert.equal((await call(url,base,'POST',{...input,maxGuests:11},owner)).status,409);
  assert.equal((await call(url,base,'GET',undefined,other)).body.properties.length,0);
  assert.equal((await call(url,path,'GET',undefined,other)).status,404);
  assert.equal((await call(url,path,'PATCH',{...form,revision:1},other)).status,404);
  assert.equal((await call(url,path,'DELETE',{revision:1},other)).status,404);
  assert.equal((await call(url,'/properties/'+p.slug)).status,404);
  assert.equal((await call(url,path,'PATCH',{...form,revision:1,status:'published'},owner)).status,400);
  const edits=await Promise.all([call(url,path,'PATCH',{...form,revision:1,hourlyRatePaise:200002},owner),call(url,path,'PATCH',{...form,revision:1,maxGuests:12},owner)]);
  assert.deepEqual(edits.map(r=>r.status).sort(),[200,409]);
  const edited=edits.find(r=>r.status===200).body.property;assert.equal(edited.revision,2);assert.equal(edited.slug,p.slug);
  assert.equal(await events.countDocuments({propertyId:pid}),2);
  const restarted=await start(true);
  assert.deepEqual((await call(restarted,path,'GET',undefined,owner)).body.property,edited);
  const archives=await Promise.all([call(url,path,'DELETE',{revision:2},owner),call(url,path,'DELETE',{revision:2},owner)]);
  assert.ok(archives.every(r=>r.status===200&&r.body.property.archived));assert.equal(archives.filter(r=>r.body.duplicate).length,1);
  assert.equal(await events.countDocuments({propertyId:pid}),3);
  assert.equal((await call(url,path,'PATCH',{...form,revision:3},owner)).status,409);
  assert.equal((await call(url,'/properties/'+p.slug)).status,404);
  assert.ok(await properties.findOne({_id:pid,archivedAt:{$exists:true}}));
  assert.equal((await call(url,base,'POST',input,owner)).body.property.id,p.id);
  const p2=(await call(url,base,'POST',{...form,requestId:randomUUID()},owner)).body.property,p2id=new O(p2.id),path2=base+'/'+p2.id;
  await properties.updateOne({_id:p2id},{$set:{status:'published'}});
  assert.equal((await call(url,path2,'PATCH',{...form,revision:1},owner)).status,409);
  assert.equal((await call(url,path2,'DELETE',{revision:1},owner)).status,409);
  await properties.updateOne({_id:p2id},{$set:{status:'draft'}});
  const now=new Date();
  await reservations.insertOne({propertyId:p2id,guestId:ids[2],requestId:randomUUID(),startsAt:new Date(+now+86400000),endsAt:new Date(+now+100800000),guests:1,quotedPaise:600004,currency:'INR',status:'cancelled',holdExpiresAt:now,createdAt:now});
  assert.equal((await call(url,path2,'DELETE',{revision:1},owner)).status,409);
  const legacy={ownerId:ids[0],slug:'legacy-'+randomUUID(),name:'Legacy draft',city:'Test',status:'draft',maxGuests:1,hourlyRatePaise:100};
  const legacyId=(await properties.insertOne(legacy)).insertedId;
  assert.equal((await call(url,base+'/'+legacyId,'PATCH',{...form,revision:1},owner)).status,409);
  // Stable pagination never returns another owner's records.
  await properties.insertMany(Array.from({length:26},()=>({...legacy,_id:new O(),slug:'fixture-'+randomUUID()})));
  const first=(await call(url,base,'GET',undefined,owner)).body;
  assert.equal(first.properties.length,25);assert.ok(first.nextCursor);
  const second=(await call(url,base+'?cursor='+first.nextCursor,'GET',undefined,owner)).body;
  assert.equal(second.properties.length,4);assert.ok(second.properties.every(r=>!first.properties.some(x=>x.id===r.id)));
  await apps.updateOne({ownerId:ids[0]},{$set:{status:'rejected'}});
  assert.equal((await call(url,base,'GET',undefined,owner)).status,403);
  assert.equal((await call(url,path2,'PATCH',{...form,revision:1},owner)).status,403);
  await users.updateOne({_id:ids[1]},{$set:{role:'user'}});
  assert.equal((await call(url,base,'POST',{...form,requestId:randomUUID()},other)).status,403);
  try{process.env.NODE_ENV='production';assert.throws(()=>createApp({...config,enableOwnerProperties:true}),/isolated local/);}finally{process.env.NODE_ENV='test'}
 }finally{
  for(const server of servers)await new Promise(r=>server.close(r));
  const pids=(await properties.find({ownerId:{$in:ids}}).toArray()).map(p=>p._id);
  await reservations.deleteMany({propertyId:{$in:pids}});await events.deleteMany({ownerId:{$in:ids}});await requests.deleteMany({ownerId:{$in:ids}});await properties.deleteMany({ownerId:{$in:ids}});await apps.deleteMany({ownerId:{$in:ids}});await db.collection('sessions').deleteMany({userId:{$in:ids}});await users.deleteMany({_id:{$in:ids}});await client.close();
 }
});
