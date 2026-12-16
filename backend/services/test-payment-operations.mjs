import mongoose from 'mongoose';
import {randomUUID} from 'node:crypto';
import {assertTestOrderMode} from './test-payment-orders.mjs';
import {cancellationPolicy,TEST_POLICY_VERSION} from './test-cancellation-policy.mjs';
import {reducePayment,fingerprintEvent} from './payment-state.mjs';
const {ObjectId}=mongoose.mongo;
const fail=(status,message)=>Object.assign(new Error(message),{status});
const id=v=>{if(!/^[a-f0-9]{24}$/i.test(String(v)))throw fail(400,'Invalid identifier');return new ObjectId(String(v));};
const guard=db=>{assertTestOrderMode();if(db.databaseName!=='funfarm_v2')throw Error('Unexpected database');};
const tx=async(client,fn)=>{const session=client.startSession();try{return await session.withTransaction(()=>fn({session}),{readConcern:{level:'snapshot'},writeConcern:{w:'majority'}});}finally{await session.endSession();}};
async function lockedReservation(db,rid,guest,opts){
 const locked=await db.collection('guest_locks').updateOne({_id:guest},{$inc:{version:1}},opts);
 if(!locked.matchedCount)throw fail(404,'Reservation not found');
 const r=await db.collection('reservations').findOne({_id:rid,guestId:guest},opts);
 if(!r)throw fail(404,'Reservation not found');
 // A missing property cannot prevent recording a refund or releasing an existing hold.
 await db.collection('properties').updateOne({_id:r.propertyId},{$inc:{reservationVersion:1}},opts);
 return r;
}
async function loadPayment(db,r,opts){
 const order=await db.collection('test_payment_orders').findOne({reservationId:r._id,guestId:r.guestId,provider:'offline-test',mode:'test'},opts);
 const state=order?await db.collection('test_payment_states').findOne({orderId:order._id},opts):null;
 if(order&&(order.amountPaise!==r.quotedPaise||order.currency!==r.currency||+order.startsAt!==+r.startsAt))throw fail(409,'Stored quote mismatch');
 return {order,state};
}
async function audit(db,actor,r,action,now,opts,details={}){
 await db.collection('test_payment_audit').insertOne({actionId:action+':'+String(r._id),actorId:actor,reservationId:r._id,action,mode:'test',createdAt:now,...details},opts);
}
async function admin(db,actor,opts={}){
 const user=await db.collection('users').findOne({_id:actor,role:'superadmin',disabled:{$ne:true}},opts);
 if(!user)throw fail(403,'Superadmin access required');
}
export async function cancelTestReservation(client,db,guestId,reservationId){
 guard(db);const guest=id(guestId),rid=id(reservationId);
 return tx(client,async opts=>{
  const r=await lockedReservation(db,rid,guest,opts);
  const cases=db.collection('test_payment_cases'),prior=await cases.findOne({reservationId:rid},opts);
  if(prior)return {status:prior.status,duplicate:true};
  const {state,order}=await loadPayment(db,r,opts),now=new Date();
  const action=cancellationPolicy({reservationStatus:r.status,paymentStatus:state?.status??order?.status??'none',resolution:state?.resolution,confirmationMode:r.confirmationMode,startsAt:+r.startsAt,now:+now});
  if(action==='unavailable')throw fail(409,'Cancellation unavailable under sandbox policy; contact test administrator');
  const status=action==='cancel_unpaid'?'cancelled_unpaid':'refund_requested';
  if(action==='cancel_unpaid')await db.collection('reservations').updateOne({_id:rid},{$set:{status:'cancelled',cancelledAt:now}},opts);
  await cases.insertOne({reservationId:rid,guestId:guest,status,policyVersion:TEST_POLICY_VERSION,createdAt:now,updatedAt:now},opts);
  await audit(db,guest,r,action,now,opts);
  return {status,duplicate:false};
 });
}
export async function resolveTestRefund(client,db,actorId,orderId){
 guard(db);const actor=id(actorId),oid=id(orderId);
 return tx(client,async opts=>{
  await admin(db,actor,opts);
  const order=await db.collection('test_payment_orders').findOne({_id:oid,mode:'test',provider:'offline-test'},opts);
  if(!order)throw fail(404,'Test order not found');
  const r=await lockedReservation(db,order.reservationId,order.guestId,opts);
  const cases=db.collection('test_payment_cases'),c=await cases.findOne({reservationId:r._id},opts);
  const {state}=await loadPayment(db,r,opts);
  if(c?.status==='resolved')return {status:'resolved',duplicate:true};
  if(!state||!['captured','refunded'].includes(state.status))throw fail(409,'No captured test payment to reconcile');
  const requested=c?.status==='refund_requested';
  const reconciliation=state.resolution==='review_required'||state.resolution==='refunded_review';
  if(!requested&&!reconciliation)throw fail(409,'No eligible cancellation or reconciliation case');
  const now=new Date(),release=requested||r.status==='held';
  if(requested&&r.confirmationMode!=='test')throw fail(409,'Not a test confirmation');
  let paymentStatus=state.status;
  if(state.status==='captured'){
   const event={id:'test_event_'+randomUUID(),provider:'offline-test',orderId:order.providerOrderId,paymentId:state.providerPaymentId,type:'refunded',amountPaise:order.amountPaise,currency:order.currency};
   const payment={...order,reservationId:String(r._id),...state},reservation={id:String(r._id),status:r.status,quotedPaise:r.quotedPaise,currency:r.currency,startsAt:+r.startsAt,holdExpiresAt:+r.holdExpiresAt};
   const reduced=reducePayment({payment,reservation,event,now:+now});
   paymentStatus=reduced.payment.status;
   await db.collection('test_payment_states').updateOne({orderId:oid},{$set:{status:paymentStatus,resolution:reduced.payment.resolution,updatedAt:now}},opts);
   await db.collection('test_payment_events').insertOne({eventId:event.id,fingerprint:fingerprintEvent(event),orderId:oid,reservationId:r._id,paymentStatus,reservationStatus:release?'cancelled':r.status,resolution:reduced.payment.resolution,createdAt:now},opts);
   await db.collection('test_outbox_events').insertOne({eventId:event.id+':payment.refunded',type:'test.payment.refunded',entityId:r._id,status:'pending',mode:'test',createdAt:now,payload:{schemaVersion:1,mode:'test',reservationId:String(r._id),orderId:String(oid),paymentStatus,reservationStatus:release?'cancelled':r.status,resolution:reduced.payment.resolution}},opts);
  }
  // For external refunds without a cancellation request, never release a confirmed booking.
  if(release)await db.collection('reservations').updateOne({_id:r._id},{$set:{status:'cancelled',cancelledAt:now}},opts);
  await cases.updateOne({reservationId:r._id},{$set:{status:'resolved',updatedAt:now,resolvedBy:actor},$setOnInsert:{guestId:r.guestId,policyVersion:TEST_POLICY_VERSION,createdAt:now}},{...opts,upsert:true});
  await audit(db,actor,r,'resolve_test_refund',now,opts,{orderId:oid,amountPaise:order.amountPaise,paymentStatus,reservationReleased:release});
  return {status:'resolved',duplicate:false};
 });
}
export async function listTestPayments(db,actorId){
 guard(db);await admin(db,id(actorId));
 const rows=await db.collection('test_payment_orders').aggregate([
  {$match:{mode:'test',provider:'offline-test'}},{$sort:{createdAt:-1,_id:-1}},{$limit:100},
  {$lookup:{from:'test_payment_states',localField:'_id',foreignField:'orderId',as:'states'}},
  {$lookup:{from:'test_payment_cases',localField:'reservationId',foreignField:'reservationId',as:'cases'}},
  {$lookup:{from:'reservations',localField:'reservationId',foreignField:'_id',as:'reservations'}},
  {$project:{_id:1,reservationId:1,amountPaise:1,currency:1,createdAt:1,status:{$ifNull:[{$arrayElemAt:['$states.status',0]},'created']},resolution:{$ifNull:[{$arrayElemAt:['$states.resolution',0]},'none']},caseStatus:{$ifNull:[{$arrayElemAt:['$cases.status',0]},null]},reservationStatus:{$ifNull:[{$arrayElemAt:['$reservations.status',0]},'missing']}}}
 ]).toArray();
 return rows.map(r=>({...r,canResolve:r.caseStatus!=='resolved'&&['captured','refunded'].includes(r.status)&&(r.caseStatus==='refund_requested'||['review_required','refunded_review'].includes(r.resolution))}));
}
