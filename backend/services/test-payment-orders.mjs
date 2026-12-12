import mongoose from 'mongoose';
import {makeOfflineTestOrder} from '../providers/payments/offline-test.mjs';
const {ObjectId}=mongoose.mongo;
const fail=(status,message)=>Object.assign(new Error(message),{status});
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const objectId=/^[0-9a-f]{24}$/i;
export const LOCAL_TEST_URI='mongodb://127.0.0.1:27017/?replicaSet=rs0';
export function assertTestOrderMode(){
 if(process.env.NODE_ENV!=='test'||process.env.MONGODB_URI!==LOCAL_TEST_URI)throw new Error('Test payments require NODE_ENV=test and the isolated local replica set');
}
function parseId(value){if(typeof value!=='string'||!objectId.test(value))throw fail(400,'Invalid identifier');return new ObjectId(value);}
function requireTestDb(db){assertTestOrderMode();if(db.databaseName!=='funfarm_v2')throw Error('Unexpected database');}
function toPublic(o,state=null){return {id:String(o._id),reservationId:String(o.reservationId),provider:o.provider,providerOrderId:o.providerOrderId,mode:o.mode,amountPaise:o.amountPaise,currency:o.currency,status:state?.status??o.status,resolution:state?.resolution??o.resolution,holdExpiresAt:o.holdExpiresAt,createdAt:o.createdAt};}
export async function createTestPaymentOrder(client,db,guestId,input){
 requireTestDb(db);
 if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).some(k=>!['reservationId','requestId'].includes(k)))throw fail(400,'Only reservationId and requestId are accepted');
 if(typeof input.requestId!=='string'||!uuid.test(input.requestId))throw fail(400,'Invalid idempotency request ID');
 const requestId=input.requestId.toLowerCase(),guest=parseId(String(guestId)),reservationId=parseId(input.reservationId);
 const session=client.startSession();
 try{
  return await session.withTransaction(async()=>{
   const opts={session},reservations=db.collection('reservations'),orders=db.collection('test_payment_orders'),requests=db.collection('test_payment_requests');
   // The hold service creates the guest lock. All future payment/reservation
   // writers must preserve guest -> property lock ordering.
   const locked=await db.collection('guest_locks').updateOne({_id:guest},{$inc:{version:1}},opts);
   if(!locked.matchedCount)throw fail(404,'Reservation not found');
   const reservation=await reservations.findOne({_id:reservationId,guestId:guest},opts);
   if(!reservation)throw fail(404,'Reservation not found');
   const prior=await requests.findOne({guestId:guest,requestId},opts);
   if(prior&&!prior.reservationId.equals(reservationId))throw fail(409,'Request ID already used for another reservation');
   const property=await db.collection('properties').updateOne({_id:reservation.propertyId,status:'published'},{$inc:{reservationVersion:1}},opts);
   if(!property.matchedCount)throw fail(409,'Property unavailable');
   const now=Date.now();
   if(reservation.status!=='held'||+reservation.holdExpiresAt<=now||+reservation.startsAt<=now)throw fail(409,'Reservation hold is not active');
   if(!Number.isSafeInteger(reservation.quotedPaise)||reservation.quotedPaise<=0||reservation.currency!=='INR')throw Error('Invalid stored quote');
   let order=await orders.findOne({reservationId},opts);
   const created=!order;
   if(order){
    if(!order.guestId.equals(guest)||order.amountPaise!==reservation.quotedPaise||order.currency!==reservation.currency||+order.holdExpiresAt!==+reservation.holdExpiresAt||+order.startsAt!==+reservation.startsAt)throw fail(409,'Stored order conflicts with reservation; reconciliation required');
    if(prior&&!prior.orderId.equals(order._id))throw Error('Inconsistent order request');
   }else{
    if(prior)throw Error('Order request has no matching order');
    const candidate=makeOfflineTestOrder({reservation:{id:String(reservation._id),status:reservation.status,quotedPaise:reservation.quotedPaise,currency:reservation.currency,holdExpiresAt:+reservation.holdExpiresAt,startsAt:+reservation.startsAt},now});
    order={...candidate,_id:new ObjectId(),reservationId,guestId:guest,holdExpiresAt:reservation.holdExpiresAt,startsAt:reservation.startsAt,createdAt:new Date(now)};
    await orders.insertOne(order,opts);
   }
   if(!prior)await requests.insertOne({guestId:guest,requestId,reservationId,orderId:order._id,createdAt:new Date(now)},opts);
   const state=await db.collection('test_payment_states').findOne({orderId:order._id},opts);
   return {created,order:toPublic(order,state)};
  },{readConcern:{level:'snapshot'},writeConcern:{w:'majority'}});
 }finally{await session.endSession();}
}
export async function readTestPaymentOrder(db,guestId,orderId){
 requireTestDb(db);
 const order=await db.collection('test_payment_orders').findOne({_id:parseId(orderId),guestId:parseId(String(guestId)),mode:'test'});
 if(!order)throw fail(404,'Order not found');
 const state=await db.collection('test_payment_states').findOne({orderId:order._id});
 return toPublic(order,state);
}
