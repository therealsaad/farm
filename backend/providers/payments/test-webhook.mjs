import {createHmac,timingSafeEqual} from 'node:crypto';
import {TextDecoder} from 'node:util';

// FunFarm offline-test protocol, not Razorpay's signing format.
export const WEBHOOK_PATH='/api/test/payments/webhook';
export const MAX_WEBHOOK_BYTES=16*1024;
export const MAX_AGE_SECONDS=300;
export const MAX_FUTURE_SECONDS=30;
const fail=(status,message)=>Object.assign(new Error(message),{status});
const uuid='[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
const orderPattern=new RegExp('^test_order_'+uuid+'$');
const paymentPattern=new RegExp('^test_payment_'+uuid+'$');
const eventPattern=new RegExp('^test_event_'+uuid+'$');
const types=new Set(['authorized','captured','failed','refunded']);
const expectedKeys=['id','provider','orderId','paymentId','type','amountPaise','currency'].sort();
export function validateTestWebhookSecret(secret){
 if(process.env.NODE_ENV!=='test')throw Error('Test webhook requires NODE_ENV=test');
 if(typeof secret!=='string'||!(/^[0-9a-fA-F]{64}$/.test(secret)))throw Error('Configure a 32-byte hexadecimal test webhook secret');
 return Buffer.from(secret,'hex');
}
export function verifyTestWebhook({rawBody,timestamp,signature,secret,now=Date.now()}){
 const key=validateTestWebhookSecret(secret);
 if(!Buffer.isBuffer(rawBody)||!rawBody.length)throw fail(400,'Raw webhook body required');
 if(rawBody.length>MAX_WEBHOOK_BYTES)throw fail(413,'Webhook body too large');
 if(typeof timestamp!=='string'||!/^[1-9][0-9]{9,12}$/.test(timestamp)||typeof signature!=='string'||!/^v1=[0-9a-f]{64}$/.test(signature))throw fail(401,'Invalid webhook authentication');
 if(!Number.isSafeInteger(now)||now<0)throw Error('Invalid server clock');
 const seconds=Number(timestamp),current=Math.floor(now/1000);
 if(current-seconds>MAX_AGE_SECONDS||seconds-current>MAX_FUTURE_SECONDS)throw fail(401,'Invalid webhook authentication');
 const expected=createHmac('sha256',key).update('funfarm-offline-test.v1.').update(timestamp).update('.').update(rawBody).digest();
 if(!timingSafeEqual(expected,Buffer.from(signature.slice(3),'hex')))throw fail(401,'Invalid webhook authentication');
 // Parse only after authenticating the exact bytes. Reject invalid UTF-8.
 let event;
 try{event=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(rawBody));}catch{throw fail(400,'Invalid webhook JSON');}
 if(!event||typeof event!=='object'||Array.isArray(event)||JSON.stringify(Object.keys(event).sort())!==JSON.stringify(expectedKeys)
 ||event.provider!=='offline-test'||typeof event.id!=='string'||!eventPattern.test(event.id)
 ||typeof event.orderId!=='string'||!orderPattern.test(event.orderId)
 ||typeof event.paymentId!=='string'||!paymentPattern.test(event.paymentId)
 ||!types.has(event.type)||event.currency!=='INR'||!Number.isSafeInteger(event.amountPaise)||event.amountPaise<=0)throw fail(400,'Invalid test webhook event');
 return Object.freeze({...event});
}
