// Pure payment domain reducer. Never expose this as a client-controlled endpoint.
// The caller must authenticate provider events and load current records under
// the reservation/property locking protocol before atomically persisting results.
const requireThat=(ok,message)=>{if(!ok)throw new Error(message)};
const validMoney=n=>Number.isSafeInteger(n)&&n>0;
const validId=v=>typeof v==='string'&&v.length>0&&v.length<=200;
const statuses=new Set(['created','authorized','failed','captured','refunded']);
const types=new Set(['authorized','failed','captured','refunded']);
const reservationStatuses=new Set(['held','confirmed','expired','cancelled']);
function validateReservation(r){
 requireThat(r&&validId(r.id)&&reservationStatuses.has(r.status),'Invalid reservation');
 requireThat(validMoney(r.quotedPaise)&&r.currency==='INR','Invalid reservation amount or currency');
 requireThat(Number.isSafeInteger(r.holdExpiresAt)&&Number.isSafeInteger(r.startsAt),'Invalid reservation times');
}
function validateNow(now){requireThat(Number.isSafeInteger(now)&&now>=0,'Invalid processing time');}
const active=(r,now)=>r.status==='held'&&now<r.holdExpiresAt&&now<r.startsAt;
export function createPayment({reservation,provider,orderId,now}){
 validateReservation(reservation);validateNow(now);
 requireThat(active(reservation,now),'Reservation hold is not active');
 requireThat(validId(provider)&&validId(orderId),'Invalid provider order');
 return {reservationId:reservation.id,provider,providerOrderId:orderId,providerPaymentId:null,
  amountPaise:reservation.quotedPaise,currency:'INR',status:'created',resolution:'none'};
}
function validateEvent(payment,reservation,event,now){
 validateReservation(reservation);validateNow(now);
 requireThat(payment&&statuses.has(payment.status)&&payment.reservationId===reservation.id,'Payment/reservation mismatch');
 requireThat(payment.amountPaise===reservation.quotedPaise&&payment.currency===reservation.currency,'Stored quote mismatch');
 requireThat(event&&validId(event.id)&&types.has(event.type)&&validId(event.paymentId),'Invalid provider event');
 requireThat(event.provider===payment.provider&&event.orderId===payment.providerOrderId,'Provider order mismatch');
 requireThat(validMoney(event.amountPaise)&&event.amountPaise===payment.amountPaise&&event.currency==='INR','Payment amount or currency mismatch');
 // One payment attempt per domain record. A provider order with another attempt
 // must be reconciled by the future adapter, not silently reassigned.
 requireThat(!payment.providerPaymentId||payment.providerPaymentId===event.paymentId,'Different payment attempt; reconciliation required');
}
export function fingerprintEvent(event){
 return JSON.stringify([event.provider,event.orderId,event.paymentId,event.type,event.amountPaise,event.currency]);
}
export function reducePayment({payment,reservation,event,now,priorEvent=null,inventoryLocked=false}){
 validateEvent(payment,reservation,event,now);
 const fingerprint=fingerprintEvent(event);
 if(priorEvent){
  requireThat(priorEvent.id===event.id&&priorEvent.fingerprint===fingerprint,'Conflicting event ID');
  return {payment,reservation,effects:[],eventRecord:null,duplicate:true};
 }
 const record={id:event.id,fingerprint};
 const p={...payment,providerPaymentId:event.paymentId},r={...reservation},effects=[];
 const result=()=>({payment:p,reservation:r,effects,eventRecord:record,duplicate:false});
 if(event.type==='authorized'){
  if(p.status==='created')p.status='authorized';
  return result();
 }
 if(event.type==='failed'){
  if(p.status==='created'||p.status==='authorized')p.status='failed';
  return result();
 }
 if(event.type==='captured'){
  if(p.status==='captured'||p.status==='refunded')return result();
  // A late capture must be recorded, but cannot restore an expired slot.
  p.status='captured';
  if(active(r,now)&&inventoryLocked===true){
   r.status='confirmed';p.resolution='confirmed';
   effects.push({type:'booking.confirmed',reservationId:r.id});
  }else{
   if(r.status==='held'&&!active(r,now))r.status='expired';
   p.resolution='review_required';
   effects.push({type:'payment.reconciliation_required',reservationId:r.id});
  }
  return result();
 }
 // Only full refunds are modeled. A refund event alone does not release a
 // confirmed reservation or initiate any money movement.
 requireThat(p.status==='captured'||p.status==='refunded','Refund requires a captured payment');
 if(p.status==='captured'){
  p.status='refunded';p.resolution='refunded_review';
  effects.push({type:'payment.refunded',reservationId:r.id});
 }
 return result();
}
