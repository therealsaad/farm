import mongoose from 'mongoose';
import {createHash,timingSafeEqual} from 'node:crypto';
import {assertTestOrderMode} from './test-payment-orders.mjs';
import {ROUTES,EVENT_ID,SUPPORT_CATEGORIES,eventCollection,envelope} from './test-workflow-contract.mjs';
const O=mongoose.mongo.ObjectId;
const fail=(status,message)=>Object.assign(Error(message),{status});
const guard=db=>{assertTestOrderMode();if(db.databaseName!=='funfarm_v2')throw Error('Unexpected database')};
const validKey=k=>typeof k==='string'&&/^[a-f0-9]{64}$/i.test(k);
export function validateReceiverKey(key){if(!validKey(key))throw Error('Configure dedicated 32-byte hex receiver credential')}
export function receiverAuthorized(key,supplied){return validKey(key)&&validKey(supplied)&&timingSafeEqual(Buffer.from(key,'hex'),Buffer.from(supplied,'hex'))}
const digest=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const ack=(row,duplicate)=>({accepted:true,mode:'test',eventId:row.eventId,route:row.route,duplicate});
export async function receiveWorkflow(db,input){
 guard(db);
 if(!input||Array.isArray(input)||Object.keys(input).some(k=>!['eventId','type'].includes(k))||typeof input.eventId!=='string'||!EVENT_ID.test(input.eventId)||typeof input.type!=='string'||!Object.hasOwn(ROUTES,input.type))throw fail(400,'Invalid workflow reference');
 const row=await db.collection(eventCollection(input.type)).findOne({eventId:input.eventId,type:input.type,mode:'test',status:{$in:['processing','delivered']}});
 if(!row)throw fail(404,'Committed relay event unavailable');
 const canonical=envelope(row),fingerprint=digest(canonical),col=db.collection('test_workflow_deliveries');
 const prior=await col.findOne({eventId:row.eventId});
 if(prior){if(prior.fingerprint!==fingerprint)throw fail(409,'Conflicting delivery');return ack(prior,true)}
 const outputs=[],add=(recipientId,kind,details={})=>outputs.push({recipientId,kind,...details});
 if(eventCollection(row.type)==='test_outbox_events'){
  const order=await db.collection('test_payment_orders').findOne({_id:new O(canonical.orderId),reservationId:row.entityId,mode:'test',provider:'offline-test'});
  const reservation=order&&await db.collection('reservations').findOne({_id:row.entityId,guestId:order.guestId});
  const suffix=':'+row.type.slice(5);
  const sourceId=row.eventId.endsWith(suffix)?row.eventId.slice(0,-suffix.length):null;
  const committed=sourceId&&await db.collection('test_payment_events').findOne({eventId:sourceId,orderId:order?._id,reservationId:row.entityId,paymentStatus:canonical.paymentStatus,reservationStatus:canonical.reservationStatus,resolution:canonical.resolution});
  if(!order||!reservation||!committed||order.amountPaise!==reservation.quotedPaise||order.currency!=='INR')throw fail(409,'Test payment source mismatch');
  if(row.type==='test.booking.confirmed'){
   if(canonical.paymentStatus!=='captured'||canonical.reservationStatus!=='confirmed'||canonical.resolution!=='confirmed')throw fail(409,'Invalid confirmation event');
   add(order.guestId,'booking_confirmation',{reservationId:row.entityId});
   add(order.guestId,'test_receipt',{reservationId:row.entityId,amountPaise:order.amountPaise,currency:'INR'});
   const property=await db.collection('properties').findOne({_id:reservation.propertyId},{projection:{ownerId:1}});
   if(property?.ownerId)add(property.ownerId,'owner_booking_notice',{reservationId:row.entityId});
  }else if(row.type==='test.payment.refunded'&&canonical.paymentStatus==='refunded')add(order.guestId,'refund_update',{reservationId:row.entityId});
  else if(row.type==='test.payment.reconciliation_required'&&canonical.resolution==='review_required')add(null,'reconciliation_alert',{reservationId:row.entityId});
  else throw fail(409,'Invalid payment event');
 }else if(row.type.startsWith('test.owner.')){
  const p=row.payload,decision=row.type.slice('test.owner.'.length);
  const audit=await db.collection('owner_application_events').findOne({applicationId:row.entityId,ownerId:p.ownerId,revision:p.revision,action:decision});
  if(!audit||p.decision!==decision||row.eventId!==String(row.entityId)+':'+p.revision+':owner.'+decision)throw fail(409,'Owner source mismatch');
  add(audit.ownerId,decision==='approved'?'owner_approval':'owner_rejection');
 }else{
  const ticket=await db.collection('test_support_requests').findOne({_id:row.entityId,mode:'test'});
  if(!ticket||!SUPPORT_CATEGORIES.includes(ticket.category)||row.eventId!=='support:'+String(ticket._id))throw fail(409,'Support source mismatch');
  add(ticket.userId,'support_acknowledged',{ticketId:ticket._id,category:ticket.category});add(null,'support_triage',{ticketId:ticket._id,category:ticket.category});
 }
 const record={eventId:row.eventId,type:row.type,route:ROUTES[row.type],mode:'test',fingerprint,createdAt:new Date(),outputs};
 try{await col.insertOne(record,{writeConcern:{w:'majority'}});return ack(record,false)}catch(e){if(e.code!==11000)throw e;const winner=await col.findOne({eventId:row.eventId},{readConcern:{level:'majority'}});if(!winner||winner.fingerprint!==fingerprint)throw fail(409,'Conflicting delivery');return ack(winner,true)}
}
export async function createSupport(client,db,userId,input){
 guard(db);if(!input||Array.isArray(input)||Object.keys(input).some(k=>!['requestId','category'].includes(k))||typeof input.requestId!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(input.requestId)||!SUPPORT_CATEGORIES.includes(input.category))throw fail(400,'Choose a test support category and request ID');
 const requestId=input.requestId.toLowerCase(),filter={userId,requestId},col=db.collection('test_support_requests');
 const result=t=>{if(t.category!==input.category)throw fail(409,'Request ID reused');return {id:String(t._id),category:t.category,mode:'test'}};
 const session=client.startSession();
 try{return await session.withTransaction(async()=>{const opts={session},prior=await col.findOne(filter,opts);if(prior)return result(prior);const t={_id:new O(),...filter,category:input.category,mode:'test',createdAt:new Date()};await col.insertOne(t,opts);await db.collection('test_workflow_events').insertOne({eventId:'support:'+String(t._id),type:'test.support.requested',entityId:t._id,mode:'test',status:'pending',createdAt:t.createdAt,payload:{schemaVersion:1,mode:'test',entityId:String(t._id)}},opts);return result(t)},{readConcern:{level:'snapshot'},writeConcern:{w:'majority'}})}catch(e){if(e.code!==11000)throw e;const prior=await col.findOne(filter);if(!prior)throw e;return result(prior)}finally{await session.endSession()}
}
export async function workflowInbox(db,user,platform=false){
 guard(db);if(platform&&user.role!=='superadmin')throw fail(403,'Superadmin access required');
 const recipientId=platform?null:user._id;
 const rows=await db.collection('test_workflow_deliveries').find({mode:'test',outputs:{$elemMatch:{recipientId}}},{projection:{eventId:1,createdAt:1,outputs:1}}).sort({createdAt:-1}).limit(50).toArray();
 return rows.flatMap(r=>r.outputs.filter(o=>platform?o.recipientId===null:o.recipientId&&String(o.recipientId)===String(user._id)).map(({recipientId,...o})=>({...o,eventId:r.eventId,createdAt:r.createdAt,mode:'test'})));
}
