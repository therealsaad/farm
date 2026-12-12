import {fingerprintEvent,reducePayment} from './payment-state.mjs';
import {assertTestOrderMode} from './test-payment-orders.mjs';

const fail=(status,message)=>Object.assign(new Error(message),{status});
const result=(entry,duplicate)=>({duplicate,paymentStatus:entry.paymentStatus,reservationStatus:entry.reservationStatus,resolution:entry.resolution});
function replay(entry,fingerprint){
 if(entry.fingerprint!==fingerprint)throw fail(409,'Conflicting event ID');
 return result(entry,true);
}
// Internal only. The caller must authenticate the raw webhook first.
// All records are synthetic and this service is forbidden outside local test mode.
export async function settleVerifiedTestEvent(client,db,event,{checkoutSimulation=false}={}){
 assertTestOrderMode();
 if(db.databaseName!=='funfarm_v2'||event?.provider!=='offline-test')throw Error('Invalid test settlement configuration');
 const ledger=db.collection('test_payment_events'),fingerprint=fingerprintEvent(event);
 const session=client.startSession();
 try{
  return await session.withTransaction(async()=>{
   const opts={session};
   const prior=await ledger.findOne({eventId:event.id},opts);
   if(prior)return replay(prior,fingerprint);
   const orders=db.collection('test_payment_orders'),states=db.collection('test_payment_states'),reservations=db.collection('reservations');
   const order=await orders.findOne({providerOrderId:event.orderId,provider:'offline-test',mode:'test'},opts);
   if(!order)throw fail(404,'Test order not found');
   if(order.amountPaise!==event.amountPaise||order.currency!==event.currency)throw fail(409,'Payment quote mismatch');
   // Same lock order as hold/order creation. Snapshot conflicts retry the transaction.
   const guest=await db.collection('guest_locks').updateOne({_id:order.guestId},{$inc:{version:1}},opts);
   if(!guest.matchedCount)throw fail(409,'Reservation lock missing');
   const reservation=await reservations.findOne({_id:order.reservationId,guestId:order.guestId},opts);
   if(!reservation)throw fail(409,'Reservation missing');
   if(reservation.quotedPaise!==order.amountPaise||reservation.currency!==order.currency||+reservation.startsAt!==+order.startsAt)throw fail(409,'Stored reservation quote mismatch');
   const propertyLock=await db.collection('properties').updateOne({_id:reservation.propertyId},{$inc:{reservationVersion:1}},opts);
   const property=propertyLock.matchedCount?await db.collection('properties').findOne({_id:reservation.propertyId},opts):null;
   const now=Date.now(),expiry=Math.min(+order.holdExpiresAt,+reservation.holdExpiresAt);
   if(!Number.isSafeInteger(expiry))throw Error('Invalid reservation expiry');
   const overlap=property?await reservations.findOne({_id:{$ne:reservation._id},propertyId:reservation.propertyId,startsAt:{$lt:reservation.endsAt},endsAt:{$gt:reservation.startsAt},$or:[{status:'confirmed'},{status:'held',holdExpiresAt:{$gt:new Date(now)}}]},opts):null;
   const inventoryLocked=!!property&&property.status==='published'&&reservation.guests<=property.maxGuests&&!overlap;
   const state=await states.findOne({orderId:order._id},opts);
   if(checkoutSimulation&&(reservation.status!=='held'||now>=expiry||now>=+reservation.startsAt||!inventoryLocked||!['created','authorized'].includes(state?.status??'created')))throw fail(409,'Test checkout is no longer active');
   const payment={...order,reservationId:String(order.reservationId),providerPaymentId:state?.providerPaymentId??null,status:state?.status??'created',resolution:state?.resolution??'none'};
   const domainReservation={id:String(reservation._id),status:reservation.status,quotedPaise:reservation.quotedPaise,currency:reservation.currency,holdExpiresAt:expiry,startsAt:+reservation.startsAt};
   let reduced;
   try{reduced=reducePayment({payment,reservation:domainReservation,event,now,inventoryLocked});}
   catch(error){throw fail(409,error.message);}
   const {payment:p,reservation:r,effects}=reduced,createdAt=new Date(now);
   // Immutable order quote stays in test_payment_orders. Lifecycle is separate
   // so an existing order validator never needs a destructive migration.
   await states.updateOne({orderId:order._id},{$set:{providerPaymentId:p.providerPaymentId,status:p.status,resolution:p.resolution,updatedAt:createdAt}},{...opts,upsert:true});
   if(r.status!==reservation.status){
    const changed=await reservations.updateOne({_id:reservation._id,status:reservation.status},{$set:{status:r.status,...(r.status==='confirmed'?{confirmationMode:'test',confirmedAt:createdAt}:{})}},opts);
    if(changed.matchedCount!==1)throw Error('Reservation state changed');
   }
   const entry={eventId:event.id,fingerprint,orderId:order._id,reservationId:reservation._id,paymentStatus:p.status,reservationStatus:r.status,resolution:p.resolution,createdAt};
   await ledger.insertOne(entry,opts);
   for(const effect of effects){
    // Separate test outbox; never enqueue into the production notification queue.
    await db.collection('test_outbox_events').insertOne({eventId:event.id+':'+effect.type,type:'test.'+effect.type,entityId:reservation._id,status:'pending',mode:'test',createdAt,payload:{schemaVersion:1,mode:'test',reservationId:String(reservation._id),orderId:String(order._id),paymentStatus:p.status,reservationStatus:r.status,resolution:p.resolution}},opts);
   }
   return result(entry,false);
  },{readConcern:{level:'snapshot'},writeConcern:{w:'majority'}});
 }catch(error){
  // A competing transaction can win a globally unique event/payment ID.
  // Only the committed, identical event is acknowledged as duplicate.
  if(error.code===11000){
   const committed=await ledger.findOne({eventId:event.id});
   if(committed)return replay(committed,fingerprint);
   throw fail(409,'Conflicting payment attempt or outbox event');
  }
  throw error;
 }finally{await session.endSession();}
}
