import test from 'node:test';
import assert from 'node:assert/strict';
import {createOfflineTestProvider} from '../../backend/providers/payments/offline-test.mjs';
import {reducePayment} from '../../backend/services/payment-state.mjs';
process.env.NODE_ENV='test';
const now=1800000000000;
const quote=(id='r1')=>({id,status:'held',quotedPaise:600001,currency:'INR',holdExpiresAt:now+600000,startsAt:now+3600000});
const create=(p,reservation=quote(),requestId='req1')=>p.createOrder({reservation,requestId,now});
test('test provider creates an order using the exact stored quote',()=>{
 const p=createOfflineTestProvider(),o=p.createOrder({reservation:quote(),requestId:'req1',now,amountPaise:1});
 assert.equal(o.amountPaise,600001);assert.equal(o.currency,'INR');assert.equal(o.mode,'test');assert.equal(o.provider,'offline-test');assert.match(o.providerOrderId,/^test_order_/);assert.equal(o.status,'created');
});
test('idempotency and different request keys do not create another order for one quote',()=>{
 const p=createOfflineTestProvider(),a=create(p);
 assert.deepEqual(create(p),a);assert.deepEqual(create(p,quote(),'req2'),a);
});
test('request key cannot be reused for another reservation or changed amount',()=>{
 const p=createOfflineTestProvider();create(p);
 assert.throws(()=>create(p,quote('r2')),/Idempotency/);
 assert.throws(()=>create(p,{...quote(),quotedPaise:1}),/Idempotency/);
 assert.throws(()=>create(p,{...quote(),quotedPaise:1},'req2'),/quote changed/);
});
test('expired or cancelled holds and invalid amounts are rejected',()=>{
 const p=createOfflineTestProvider();
 for(const r of [{...quote(),holdExpiresAt:now},{...quote(),status:'cancelled'},{...quote(),quotedPaise:1.5}])assert.throws(()=>create(p,r));
 assert.throws(()=>create(p,quote(),''),/idempotency/);
});
test('simulated authorization and capture use stable payment ID and distinct events',()=>{
 const p=createOfflineTestProvider(),o=create(p),a=p.simulate(o.providerOrderId,'authorized'),c=p.simulate(o.providerOrderId,'captured');
 assert.equal(a.paymentId,c.paymentId);assert.notEqual(a.id,c.id);assert.equal(c.amountPaise,o.amountPaise);assert.equal(p.getOrder(o.providerOrderId).status,'captured');assert.deepEqual(p.replay(c.id),c);
});
test('provider events feed the existing reducer and duplicate delivery has no effects',()=>{
 const p=createOfflineTestProvider(),reservation=quote(),payment=create(p),event=p.simulate(payment.providerOrderId,'captured');
 const a=reducePayment({payment,reservation,event,now,inventoryLocked:true});
 assert.equal(a.reservation.status,'confirmed');
 const b=reducePayment({payment:a.payment,reservation:a.reservation,event:p.replay(event.id),now,inventoryLocked:true,priorEvent:a.eventRecord});
 assert.equal(b.duplicate,true);assert.deepEqual(b.effects,[]);
});
test('provider failure leaves reservation unpaid',()=>{
 const p=createOfflineTestProvider(),payment=create(p),event=p.simulate(payment.providerOrderId,'failed');
 const r=reducePayment({payment,reservation:quote(),event,now,inventoryLocked:true});
 assert.equal(r.payment.status,'failed');assert.equal(r.reservation.status,'held');
 assert.throws(()=>p.simulate(payment.providerOrderId,'captured'),/transition/);
});
test('late simulated capture is routed to reconciliation by domain',()=>{
 const p=createOfflineTestProvider(),payment=create(p),event=p.simulate(payment.providerOrderId,'captured');
 const r=reducePayment({payment,reservation:quote(),event,now:quote().holdExpiresAt,inventoryLocked:true});
 assert.equal(r.reservation.status,'expired');assert.equal(r.payment.resolution,'review_required');
});
test('refund is an offline event only and requires capture',()=>{
 const p=createOfflineTestProvider(),o=create(p);
 assert.throws(()=>p.simulate(o.providerOrderId,'refunded'),/transition/);
 const capture=p.simulate(o.providerOrderId,'captured'),refund=p.simulate(o.providerOrderId,'refunded');
 assert.equal(refund.amountPaise,capture.amountPaise);assert.equal(refund.paymentId,capture.paymentId);
 assert.equal(p.getOrder(o.providerOrderId).status,'refunded');
 assert.throws(()=>p.simulate(o.providerOrderId,'refunded'),/transition/);
});
test('unknown orders and events fail closed; independent orders have unique IDs',()=>{
 const p=createOfflineTestProvider(),a=create(p),b=create(p,quote('r2'),'req2');
 assert.notEqual(a.providerOrderId,b.providerOrderId);
 assert.throws(()=>p.getOrder('missing'),/Unknown/);assert.throws(()=>p.simulate('missing','captured'),/Unknown/);assert.throws(()=>p.replay('missing'),/Unknown/);
});
test('returned orders and events cannot mutate internal state',()=>{
 const p=createOfflineTestProvider(),o=create(p);o.amountPaise=1;
 const event=p.simulate(o.providerOrderId,'captured');event.amountPaise=2;
 assert.equal(p.getOrder(o.providerOrderId).amountPaise,600001);assert.equal(p.replay(event.id).amountPaise,600001);
});
test('adapter is unavailable in development and production, including existing instance',()=>{
 const p=createOfflineTestProvider(),o=create(p);
 try{for(const mode of ['development','production','']){process.env.NODE_ENV=mode;assert.throws(()=>createOfflineTestProvider(),/NODE_ENV=test/);assert.throws(()=>p.getOrder(o.providerOrderId),/NODE_ENV=test/);assert.throws(()=>p.simulate(o.providerOrderId,'captured'),/NODE_ENV=test/);}}
 finally{process.env.NODE_ENV='test'}
});
