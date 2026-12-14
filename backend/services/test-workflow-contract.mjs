export const ROUTES=Object.freeze({'test.booking.confirmed':'booking_confirmation','test.payment.reconciliation_required':'reconciliation_alert','test.payment.refunded':'refund_update','test.owner.approved':'owner_approval','test.owner.rejected':'owner_rejection','test.support.requested':'support_triage'});
export const SUPPORT_CATEGORIES=Object.freeze(['booking_question','test_payment_question','property_question','technical_issue']);
export const EVENT_ID=/^[A-Za-z0-9_.:-]{1,200}$/;
export const OBJECT_ID=/^[a-f0-9]{24}$/i;
export function eventCollection(type){return ['test.owner.approved','test.owner.rejected','test.support.requested'].includes(type)?'test_workflow_events':'test_outbox_events'}
export function envelope(row){
 const p=row?.payload;
 if(row?.mode!=='test'||!Object.hasOwn(ROUTES,row.type)||typeof row.eventId!=='string'||!EVENT_ID.test(row.eventId)||!p||p.mode!=='test'||p.schemaVersion!==1)throw Error('Invalid test event');
 const base={eventId:row.eventId,type:row.type,mode:'test',schemaVersion:1};
 if(eventCollection(row.type)==='test_workflow_events'){
  if(typeof p.entityId!=='string'||!OBJECT_ID.test(p.entityId)||String(row.entityId)!==p.entityId)throw Error('Invalid workflow entity');
  return {...base,entityId:p.entityId};
 }
 if(typeof p.reservationId!=='string'||typeof p.orderId!=='string'||!OBJECT_ID.test(p.reservationId)||!OBJECT_ID.test(p.orderId)||String(row.entityId)!==p.reservationId||!['captured','refunded','authorized','failed','created'].includes(p.paymentStatus)||!['held','confirmed','expired','cancelled'].includes(p.reservationStatus)||!['none','confirmed','review_required','refunded_review'].includes(p.resolution))throw Error('Invalid test payment event');
 return {...base,reservationId:p.reservationId,orderId:p.orderId,paymentStatus:p.paymentStatus,reservationStatus:p.reservationStatus,resolution:p.resolution};
}
