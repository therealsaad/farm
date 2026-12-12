export const TEST_POLICY_VERSION='sandbox-v1';
export const REFUND_NOTICE_MS=24*60*60*1000;
// Proposed sandbox policy only. No production policy or real refund is authorized.
export function cancellationPolicy({reservationStatus,paymentStatus,resolution,confirmationMode,startsAt,now}){
 if(!Number.isSafeInteger(startsAt)||!Number.isSafeInteger(now))return 'unavailable';
 if(startsAt<=now)return 'unavailable';
 if(reservationStatus==='held'&&['none','created','authorized','failed'].includes(paymentStatus))return 'cancel_unpaid';
 if(reservationStatus==='confirmed'&&confirmationMode==='test'&&paymentStatus==='captured'&&resolution==='confirmed'&&startsAt-now>=REFUND_NOTICE_MS)return 'request_full_refund';
 return 'unavailable';
}
