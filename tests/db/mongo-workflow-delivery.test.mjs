import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import {randomUUID,randomBytes,createHash} from 'node:crypto';
import {connectMongo} from '../../backend/db/mongo-foundation.mjs';
import {LOCAL_TEST_URI,createTestPaymentOrder} from '../../backend/services/test-payment-orders.mjs';
import {holdReservation} from '../../backend/services/reservations.mjs';
import {settleVerifiedTestEvent} from '../../backend/services/test-payment-settlement.mjs';
import {submitOwnerApplication,reviewOwnerApplication} from '../../backend/services/owner-onboarding.mjs';
import {createApp} from '../../backend/app.mjs';
import {relayOne} from '../../backend/services/test-n8n-relay.mjs';
import {testWebhookEvent} from '../helpers/test-webhook-signing.mjs';
const O=mongoose.mongo.ObjectId;
test('committed payment, owner and support events persist duplicate-safe workflow outputs',async()=>{
 assert.equal(process.env.MONGODB_URI,LOCAL_TEST_URI);process.env.NODE_ENV='test';
 const {client,db}=await connectMongo(),receiver=randomBytes(32).toString('hex'),secret=randomBytes(32).toString('hex');
 const [guest,owner,admin,other]=Array.from({length:4},()=>new O()),users=[guest,owner,admin,other],propertyId=new O(),ids=[],orders=[],entityIds=[],origin='http://localhost:3000';
 const server=createApp({client,db,frontendOrigin:origin,secureCookies:false,workflowReceiverKey:receiver}).listen(0,'127.0.0.1');
 await new Promise(r=>server.once('listening',r));const url='http://127.0.0.1:'+server.address().port;
 const cookies=[];
 async function api(path,who,body){const r=await fetch(url+'/api'+path,{method:body?'POST':'GET',headers:{cookie:cookies[who],origin,'content-type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});return {status:r.status,body:await r.json()}}
 async function receive(input,key=receiver,headers={}){return fetch(url+'/internal/test-workflows/receive',{method:'POST',headers:{'content-type':'application/json','x-funfarm-receiver-key':key,...headers},body:JSON.stringify(input)})}
 async function forward(_url,opts){const {eventId,type}=JSON.parse(opts.body);return receive({eventId,type})}
 async function deliver(eventId,collection='test_outbox_events',fetchImpl=forward){return relayOne(db,{secret,eventId,collection,fetchImpl})}
 try{
  for(let i=0;i<users.length;i++){const token=randomBytes(32).toString('hex');cookies.push('ff_session='+token);await db.collection('users').insertOne({_id:users[i],name:'Synthetic',email:randomUUID()+'@example.invalid',password:'fixture',role:i===2?'superadmin':'user'});await db.collection('sessions').insertOne({userId:users[i],tokenHash:createHash('sha256').update(token).digest('hex'),createdAt:new Date(),expiresAt:new Date(Date.now()+3600000)})}
  await db.collection('properties').insertOne({_id:propertyId,ownerId:owner,slug:'workflow-'+randomUUID(),name:'Synthetic retreat',city:'Test',status:'published',maxGuests:8,hourlyRatePaise:150001});
  const start=new Date(Date.now()+86400000),r=await holdReservation(client,db,guest,{propertyId:String(propertyId),startsAt:start.toISOString(),endsAt:new Date(+start+14400000).toISOString(),guests:2,requestId:randomUUID()});entityIds.push(r._id);
  const o=(await createTestPaymentOrder(client,db,guest,{reservationId:String(r._id),requestId:randomUUID()})).order;orders.push(new O(o.id));
  const capture=testWebhookEvent({orderId:o.providerOrderId,amountPaise:o.amountPaise});await settleVerifiedTestEvent(client,db,capture);
  const eventId=capture.id+':booking.confirmed';ids.push(eventId);
  const input={eventId,type:'test.booking.confirmed'};
  assert.equal((await receive(input,'0'.repeat(64))).status,403);assert.equal((await receive(input,receiver,{origin})).status,403);
  assert.equal((await receive(input)).status,404);
  // Simulate a lost acknowledgment after the committed receiver write.
  const first=await deliver(eventId,'test_outbox_events',async(_u,opts)=>{const ref=JSON.parse(opts.body);const responses=await Promise.all(Array.from({length:4},()=>receive({eventId:ref.eventId,type:ref.type})));assert.ok(responses.every(x=>x.ok));const acks=await Promise.all(responses.map(x=>x.json()));assert.equal(acks.filter(x=>!x.duplicate).length,1);throw Error('lost ack')});
  assert.equal(first.status,'retry');assert.equal(await db.collection('test_workflow_deliveries').countDocuments({eventId}),1);
  await db.collection('test_outbox_events').updateOne({eventId},{$set:{nextAttemptAt:new Date(0)}});
  assert.equal((await deliver(eventId)).status,'delivered');assert.equal((await receive(input)).status,200);
  const own=(await api('/workflows/inbox',0)).body.items;
  assert.equal(own.filter(x=>x.kind==='test_receipt').length,1);assert.equal(own.find(x=>x.kind==='test_receipt').amountPaise,600004);
  assert.equal((await api('/workflows/inbox',1)).body.items.filter(x=>x.kind==='owner_booking_notice').length,1);
  assert.equal((await api('/workflows/inbox',3)).body.items.length,0);
  const a=(await submitOwnerApplication(client,db,owner,{propertyName:'Synthetic retreat',city:'Test',relationship:'owner',authorizedAdultRepresentative:true})).application;entityIds.push(new O(a.id));
  await reviewOwnerApplication(client,db,admin,a.id,{decision:'approved',revision:a.revision,authorityConfirmed:true,adultRepresentativeConfirmed:true});
  const ownerEvent=a.id+':'+a.revision+':owner.approved';ids.push(ownerEvent);assert.equal((await deliver(ownerEvent,'test_workflow_events')).status,'delivered');
  assert.ok((await api('/workflows/inbox',1)).body.items.some(x=>x.kind==='owner_approval'));
  const body={category:'technical_issue',requestId:randomUUID()},ticket=(await api('/workflows/support',0,body)).body.ticket;entityIds.push(new O(ticket.id));assert.equal((await api('/workflows/support',0,body)).body.ticket.id,ticket.id);assert.equal((await api('/workflows/support',0,{...body,category:'booking_question'})).status,409);
  const support='support:'+ticket.id;ids.push(support);assert.equal((await deliver(support,'test_workflow_events')).status,'delivered');assert.equal((await api('/workflows/platform',0)).status,403);
  assert.ok((await api('/workflows/platform',2)).body.items.some(x=>x.kind==='support_triage'&&x.ticketId===ticket.id));
  assert.ok((await api('/workflows/inbox',0)).body.items.some(x=>x.kind==='support_acknowledged'));
  assert.equal(await db.collection('test_workflow_deliveries').countDocuments({eventId:{$in:ids}}),3);
  assert.equal(await db.collection('outbox_events').countDocuments({entityId:{$in:entityIds}}),0);
 }finally{
  await new Promise(r=>server.close(r));
  await db.collection('test_workflow_deliveries').deleteMany({eventId:{$in:ids}});
  for(const name of ['test_outbox_events','test_workflow_events'])await db.collection(name).deleteMany({entityId:{$in:entityIds}});
  for(const name of ['test_payment_states','test_payment_events','test_payment_requests'])await db.collection(name).deleteMany({orderId:{$in:orders}});
  await db.collection('test_payment_orders').deleteMany({_id:{$in:orders}});
  await db.collection('reservations').deleteMany({propertyId});
  await db.collection('properties').deleteOne({_id:propertyId});
  await db.collection('owner_verifications').deleteMany({ownerId:owner});await db.collection('owner_application_events').deleteMany({ownerId:owner});
  await db.collection('test_support_requests').deleteMany({userId:guest});await db.collection('guest_locks').deleteMany({_id:{$in:users}});await db.collection('sessions').deleteMany({userId:{$in:users}});await db.collection('users').deleteMany({_id:{$in:users}});await client.close();
 }
});
