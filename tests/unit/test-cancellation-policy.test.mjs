import test from 'node:test';
import assert from 'node:assert/strict';
import {cancellationPolicy,REFUND_NOTICE_MS} from '../../backend/services/test-cancellation-policy.mjs';
const now=1800000000000,base={reservationStatus:'confirmed',paymentStatus:'captured',resolution:'confirmed',confirmationMode:'test',startsAt:now+REFUND_NOTICE_MS,now};
test('exact 24 hour threshold is eligible',()=>assert.equal(cancellationPolicy(base),'request_full_refund'));
test('less than 24 hours is not eligible',()=>assert.equal(cancellationPolicy({...base,startsAt:base.startsAt-1}),'unavailable'));
test('unpaid future holds may cancel',()=>{for(const paymentStatus of ['none','created','authorized','failed'])assert.equal(cancellationPolicy({...base,reservationStatus:'held',paymentStatus,startsAt:now+1}),'cancel_unpaid')});
test('captured or refunded held payments require reconciliation',()=>{for(const paymentStatus of ['captured','refunded'])assert.equal(cancellationPolicy({...base,reservationStatus:'held',paymentStatus}),'unavailable')});
test('started, cancelled, expired, live and invalid dates cannot self cancel',()=>{for(const override of [{startsAt:now},{reservationStatus:'cancelled'},{reservationStatus:'expired'},{confirmationMode:'live'},{startsAt:NaN},{resolution:'review_required'}])assert.equal(cancellationPolicy({...base,...override}),'unavailable')});
