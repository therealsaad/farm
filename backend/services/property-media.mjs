import mongoose from 'mongoose';
import {assertOwnerOnboardingMode} from './owner-onboarding.mjs';
import {optimizePropertyImage} from './property-image.mjs';
const {ObjectId,Binary}=mongoose.mongo;
const fail=(status,message)=>Object.assign(new Error(message),{status});
const id=v=>{if(typeof v!=='string'||!/^[a-f0-9]{24}$/i.test(v))throw fail(400,'Invalid identifier');return new ObjectId(v);};
const guard=db=>{assertOwnerOnboardingMode();if(db.databaseName!=='funfarm_v2')throw Error('Unexpected database');};
const tx=async(client,fn)=>{const session=client.startSession();try{return await session.withTransaction(()=>fn({session}),{readConcern:{level:'snapshot'},writeConcern:{w:'majority'}});}finally{await session.endSession();}};
const metadata={image:0,thumbnail:0};
const view=m=>({id:String(m._id),propertyId:String(m.propertyId),status:m.status,revision:m.revision,width:m.width,height:m.height,bytes:m.bytes,reason:m.reason??null,createdAt:m.createdAt});
async function access(db,actor,role,opts={},lock=false){
 const filter={_id:actor,role,disabled:{$ne:true}},users=db.collection('users');
 const u=lock?await users.updateOne(filter,{$inc:{ownerReviewVersion:1}},opts):await users.findOne(filter,{...opts,projection:{_id:1}});
 if(!u||(lock&&!u.matchedCount))throw fail(403,'Access denied');
 if(role==='admin'&&!await db.collection('owner_verifications').findOne({ownerId:actor,status:'approved',revision:{$gte:1}},opts))throw fail(403,'Approved owner access required');
}
async function property(db,pid,owner,opts={},lock=false){
 const filter={_id:pid,...(owner?{ownerId:owner}:{})},col=db.collection('properties');
 if(lock){const r=await col.updateOne({...filter,status:'draft',archivedAt:{$exists:false},editRevision:{$gte:1}},{$inc:{reservationVersion:1}},opts);if(!r.matchedCount)throw fail(409,'Managed draft unavailable');}
 const p=await col.findOne(filter,opts);if(!p)throw fail(404,'Property not found');return p;
}
async function log(db,m,actor,action,opts){await db.collection('property_media_events').insertOne({eventId:String(m._id)+':'+m.revision,mediaId:m._id,propertyId:m.propertyId,actorId:actor,action,revision:m.revision,createdAt:new Date()},opts);}
export async function uploadMedia(client,db,userId,propertyId,raw,mime){
 guard(db);const owner=id(String(userId)),pid=id(propertyId);await access(db,owner,'admin');const p=await property(db,pid,owner);
 if(p.status!=='draft'||p.archivedAt||!p.editRevision)throw fail(409,'Managed draft unavailable');
 const optimized=await optimizePropertyImage(raw,mime);
 return tx(client,async opts=>{
  await access(db,owner,'admin',opts,true);await property(db,pid,owner,opts,true);
  const col=db.collection('property_media'),existing=await col.findOne({propertyId:pid,sha256:optimized.sha256},{...opts,projection:metadata});
  if(existing)return {media:view(existing),duplicate:true};
  if(await col.countDocuments({propertyId:pid},opts)>=12)throw fail(409,'Maximum 12 uploaded images per draft, including moderation history');
  const m={_id:new ObjectId(),propertyId:pid,ownerId:owner,status:'pending',revision:1,createdAt:new Date(),...optimized,image:new Binary(optimized.image),thumbnail:new Binary(optimized.thumbnail)};
  await col.insertOne(m,opts);await log(db,m,owner,'uploaded',opts);return {media:view(m),duplicate:false};
 });
}
export async function listMedia(db,userId,propertyId){
 guard(db);const owner=id(String(userId)),pid=id(propertyId);await access(db,owner,'admin');await property(db,pid,owner);
 const rows=await db.collection('property_media').find({propertyId:pid,ownerId:owner},{projection:metadata}).sort({_id:1}).limit(12).toArray();return rows.map(view);
}
export async function readMedia(db,userId,role,mediaId,variant){
 guard(db);const actor=id(String(userId));if(!['admin','superadmin'].includes(role))throw fail(403,'Access denied');await access(db,actor,role);
 if(!['image','thumbnail'].includes(variant))throw fail(400,'Invalid image variant');
 const m=await db.collection('property_media').findOne({_id:id(mediaId),...(role==='admin'?{ownerId:actor}:{})},{projection:{[variant]:1,propertyId:1,ownerId:1}});
 if(!m)throw fail(404,'Image not found');await property(db,m.propertyId,role==='admin'?actor:null);
 return Buffer.from(m[variant].value());
}
export async function moderationQueue(db,userId,cursor){
 guard(db);await access(db,id(String(userId)),'superadmin');
 const rows=await db.collection('property_media').aggregate([{$match:{status:'pending',...(cursor?{_id:{$gt:id(cursor)}}:{})}},{$project:metadata},{$sort:{_id:1}},{$lookup:{from:'properties',localField:'propertyId',foreignField:'_id',as:'property'}},{$match:{property:{$elemMatch:{status:'draft',archivedAt:{$exists:false},editRevision:{$gte:1}}}}},{$limit:26},{$project:{property:0}}]).toArray();
 return {media:rows.slice(0,25).map(view),nextCursor:rows.length>25?String(rows[24]._id):null};
}
export async function moderateMedia(client,db,userId,mediaId,input){
 guard(db);const actor=id(String(userId)),mid=id(mediaId);
 if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).some(k=>!['revision','decision','reason','rightsConfirmed'].includes(k))||!Number.isSafeInteger(input.revision)||input.revision<1||!['approved','rejected'].includes(input.decision))throw fail(400,'Invalid review');
 if(input.decision==='approved'&&(input.rightsConfirmed!==true||input.reason!==undefined))throw fail(400,'Manual image review required');
 if(input.decision==='rejected'&&(!['not_property_photo','rights_unverified','quality','privacy','other'].includes(input.reason)||input.rightsConfirmed!==undefined))throw fail(400,'Select a rejection reason');
 return tx(client,async opts=>{
  await access(db,actor,'superadmin',opts,true);const col=db.collection('property_media'),m=await col.findOne({_id:mid},{...opts,projection:metadata});
  if(!m)throw fail(404,'Image not found');
  if(m.ownerId.equals(actor))throw fail(403,'Self review prohibited');
  if(m.revision===input.revision+1&&m.status===input.decision&&(m.reason??null)===(input.reason??null))return {media:view(m),duplicate:true};
  if(m.status!=='pending'||m.revision!==input.revision)throw fail(409,'Image review changed');
  await property(db,m.propertyId,null,opts,true);
  const patch={status:input.decision,reason:input.reason??null,revision:m.revision+1,reviewedAt:new Date(),reviewedBy:actor};
  const r=await col.updateOne({_id:mid,status:'pending',revision:m.revision},{$set:patch},opts);
  if(!r.matchedCount)throw fail(409,'Review changed');
  const next={...m,...patch};await log(db,next,actor,input.decision,opts);return {media:view(next),duplicate:false};
 });
}
