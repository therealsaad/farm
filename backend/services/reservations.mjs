import mongoose from 'mongoose';
const {ObjectId}=mongoose.mongo;
const fail=(message,status=400)=>Object.assign(new Error(message),{status});
export async function holdReservation(client,db,guestId,input,{allowTestPublication=false}={}){
 if(db.databaseName!=='funfarm_v2') throw fail('Unexpected database',500);
 if(!/^[a-f0-9]{24}$/i.test(String(guestId))||!/^[a-f0-9]{24}$/i.test(String(input?.propertyId))) throw fail('Invalid IDs');
 const guest=new ObjectId(String(guestId)),propertyId=new ObjectId(String(input.propertyId));
 const {requestId,guests}=input;
 if(typeof requestId!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(requestId)) throw fail('Invalid request ID');
 if(typeof input.startsAt!=='string'||typeof input.endsAt!=='string'||!/(Z|[+-]\d\d:\d\d)$/.test(input.startsAt)||!/(Z|[+-]\d\d:\d\d)$/.test(input.endsAt)) throw fail('Offset-aware timestamps required');
 const startsAt=new Date(input.startsAt),endsAt=new Date(input.endsAt),hours=(endsAt-startsAt)/3600000;
 if(![4,6,8,12,24].includes(hours)||!Number.isInteger(guests)||guests<1) throw fail('Invalid slot or guest count');
 const session=client.startSession();
 try{
 // Establish the lock document before the transaction to avoid competing upserts.
 try{await db.collection('guest_locks').updateOne({_id:guest},{$setOnInsert:{version:0}},{upsert:true});}catch(e){if(e.code!==11000)throw e;}
 return await session.withTransaction(async()=>{
  const opts={session},reservations=db.collection('reservations');
  await db.collection('guest_locks').updateOne({_id:guest},{$inc:{version:1}},opts);
  const prior=await reservations.findOne({guestId:guest,requestId},opts);
  const now=new Date();
  if(prior){
   if(!prior.propertyId.equals(propertyId)||+prior.startsAt!==+startsAt||+prior.endsAt!==+endsAt||prior.guests!==guests)throw fail('Request ID already used',409);
   if(prior.status==='held'&&prior.holdExpiresAt<=now){await reservations.updateOne({_id:prior._id,status:'held'},{$set:{status:'expired'}},opts);prior.status='expired';}
   return prior;
  }
  const updated=await db.collection('properties').updateOne({_id:propertyId,status:'published',archivedAt:{$exists:false},...(!allowTestPublication?{publicationMode:{$ne:'test'}}:{})},{$inc:{reservationVersion:1}},opts);
  if(!updated.matchedCount)throw fail('Property unavailable',404);
  const property=await db.collection('properties').findOne({_id:propertyId},opts);
  if(startsAt<=now||startsAt>new Date(+now+365*86400000)||guests>property.maxGuests)throw fail('Invalid time or capacity');
  await reservations.updateMany({propertyId,status:'held',holdExpiresAt:{$lte:now}},{$set:{status:'expired'}},opts);
  if(await reservations.countDocuments({guestId:guest,status:'held',holdExpiresAt:{$gt:now}},opts)>=3)throw fail('Too many active holds',409);
  if(await reservations.findOne({propertyId,status:{$in:['held','confirmed']},startsAt:{$lt:endsAt},endsAt:{$gt:startsAt}},opts))throw fail('Requested slot unavailable',409);
  const doc={_id:new ObjectId(),propertyId,guestId:guest,requestId,startsAt,endsAt,guests,quotedPaise:property.hourlyRatePaise*hours,currency:'INR',status:'held',holdExpiresAt:new Date(Math.min(+now+600000,+startsAt)),createdAt:now};
  await reservations.insertOne(doc,opts);return doc;
 },{readConcern:{level:'snapshot'},writeConcern:{w:'majority'}});
 }finally{await session.endSession();}
}
