import mongoose from 'mongoose';
import {assertTestOrderMode} from './test-payment-orders.mjs';
const {ObjectId}=mongoose.mongo;
const fail=(status,message)=>Object.assign(new Error(message),{status});
const id=v=>{if(!/^[a-f0-9]{24}$/i.test(String(v)))throw fail(400,'Invalid identifier');return new ObjectId(String(v));};
// Independent of payment flags, but uses the same isolated test database guard.
export function assertOwnerOnboardingMode(){assertTestOrderMode();}
const guard=db=>{assertOwnerOnboardingMode();if(db.databaseName!=='funfarm_v2')throw Error('Unexpected database');};
const tx=async(client,fn)=>{const session=client.startSession();try{return await session.withTransaction(()=>fn({session}),{readConcern:{level:'snapshot'},writeConcern:{w:'majority'}});}finally{await session.endSession();}};
const reasons=new Set(['authority_not_verified','adult_representative_not_verified','property_details_incomplete','other']);
const statuses=new Set(['pending','approved','rejected']);
function fields(input,keys){
 if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).some(k=>!keys.includes(k)))throw fail(400,'Unexpected application fields');
}
function bounded(v,min,max){if(typeof v!=='string'||v.trim().length<min||v.trim().length>max||/[\u0000-\u001f\u007f]/.test(v))throw fail(400,'Invalid application details');return v.trim();}
function publicApplication(a){
 if(!a)return null;
 return {id:String(a._id),ownerId:String(a.ownerId),status:a.status,revision:a.revision??null,propertyName:a.propertyName??null,city:a.city??null,relationship:a.relationship??null,submittedAt:a.submittedAt??null,reviewedAt:a.reviewedAt??null,reason:a.reason??null};
}
async function event(db,a,actorId,action,opts,extra={}){
 await db.collection('owner_application_events').insertOne({eventId:String(a._id)+':'+a.revision+':'+action,applicationId:a._id,ownerId:a.ownerId,actorId,revision:a.revision,action,createdAt:new Date(),...extra},opts);
}
export async function readOwnerApplication(db,userId){
 guard(db);return publicApplication(await db.collection('owner_verifications').findOne({ownerId:id(userId)}));
}
export async function submitOwnerApplication(client,db,userId,input){
 guard(db);fields(input,['propertyName','city','relationship','authorizedAdultRepresentative']);
 const details={propertyName:bounded(input.propertyName,2,100),city:bounded(input.city,2,80),relationship:input.relationship};
 if(!['owner','authorized_representative'].includes(details.relationship)||input.authorizedAdultRepresentative!==true)throw fail(400,'An authorized adult representative is required');
 const ownerId=id(userId);
 return tx(client,async opts=>{
  // Serialize submissions/reviews via applicant user document; never trust client role.
  const user=await db.collection('users').findOneAndUpdate({_id:ownerId,role:'user',disabled:{$ne:true}},{$inc:{ownerReviewVersion:1}},{...opts,returnDocument:'after'});
  if(!user)throw fail(409,'Only active guest accounts may apply');
  const col=db.collection('owner_verifications'),previous=await col.findOne({ownerId},opts);
  if(previous&&!Number.isSafeInteger(previous.revision))throw fail(409,'Legacy application requires operator review');
  if(previous?.status==='pending'){
   if(Object.keys(details).every(k=>previous[k]===details[k]))return {application:publicApplication(previous),duplicate:true};
   throw fail(409,'An application is already under review');
  }
  if(previous?.status==='approved')throw fail(409,'Application already approved');
  const a={_id:previous?._id??new ObjectId(),ownerId,status:'pending',revision:(previous?.revision??0)+1,...details,submittedAt:new Date(),reviewedAt:null,reason:null};
  if(previous)await col.replaceOne({_id:a._id,revision:previous.revision},a,opts);else await col.insertOne(a,opts);
  await event(db,a,ownerId,'submitted',opts,{details});
  return {application:publicApplication(a),duplicate:false};
 });
}
export async function listOwnerApplications(db,actorId,{status='pending',cursor}={}){
 guard(db);const actor=await db.collection('users').findOne({_id:id(actorId),role:'superadmin',disabled:{$ne:true}},{projection:{_id:1}});
 if(!actor)throw fail(403,'Superadmin access required');
 if(!statuses.has(status))throw fail(400,'Invalid status filter');
 const filter={status,...(cursor?{_id:{$gt:id(cursor)}}:{})};
 const rows=await db.collection('owner_verifications').find(filter).sort({_id:1}).limit(26).toArray();
 return {applications:rows.slice(0,25).map(publicApplication),nextCursor:rows.length>25?String(rows[24]._id):null};
}
export async function reviewOwnerApplication(client,db,actorId,applicationId,input){
 guard(db);fields(input,['decision','revision','authorityConfirmed','adultRepresentativeConfirmed','reason']);
 if(!Number.isSafeInteger(input.revision)||input.revision<1||!['approved','rejected'].includes(input.decision))throw fail(400,'Invalid review');
 if(input.decision==='approved'&&(input.authorityConfirmed!==true||input.adultRepresentativeConfirmed!==true||input.reason!==undefined))throw fail(400,'Both manual verification checks are required');
 if(input.decision==='rejected'&&(!reasons.has(input.reason)||input.authorityConfirmed!==undefined||input.adultRepresentativeConfirmed!==undefined))throw fail(400,'Select a rejection reason');
 const actor=id(actorId),aid=id(applicationId);
 return tx(client,async opts=>{
  // Reviewer role is checked inside the transaction and its document is write-locked.
  const reviewer=await db.collection('users').updateOne({_id:actor,role:'superadmin',disabled:{$ne:true}},{$inc:{ownerReviewVersion:1}},opts);
  if(!reviewer.matchedCount)throw fail(403,'Superadmin access required');
  const col=db.collection('owner_verifications'),a=await col.findOne({_id:aid},opts);
  if(!a)throw fail(404,'Application not found');
  if(a.ownerId.equals(actor))throw fail(403,'Self review prohibited');
  if(a.revision!==input.revision)throw fail(409,'Application changed; refresh review queue');
  if(a.status!=='pending'){
   if(a.status===input.decision&&(a.reason??null)===(input.reason??null))return {application:publicApplication(a),duplicate:true};
   throw fail(409,'Application already reviewed');
  }
  const userUpdate=await db.collection('users').updateOne({_id:a.ownerId,role:'user',disabled:{$ne:true}},{$inc:{ownerReviewVersion:1},...(input.decision==='approved'?{$set:{role:'admin',ownerApprovedAt:new Date()}}:{})},opts);
  if(!userUpdate.matchedCount)throw fail(409,'Applicant account is no longer eligible');
  const patch={status:input.decision,reviewedAt:new Date(),reviewedBy:actor,reason:input.reason??null};
  const changed=await col.updateOne({_id:aid,revision:a.revision,status:'pending'},{$set:patch},opts);
  if(changed.matchedCount!==1)throw fail(409,'Application changed');
  await event(db,a,actor,input.decision,opts,input.decision==='approved'?{manualChecks:{authorityConfirmed:true,adultRepresentativeConfirmed:true}}:{reason:input.reason});
  await db.collection('test_workflow_events').insertOne({eventId:String(a._id)+':'+a.revision+':owner.'+input.decision,type:'test.owner.'+input.decision,entityId:a._id,status:'pending',mode:'test',createdAt:patch.reviewedAt,payload:{schemaVersion:1,mode:'test',entityId:String(a._id),ownerId:a.ownerId,revision:a.revision,decision:input.decision}},opts);
  return {application:publicApplication({...a,...patch}),duplicate:false};
 });
}
