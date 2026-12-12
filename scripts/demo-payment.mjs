// Standalone synthetic demo: never use live reservations or payment credentials.
import {createOfflineTestProvider} from '../backend/providers/payments/offline-test.mjs';
import {reducePayment} from '../backend/services/payment-state.mjs';
if(process.env.NODE_ENV==='production')throw new Error('Payment demo unavailable in production');
process.env.NODE_ENV='test';
const now=Date.now(),reservation={id:'synthetic-demo-reservation',status:'held',quotedPaise:500000,currency:'INR',holdExpiresAt:now+600000,startsAt:now+3600000};
const adapter=createOfflineTestProvider();
const payment=adapter.createOrder({reservation,requestId:'demo-request',now});
const authorized=reducePayment({payment,reservation,event:adapter.simulate(payment.providerOrderId,'authorized'),now,inventoryLocked:true});
const captured=reducePayment({payment:authorized.payment,reservation:authorized.reservation,event:adapter.simulate(payment.providerOrderId,'captured'),now,inventoryLocked:true});
console.log(JSON.stringify({mode:'TEST ONLY — no real charge or booking',amountPaise:payment.amountPaise,currency:payment.currency,orderId:payment.providerOrderId,states:[payment.status,authorized.payment.status,captured.payment.status],syntheticReservationStatus:captured.reservation.status},null,2));
