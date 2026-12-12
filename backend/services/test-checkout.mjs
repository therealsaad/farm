import mongoose from 'mongoose';
import {createHash,createHmac} from 'node:crypto';
import {assertTestOrderMode} from './test-payment-orders.mjs';
import {verifyTestWebhook,validateTestWebhookSecret} from '../providers/payments/test-webhook.mjs';
import {settleVerifiedTestEvent} from './test-payment-settlement.mjs';
import {cancellationPolicy,TEST_POLICY_VERSION} from './test-cancellation-policy.mjs';
const {ObjectId}=mongoose.mongo;
const fail=(status,message)=>Object.assign(new Error(message),{status});
const id=value=>{if(typeof value!=='string'||!/^[a-f0-9]{24}$/i.test(value))throw fail(400,'Invalid identifier');return new ObjectId(value);};
const testDb=db=>{assertTestOrderMode();if(db.databaseName!=='funfarm_v2')throw Error('Unexpected database');};
function stableUuid(value){
 const h=createHash('sha256').update(value).digest('hex').slice(0,32);
 return [h.slice(0,8),h.slice(8,12),h.slice(12,16),h.slice(16,20),h.slice(20)].join('-');
}
export async function readTestCheckout(client,db,guestId,reservationId){
 testDb(db);
 const guest=id(String(guestId)),rid=id(reservationId),session=client.startSession();
 try{return await session.withTransaction(async()=>{
  const opts={session};
  const r=await db.collection('reservations').findOne({_id:rid,guestId:guest},opts);
  if(!r)throw fail(404,'Reservation not found');
  const order=await db.collection('test_payment_orders').findOne({reservationId:rid,guestId:guest,provider:'offline-test',mode:'test'},opts);
  const state=order?await db.collection('test_payment_states').findOne({orderId:order._id},opts):null;
  const property=await db.collection('properties').findOne({_id:r.propertyId},{...opts,projection:{name:1,city:1,status:1}});
  const now=Date.now(),expiresAt=Math.min(+r.holdExpiresAt,order?+order.holdExpiresAt:Infinity,+r.startsAt);
  const status=r.status==='held'&&expiresAt<=now?'expired':r.status;
  const orderStatus=state?.status??order?.status??null,resolution=state?.resolution??order?.resolution??null;
  const active=status==='held'&&property?.status==='published';
  const receipt=order&&orderStatus==='captured'&&resolution==='confirmed'&&status==='confirmed'&&r.confirmationMode==='test'&&r.confirmedAt?{
   label:'TEST PAYMENT RECEIPT — NOT PROOF OF PAYMENT',receiptId:'TEST-'+String(order._id),orderId:String(order._id),reservationId:String(r._id),amountPaise:order.amountPaise,currency:order.currency,confirmedAt:r.confirmedAt,mode:'test'
  }:null;
  const paymentCase=await db.collection('test_payment_cases').findOne({reservationId:rid,guestId:guest},opts);
  const cancellationAction=paymentCase?'unavailable':cancellationPolicy({reservationStatus:status,paymentStatus:orderStatus??'none',resolution,confirmationMode:r.confirmationMode,startsAt:+r.startsAt,now});
  return {cancellation:{action:cancellationAction,status:paymentCase?.status??null,policyVersion:TEST_POLICY_VERSION},mode:'test',serverTime:new Date(now),reservation:{id:String(r._id),status,propertyName:property?.name??'Property unavailable',city:property?.city??'',startsAt:r.startsAt,endsAt:r.endsAt,guests:r.guests,quotedPaise:r.quotedPaise,currency:r.currency,holdExpiresAt:new Date(expiresAt)},
   order:order?{id:String(order._id),status:orderStatus,resolution,amountPaise:order.amountPaise,currency:order.currency}:null,
   canCreate:active&&!order,canSimulate:active&&!!order&&['created','authorized'].includes(orderStatus),receipt};
 },{readConcern:{level:'snapshot'},writeConcern:{w:'majority'}});}finally{await session.endSession();}
}
export async function simulateTestCheckout(client,db,guestId,orderId,input,secret){
 testDb(db);const key=validateTestWebhookSecret(secret);
 if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).length!==1||!['success','failure'].includes(input.outcome))throw fail(400,'Choose a test outcome');
 const order=await db.collection('test_payment_orders').findOne({_id:id(orderId),guestId:id(String(guestId)),mode:'test',provider:'offline-test'});
 if(!order)throw fail(404,'Order not found');
 const state=await db.collection('test_payment_states').findOne({orderId:order._id});
 const type=input.outcome==='success'?'captured':'failed';
 const event={id:'test_event_'+stableUuid('checkout:'+order.providerOrderId+':'+type),provider:'offline-test',orderId:order.providerOrderId,
  paymentId:state?.providerPaymentId??'test_payment_'+stableUuid('checkout:'+order.providerOrderId),type,amountPaise:order.amountPaise,currency:order.currency};
 const rawBody=Buffer.from(JSON.stringify(event)),timestamp=String(Math.floor(Date.now()/1000));
 const signature='v1='+createHmac('sha256',key).update('funfarm-offline-test.v1.').update(timestamp).update('.').update(rawBody).digest('hex');
 const verified=verifyTestWebhook({rawBody,timestamp,signature,secret});
 await settleVerifiedTestEvent(client,db,verified,{checkoutSimulation:true});
 return readTestCheckout(client,db,guestId,String(order.reservationId));
}
