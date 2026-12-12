import test from 'node:test';
import assert from 'node:assert/strict';
import {createPayment,reducePayment} from '../../backend/services/payment-state.mjs';
import {simulatedEvent} from '../helpers/payment-simulator.mjs';
const now=1800000000000;
function fixture(){
 const reservation={id:'r1',status:'held',quotedPaise:600001,currency:'INR',holdExpiresAt:now+600000,startsAt:now+3600000};
 const payment=createPayment({reservation,provider:'offline-test',orderId:'sim_order_1',now});
 return {payment,reservation};
}
const run=(f,type,opts={})=>reducePayment({...f,event:simulatedEvent(f.payment,type,'evt_'+type),now,inventoryLocked:true,...opts});
test('server quote uses exact integer INR paise',()=>{const f=fixture();assert.equal(f.payment.amountPaise,600001);assert.equal(f.payment.status,'created');assert.equal(f.payment.currency,'INR');});
for(const amount of [0,-1,1.5,NaN,Infinity,Number.MAX_SAFE_INTEGER+1]){
 test('reject invalid amount '+amount,()=>{const {reservation}=fixture();assert.throws(()=>createPayment({reservation:{...reservation,quotedPaise:amount},provider:'test',orderId:'order',now}),/amount/);});
}
test('cannot create order for expired or confirmed hold',()=>{const {reservation}=fixture();for(const r of [{...reservation,holdExpiresAt:now},{...reservation,status:'confirmed'}])assert.throws(()=>createPayment({reservation:r,provider:'test',orderId:'order',now}),/active/);});
test('authorization does not confirm booking',()=>{const a=run(fixture(),'authorized');assert.equal(a.payment.status,'authorized');assert.equal(a.reservation.status,'held');assert.deepEqual(a.effects,[]);});
test('capture confirms active locked hold once',()=>{const a=run(fixture(),'authorized'),b=run(a,'captured');assert.equal(b.payment.status,'captured');assert.equal(b.reservation.status,'confirmed');assert.deepEqual(b.effects,[{type:'booking.confirmed',reservationId:'r1'}]);});
test('capture can arrive before authorization; stale authorization does not regress',()=>{const a=run(fixture(),'captured'),b=run(a,'authorized');assert.equal(b.payment.status,'captured');assert.equal(b.reservation.status,'confirmed');assert.deepEqual(b.effects,[]);});
test('failure leaves hold unpaid; later authoritative capture on same attempt is recorded',()=>{const a=run(fixture(),'failed');assert.equal(a.payment.status,'failed');assert.equal(a.reservation.status,'held');assert.equal(run(a,'captured').reservation.status,'confirmed');});
test('failure after capture cannot downgrade status',()=>{const a=run(fixture(),'captured'),b=run(a,'failed');assert.equal(b.payment.status,'captured');assert.deepEqual(b.effects,[]);});
test('duplicate event ID has no additional effects',()=>{const f=fixture(),a=run(f,'captured');const b=run(a,'captured',{priorEvent:a.eventRecord});assert.equal(b.duplicate,true);assert.deepEqual(b.effects,[]);assert.equal(b.eventRecord,null);});
test('distinct duplicate capture does not produce a second confirmation',()=>{const a=run(fixture(),'captured'),b=run(a,'captured',{event:simulatedEvent(a.payment,'captured','evt_second')});assert.deepEqual(b.effects,[]);});
test('same event ID with changed payload is rejected',()=>{const a=run(fixture(),'authorized');assert.throws(()=>run(a,'captured',{event:simulatedEvent(a.payment,'captured','evt_authorized'),priorEvent:a.eventRecord}),/Conflicting/);});
for(const [key,value,pattern] of [['amountPaise',1,/amount/],['currency','USD',/currency/],['orderId','wrong',/order/],['provider','wrong',/order/]]){
 test('reject mismatched '+key,()=>{const f=fixture();assert.throws(()=>run(f,'captured',{event:simulatedEvent(f.payment,'captured','evt',{[key]:value})}),pattern);assert.equal(f.reservation.status,'held');});
}
test('mismatched attempt ID requires reconciliation',()=>{const a=run(fixture(),'authorized');assert.throws(()=>run(a,'captured',{event:simulatedEvent(a.payment,'captured','evt',{paymentId:'another'})}),/Different payment/);});
test('late capture at exact hold expiry is recorded for review without confirmation',()=>{const f=fixture(),a=run(f,'captured',{now:f.reservation.holdExpiresAt});assert.equal(a.payment.status,'captured');assert.equal(a.payment.resolution,'review_required');assert.equal(a.reservation.status,'expired');assert.equal(a.effects[0].type,'payment.reconciliation_required');});
test('cancelled or expired reservation cannot be resurrected',()=>{for(const status of ['expired','cancelled']){const f=fixture();f.reservation.status=status;const a=run(f,'captured');assert.equal(a.reservation.status,status);assert.equal(a.payment.resolution,'review_required');}});
test('missing inventory lock never confirms',()=>{const a=run(fixture(),'captured',{inventoryLocked:false});assert.equal(a.reservation.status,'held');assert.equal(a.payment.resolution,'review_required');});
test('refund cannot precede capture',()=>assert.throws(()=>run(fixture(),'refunded'),/requires a captured/));
test('full refund is recorded without cancelling reservation or sending money',()=>{const a=run(fixture(),'captured'),b=run(a,'refunded');assert.equal(b.payment.status,'refunded');assert.equal(b.reservation.status,'confirmed');assert.equal(b.effects[0].type,'payment.refunded');assert.deepEqual(run(b,'refunded').effects,[]);});
test('partial refund is outside current contract',()=>{const a=run(fixture(),'captured');assert.throws(()=>run(a,'refunded',{event:simulatedEvent(a.payment,'refunded','evt',{amountPaise:1})}),/amount/);});
test('pure reducer never mutates input state',()=>{const f=fixture(),before=structuredClone(f);Object.freeze(f.payment);Object.freeze(f.reservation);run(f,'captured');assert.deepEqual(f,before);});
