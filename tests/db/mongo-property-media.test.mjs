import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID,randomBytes,createHash} from 'node:crypto';
import mongoose from 'mongoose';
import sharp from 'sharp';
import {connectMongo} from '../../backend/db/mongo-foundation.mjs';
import {createApp} from '../../backend/app.mjs';
import {LOCAL_TEST_URI} from '../../backend/services/test-payment-orders.mjs';
import {optimizePropertyImage} from '../../backend/services/property-image.mjs';
const O=mongoose.mongo.ObjectId;
test('image decoding, optimization, private storage and owner/moderator isolation',async()=>{
 assert.equal(process.env.MONGODB_URI,LOCAL_TEST_URI);process.env.NODE_ENV='test';
 const {client,db}=await connectMongo(),ids=Array.from({length:4},()=>new O()),cookies=[],servers=[],pid=new O();
 const origin='http://localhost:3000',config={client,db,frontendOrigin:origin,secureCookies:false,enableOwnerOnboarding:true,enableOwnerProperties:true};
 const users=db.collection('users'),media=db.collection('property_media'),events=db.collection('property_media_events');
 const base='/property-media',gallery=base+'/properties/'+pid;
 async function start(enabled){const s=createApp({...config,enablePropertyMedia:enabled}).listen(0,'127.0.0.1');servers.push(s);await new Promise(r=>s.once('listening',r));return 'http://127.0.0.1:'+s.address().port+'/api';}
 async function call(url,path,method='GET',body,cookie,mime='application/json',requestOrigin=origin){const res=await fetch(url+path,{method,headers:{origin:requestOrigin,'content-type':mime,...(cookie?{cookie}:{})},...(body===undefined?{}:{body:mime==='application/json'?JSON.stringify(body):body})});return {status:res.status,body:res.headers.get('content-type')?.includes('image/webp')?Buffer.from(await res.arrayBuffer()):await res.json()};}
 try{
  for(let i=0;i<ids.length;i++){const userId=ids[i],token=randomBytes(32).toString('hex');cookies.push('ff_session='+token);await users.insertOne({_id:userId,email:randomUUID()+'@example.invalid',name:'Synthetic account',password:'unused-fixture',role:['admin','admin','user','superadmin'][i]});await db.collection('sessions').insertOne({tokenHash:createHash('sha256').update(token).digest('hex'),userId,createdAt:new Date(),expiresAt:new Date(Date.now()+3600000)});if(i<2)await db.collection('owner_verifications').insertOne({ownerId:userId,status:'approved',revision:1});}
  await db.collection('properties').insertOne({_id:pid,ownerId:ids[0],slug:'media-'+randomUUID(),name:'Synthetic media draft',city:'Test',status:'draft',editRevision:1,maxGuests:5,hourlyRatePaise:100});
  const [owner,other,guest,admin]=cookies,off=await start(false),url=await start(true);
  const photo=await sharp({create:{width:2000,height:1000,channels:3,background:'#408050'}}).png().toBuffer();
  const photo2=await sharp({create:{width:100,height:100,channels:3,background:'#806040'}}).jpeg().toBuffer();
  assert.equal((await call(off,gallery,'GET',undefined,owner)).status,404);
  assert.equal((await call(url,gallery,'POST',photo,undefined,'image/png')).status,401);
  assert.equal((await call(url,gallery,'POST',photo,owner,'image/png','https://invalid.example')).status,403);
  assert.equal((await call(url,gallery,'POST',photo,other,'image/png')).status,404);
  assert.equal((await call(url,gallery,'POST',photo,guest,'image/png')).status,403);
  assert.equal((await call(url,gallery,'POST',photo,owner,'image/jpeg')).status,400);
  assert.equal((await call(url,gallery,'POST',Buffer.from('not an image'),owner,'image/png')).status,400);
  assert.equal((await call(url,gallery,'POST',Buffer.alloc(5*1024*1024+1),owner,'image/png')).status,413);
  assert.equal((await call(url,gallery,'POST',photo,owner,'image/svg+xml')).status,415);
  const result=await Promise.all([call(url,gallery,'POST',photo,owner,'image/png'),call(url,gallery,'POST',photo,owner,'image/png')]);
  assert.deepEqual(result.map(x=>x.status).sort(),[200,201]);
  const m=result[0].body.media;assert.equal(m.id,result[1].body.media.id);assert.equal(m.width,1600);assert.equal(m.height,800);assert.equal(m.status,'pending');assert.equal(await events.countDocuments({mediaId:new O(m.id)}),1);
  const images=base+'/images/'+m.id;
  assert.equal((await call(url,images+'/thumbnail')).status,401);
  assert.equal((await call(url,images+'/thumbnail','GET',undefined,other)).status,404);
  assert.equal((await call(url,images+'/thumbnail','GET',undefined,guest)).status,403);
  const thumb=await call(url,images+'/thumbnail','GET',undefined,owner);assert.equal(thumb.status,200);assert.equal((await sharp(thumb.body).metadata()).width,400);
  const original=await call(url,images+'/image','GET',undefined,admin);const meta=await sharp(original.body).metadata();assert.equal(meta.format,'webp');assert.equal(meta.exif,undefined);
  assert.equal((await call(url,base+'/reviews','GET',undefined,owner)).status,403);
  assert.ok((await call(url,base+'/reviews','GET',undefined,admin)).body.media.some(x=>x.id===m.id));
  const review=base+'/reviews/'+m.id,approve={revision:1,decision:'approved',rightsConfirmed:true};
  assert.equal((await call(url,review,'POST',approve,owner)).status,403);
  assert.equal((await call(url,review,'POST',{...approve,rightsConfirmed:false},admin)).status,400);
  const decisions=await Promise.all([call(url,review,'POST',approve,admin),call(url,review,'POST',approve,admin)]);
  assert.ok(decisions.every(x=>x.status===200));assert.equal(decisions.filter(x=>x.body.duplicate).length,1);
  assert.equal((await call(url,review,'POST',{revision:1,decision:'rejected',reason:'quality'},admin)).status,409);
  const m2=(await call(url,gallery,'POST',photo2,owner,'image/jpeg')).body.media;
  assert.equal((await call(url,base+'/reviews/'+m2.id,'POST',{revision:1,decision:'rejected',reason:'quality'},admin)).body.media.status,'rejected');
  const restarted=await start(true),list=(await call(restarted,gallery,'GET',undefined,owner)).body.media;
  assert.equal(list.length,2);assert.equal(list.find(x=>x.id===m.id).status,'approved');assert.equal(list.find(x=>x.id===m.id).image,undefined);
  assert.equal((await db.collection('properties').findOne({_id:pid})).status,'draft');
  await db.collection('properties').updateOne({_id:pid},{$set:{archivedAt:new Date()}});
  assert.equal((await call(url,gallery,'POST',photo2,owner,'image/jpeg')).status,409);
  await users.updateOne({_id:ids[3]},{$set:{role:'user'}});assert.equal((await call(url,base+'/reviews','GET',undefined,admin)).status,403);
  await assert.rejects(optimizePropertyImage(Buffer.from('<svg/>'),'image/svg+xml'),e=>e.status===415);
 }finally{for(const s of servers)await new Promise(r=>s.close(r));await events.deleteMany({propertyId:pid});await media.deleteMany({propertyId:pid});await db.collection('properties').deleteOne({_id:pid});await db.collection('owner_verifications').deleteMany({ownerId:{$in:ids}});await db.collection('sessions').deleteMany({userId:{$in:ids}});await users.deleteMany({_id:{$in:ids}});await client.close();}
});
