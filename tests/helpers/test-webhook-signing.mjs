import {createHmac,randomUUID} from 'node:crypto';
// Test-only sender; deliberately not exported by the application.
export function signTestWebhook(rawBody,timestamp,secret){
 return 'v1='+createHmac('sha256',Buffer.from(secret,'hex')).update('funfarm-offline-test.v1.').update(timestamp).update('.').update(rawBody).digest('hex');
}
export function testWebhookEvent(overrides={}){
 return {id:'test_event_'+randomUUID(),provider:'offline-test',orderId:'test_order_'+randomUUID(),paymentId:'test_payment_'+randomUUID(),type:'captured',amountPaise:600004,currency:'INR',...overrides};
}
