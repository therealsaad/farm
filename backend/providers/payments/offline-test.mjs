import {randomUUID} from 'node:crypto';
import {createPayment} from '../../services/payment-state.mjs';

// In-memory, explicitly test-only adapter. No credentials, network or live charges.
// Do not import into production routes. A later service must persist orders and events.
const assert=(condition,message)=>{if(!condition)throw new Error(message)};
const copy=value=>structuredClone(value);
const checkMode=()=>assert(process.env.NODE_ENV==='test','Offline payment adapter requires NODE_ENV=test');
const provider='offline-test';
const nextStates={created:['authorized','captured','failed'],authorized:['captured','failed'],failed:[],captured:['refunded'],refunded:[]};
const validKey=value=>typeof value==='string'&&value.trim()===value&&value.length>0&&value.length<=200;

// Stateless order factory for the isolated MongoDB test-order service.
export function makeOfflineTestOrder({reservation,now}){
 checkMode();
 return {...createPayment({reservation,provider,orderId:'test_order_'+randomUUID(),now}),
  mode:'test',holdExpiresAt:reservation.holdExpiresAt,createdAt:now};
}

export function createOfflineTestProvider(){
 checkMode();
 const orders=new Map(),requests=new Map(),reservationOrders=new Map(),events=new Map();
 function createOrder({reservation,requestId,now}){
  checkMode();
  assert(validKey(requestId),'Invalid idempotency key');
  // Domain validation owns pricing and hold expiry; no client amount is accepted.
  const candidate=makeOfflineTestOrder({reservation,now});
  const fingerprint=JSON.stringify([candidate.reservationId,candidate.amountPaise,candidate.currency,reservation.holdExpiresAt,reservation.startsAt]);
  const previous=requests.get(requestId);
  if(previous){
   assert(previous.fingerprint===fingerprint,'Idempotency key already used for another quote');
   return copy(orders.get(previous.orderId));
  }
  const existing=reservationOrders.get(candidate.reservationId);
  if(existing){
   assert(existing.fingerprint===fingerprint,'Reservation quote changed; reconciliation required');
   requests.set(requestId,existing);
   return copy(orders.get(existing.orderId));
  }
  const order={...candidate,mode:'test',holdExpiresAt:reservation.holdExpiresAt,createdAt:now};
  const reference={fingerprint,orderId:order.providerOrderId};
  orders.set(order.providerOrderId,order);requests.set(requestId,reference);reservationOrders.set(candidate.reservationId,reference);
  return copy(order);
 }
 function getOrder(orderId){
  checkMode();const order=orders.get(orderId);
  assert(order,'Unknown test order');return copy(order);
 }
 function simulate(orderId,type){
  checkMode();
  const order=orders.get(orderId);
  assert(order,'Unknown test order');
  assert(nextStates[order.status].includes(type),'Invalid test provider transition');
  const paymentId=order.providerPaymentId||'test_payment_'+randomUUID();
  const event={id:'test_event_'+randomUUID(),provider,orderId,paymentId,type,amountPaise:order.amountPaise,currency:order.currency};
  orders.set(orderId,{...order,status:type,providerPaymentId:paymentId});
  events.set(event.id,event);
  return copy(event);
 }
 function replay(eventId){
  checkMode();const event=events.get(eventId);
  assert(event,'Unknown test event');return copy(event);
 }
 return Object.freeze({provider,mode:'test',createOrder,getOrder,simulate,replay});
}
