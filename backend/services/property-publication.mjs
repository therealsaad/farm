import mongoose from 'mongoose';
import {assertOwnerOnboardingMode} from './owner-onboarding.mjs';
const {ObjectId}=mongoose.mongo;
const fail=(status,message)=>Object.assign(new Error(message),{status});
const id=v=>{if(typeof v!=='string'||!/^[a-f0-9]{24}$/i.test(v))throw fail(400,'Invalid identifier');return new ObjectId(v);};
const guard=db=>{assertOwnerOnboardingMode();if(db.databaseName!=='funfarm_v2')throw Error('Unexpected database');};
const tx=async(client,fn)=>{const session=client.startSession();try{return await session.withTransaction(()=>fn({session}),{readConcern:{level:'snapshot'},writeConcern:{w:'majority'}});}finally{await session.endSession();}};
async function access(db,actor,role,opts={},lock=false){
 const f={_id:actor,role,disabled:{$ne:true}},users=db.collection('users');
 const u=lock?await users.updateOne(f,{$inc:{ownerReviewVersion:1}},opts):await users.findOne(f,opts);
 if(!u||(lock&&!u.matchedCount))throw fail(403,'Access denied');
 if(role==='admin'&&!await db.collection('owner_verifications').findOne({ownerId:actor,status:'approved',revision:{$gte:1}},opts))throw fail(403,'Approved owner required');
}
async function lockProperty(db,pid,owner,opts){
 const col=db.collection('properties'),filter={_id:pid,...(owner?{ownerId:owner}:{})};
 const p=await col.findOne(filter,opts);if(!p)throw fail(404,'Property not found');
 if(p.archivedAt||!Number.isSafeInteger(p.editRevision))throw fail(409,'Managed property unavailable');
 await col.updateOne(filter,{$inc:{reservationVersion:1}},opts);return p;
}
async function ready(db,p,opts){
 if(!p.description?.trim()||!p.propertyType||!Array.isArray(p.amenities))throw fail(409,'Complete property details first');
 const media=db.collection('property_media');
 if(!await media.findOne({propertyId:p._id,ownerId:p.ownerId,status:'approved'},{...opts,projection:{_id:1}}))throw fail(409,'At least one approved photo required');
 if(await media.findOne({propertyId:p._id,status:'pending'},{...opts,projection:{_id:1}}))throw fail(409,'Resolve pending photo reviews first');
}
const view=(p,a)=>({propertyId:String(p._id),slug:p.slug,name:p.name,city:p.city,description:p.description??'',propertyType:p.propertyType,amenities:p.amenities??[],maxGuests:p.maxGuests,hourlyRatePaise:p.hourlyRatePaise,status:p.status,publicationStatus:a?.status??'not_submitted',revision:a?.revision??null,editRevision:p.editRevision,reason:a?.reason??null});
async function log(db,a,actor,action,opts){await db.collection('property_publication_events').insertOne({eventId:String(a.propertyId)+':'+a.revision+':'+action,propertyId:a.propertyId,actorId:actor,revision:a.revision,action,createdAt:new Date()},opts);}
export async function getPublication(db,userId,propertyId){
 guard(db);const owner=id(String(userId)),pid=id(propertyId);await access(db,owner,'admin');
 const p=await db.collection('properties').findOne({_id:pid,ownerId:owner});if(!p)throw fail(404,'Property not found');
 return view(p,await db.collection('property_publications').findOne({propertyId:pid}));
}
export async function submitPublication(client,db,userId,propertyId,input){
 guard(db);if(!input||Object.keys(input).length!==1||!Number.isSafeInteger(input.editRevision))throw fail(400,'Expected edit revision required');
 const owner=id(String(userId)),pid=id(propertyId);
 return tx(client,async opts=>{
  await access(db,owner,'admin',opts,true);const p=await lockProperty(db,pid,owner,opts);
  if(!['draft','suspended'].includes(p.status)||p.editRevision!==input.editRevision)throw fail(409,'Property changed or is already published');
  await ready(db,p,opts);
  const col=db.collection('property_publications'),prior=await col.findOne({propertyId:pid},opts);
  // The lock increments inventory version. Use the post-lock version as review snapshot.
  const a={propertyId:pid,ownerId:owner,status:'pending',revision:(prior?.revision??0)+1,editRevision:p.editRevision,inventoryVersion:(p.reservationVersion??0)+1,updatedAt:new Date()};
  await col.replaceOne({propertyId:pid},a,{...opts,upsert:true});await log(db,a,owner,'submitted',opts);
  return view(p,a);
 });
}
export async function reviewQueue(db,userId,{status='pending',cursor}={}){
 guard(db);await access(db,id(String(userId)),'superadmin');
 if(!['pending','published','suspended','rejected'].includes(status))throw fail(400,'Invalid status');
 const rows=await db.collection('property_publications').aggregate([{$match:{status,...(cursor?{_id:{$gt:id(cursor)}}:{})}},{$sort:{_id:1}},{$lookup:{from:'properties',localField:'propertyId',foreignField:'_id',as:'property'}},{$unwind:'$property'},{$match:{'property.archivedAt':{$exists:false}}},{$limit:26}]).toArray();
 const page=rows.slice(0,25);const photos=await db.collection('property_media').find({propertyId:{$in:page.map(a=>a.propertyId)},status:'approved'},{projection:{propertyId:1,_id:1}}).sort({_id:1}).toArray();
 return {properties:page.map(a=>({...view(a.property,a),photos:photos.filter(m=>m.propertyId.equals(a.propertyId)).map(m=>String(m._id)).slice(0,12)})),nextCursor:rows.length>25?String(rows[24]._id):null};
}
export async function reviewPublication(client,db,userId,propertyId,input){
 guard(db);if(!input||Array.isArray(input)||Object.keys(input).some(k=>!['revision','decision','confirmed','reason'].includes(k))||!Number.isSafeInteger(input.revision)||!['published','rejected','suspended'].includes(input.decision))throw fail(400,'Invalid publication review');
 if(input.decision==='published'&&(input.confirmed!==true||input.reason!==undefined))throw fail(400,'Manual listing review required');
 if(input.decision!=='published'&&(!['details','media','eligibility','safety','other'].includes(input.reason)||input.confirmed!==undefined))throw fail(400,'Review reason required');
 const actor=id(String(userId)),pid=id(propertyId);
 return tx(client,async opts=>{
  await access(db,actor,'superadmin',opts,true);
  const col=db.collection('property_publications'),a=await col.findOne({propertyId:pid},opts);
  if(!a)throw fail(404,'Publication not found');
  // Serialize reviewer, owner eligibility and property locks before publishing.
  if(a.ownerId.equals(actor))throw fail(403,'Self review prohibited');
  if(input.decision==='published')await access(db,a.ownerId,'admin',opts,true);
  const p=await lockProperty(db,pid,null,opts);
  if(a.revision===input.revision&&a.status===input.decision&&(a.reason??null)===(input.reason??null))return view(p,a);
  if(a.revision!==input.revision)throw fail(409,'Review changed');
  if(input.decision==='suspended'){
   if(a.status!=='published'||p.status!=='published')throw fail(409,'Listing is not published');
  }else{
   if(a.status!=='pending'||!['draft','suspended'].includes(p.status))throw fail(409,'Review no longer pending');
   if(input.decision==='published'){
    if(a.editRevision!==p.editRevision||a.inventoryVersion!==p.reservationVersion)throw fail(409,'Listing changed after submission; owner must resubmit');
    await ready(db,p,opts);
   }
  }
  const patch={status:input.decision,reason:input.reason??null,updatedAt:new Date(),reviewedBy:actor};
  const propertyStatus=input.decision==='published'?'published':input.decision==='suspended'?'suspended':p.status;
  if(propertyStatus!==p.status)await db.collection('properties').updateOne({_id:pid},{$set:{status:propertyStatus,publicationMode:'test',updatedAt:new Date()}},opts);
  await col.updateOne({_id:a._id},{$set:patch},opts);await log(db,a,actor,input.decision,opts);
  return view({...p,status:propertyStatus},{...a,...patch});
 });
}
