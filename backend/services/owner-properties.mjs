import mongoose from 'mongoose';
import {randomUUID} from 'node:crypto';
import {assertOwnerOnboardingMode} from './owner-onboarding.mjs';
import {AMENITIES,PROPERTY_TYPES} from '../../lib/property-fields.mjs';
const {ObjectId}=mongoose.mongo;
const fail=(status,message)=>Object.assign(new Error(message),{status});
const id=v=>{if(typeof v!=='string'||!/^[a-f0-9]{24}$/i.test(v))throw fail(400,'Invalid identifier');return new ObjectId(v);};
const guard=db=>{assertOwnerOnboardingMode();if(db.databaseName!=='funfarm_v2')throw Error('Unexpected database');};
const tx=async(client,fn)=>{const session=client.startSession();try{return await session.withTransaction(()=>fn({session}),{readConcern:{level:'snapshot'},writeConcern:{w:'majority'}});}finally{await session.endSession();}};
const keys=['name','city','description','propertyType','hourlyRatePaise','maxGuests','amenities'];
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function bounded(v,min,max){if(typeof v!=='string'||v.trim().length<min||v.trim().length>max||/[\u0000-\u0008\u000b-\u001f\u007f]/.test(v))throw fail(400,'Invalid property text');return v.trim();}
function integer(v,min,max){if(!Number.isSafeInteger(v)||v<min||v>max)throw fail(400,'Invalid price or capacity');return v;}
export function validatePropertyDetails(input,extra=[]){
 if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).some(k=>![...keys,...extra].includes(k)))throw fail(400,'Unexpected property fields');
 if(!PROPERTY_TYPES.includes(input.propertyType))throw fail(400,'Invalid property type');
 if(!Array.isArray(input.amenities)||input.amenities.length>AMENITIES.length||input.amenities.some(a=>!AMENITIES.includes(a))||new Set(input.amenities).size!==input.amenities.length)throw fail(400,'Invalid amenities');
 return {name:bounded(input.name,2,100),city:bounded(input.city,2,80),description:bounded(input.description,0,2000),propertyType:input.propertyType,hourlyRatePaise:integer(input.hourlyRatePaise,1,100000000),maxGuests:integer(input.maxGuests,1,1000),amenities:[...input.amenities].sort()};
}
async function ownerAccess(db,owner,opts={},lock=false){
 const filter={_id:owner,role:'admin',disabled:{$ne:true}},users=db.collection('users');
 const user=lock?await users.findOneAndUpdate(filter,{$inc:{ownerReviewVersion:1}},{...opts,returnDocument:'after'}):await users.findOne(filter,{...opts,projection:{_id:1}});
 if(!user||!await db.collection('owner_verifications').findOne({ownerId:owner,status:'approved',revision:{$gte:1}},opts))throw fail(403,'Approved owner access required');
}
function view(p){
 return {id:String(p._id),slug:p.slug,name:p.name,city:p.city,description:p.description??'',propertyType:p.propertyType??'farmhouse',hourlyRatePaise:p.hourlyRatePaise,maxGuests:p.maxGuests,amenities:p.amenities??[],status:p.status,archived:!!p.archivedAt,revision:p.editRevision??null,createdAt:p.createdAt??null,updatedAt:p.updatedAt??null};
}
async function owned(db,owner,pid,opts){
 const p=await db.collection('properties').findOne({_id:pid,ownerId:owner},opts);
 if(!p)throw fail(404,'Property not found');return p;
}
async function audit(db,p,action,opts){
 await db.collection('property_edit_events').insertOne({eventId:String(p._id)+':'+p.editRevision,propertyId:p._id,ownerId:p.ownerId,revision:p.editRevision,action,createdAt:new Date(),snapshot:view(p)},opts);
}
function editable(p,revision){
 if(!Number.isSafeInteger(revision)||revision<1)throw fail(400,'Invalid edit revision');
 if(p.status!=='draft'||p.archivedAt||p.editRevision!==revision)throw fail(409,'Draft is no longer editable or has changed; refresh');
}
export async function listOwnerProperties(db,userId,cursor){
 guard(db);const owner=id(String(userId));await ownerAccess(db,owner);
 const rows=await db.collection('properties').find({ownerId:owner,...(cursor?{_id:{$lt:id(cursor)}}:{})}).sort({_id:-1}).limit(26).toArray();
 return {properties:rows.slice(0,25).map(view),nextCursor:rows.length>25?String(rows[24]._id):null};
}
export async function readOwnerProperty(db,userId,propertyId){
 guard(db);const owner=id(String(userId));await ownerAccess(db,owner);return view(await owned(db,owner,id(propertyId),{}));
}
export async function createOwnerProperty(client,db,userId,input){
 guard(db);const details=validatePropertyDetails(input,['requestId']);
 if(typeof input.requestId!=='string'||!uuid.test(input.requestId))throw fail(400,'Invalid request ID');
 const owner=id(String(userId)),requestId=input.requestId.toLowerCase(),fingerprint=JSON.stringify(details);
 return tx(client,async opts=>{
  await ownerAccess(db,owner,opts,true);
  const col=db.collection('properties'),prior=await db.collection('property_create_requests').findOne({ownerId:owner,requestId},opts);
  if(prior){if(prior.fingerprint!==fingerprint)throw fail(409,'Request ID already used');return {property:view(await owned(db,owner,prior.propertyId,opts)),duplicate:true};}
  if(await col.countDocuments({ownerId:owner,archivedAt:{$exists:false}},opts)>=100)throw fail(409,'Property limit reached');
  const now=new Date(),p={_id:new ObjectId(),ownerId:owner,slug:'farm-'+randomUUID(),...details,status:'draft',editRevision:1,reservationVersion:0,createdAt:now,updatedAt:now};
  await col.insertOne(p,opts);
  await db.collection('property_create_requests').insertOne({ownerId:owner,requestId,propertyId:p._id,fingerprint,createdAt:now},opts);
  await audit(db,p,'created',opts);return {property:view(p),duplicate:false};
 });
}
export async function updateOwnerProperty(client,db,userId,propertyId,input){
 guard(db);const details=validatePropertyDetails(input,['revision']),owner=id(String(userId)),pid=id(propertyId);
 return tx(client,async opts=>{
  await ownerAccess(db,owner,opts,true);const p=await owned(db,owner,pid,opts);editable(p,input.revision);
  const patch={...details,editRevision:p.editRevision+1,updatedAt:new Date()};
  const changed=await db.collection('properties').updateOne({_id:pid,ownerId:owner,status:'draft',editRevision:p.editRevision,archivedAt:{$exists:false}},{$set:patch,$inc:{reservationVersion:1}},opts);
  if(changed.matchedCount!==1)throw fail(409,'Draft changed');
  const next={...p,...patch};await audit(db,next,'updated',opts);return view(next);
 });
}
export async function archiveOwnerProperty(client,db,userId,propertyId,input){
 guard(db);if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).some(k=>k!=='revision')||!Number.isSafeInteger(input.revision)||input.revision<1)throw fail(400,'Invalid archive request');
 const owner=id(String(userId)),pid=id(propertyId);
 return tx(client,async opts=>{
  await ownerAccess(db,owner,opts,true);const p=await owned(db,owner,pid,opts);
  if(p.archivedAt&&p.editRevision===input.revision+1)return {property:view(p),duplicate:true};
  editable(p,input.revision);
  if(await db.collection('reservations').findOne({propertyId:pid},opts))throw fail(409,'Property has reservation history; administrative review required');
  const patch={archivedAt:new Date(),updatedAt:new Date(),editRevision:p.editRevision+1};
  const changed=await db.collection('properties').updateOne({_id:pid,ownerId:owner,status:'draft',editRevision:p.editRevision,archivedAt:{$exists:false}},{$set:patch,$inc:{reservationVersion:1}},opts);
  if(changed.matchedCount!==1)throw fail(409,'Draft changed');
  const next={...p,...patch};await audit(db,next,'archived',opts);return {property:view(next),duplicate:false};
 });
}
