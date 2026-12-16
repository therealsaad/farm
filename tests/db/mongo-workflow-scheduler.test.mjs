import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import {randomUUID,randomBytes} from 'node:crypto';
import {connectMongo} from '../../backend/db/mongo-foundation.mjs';
import {LOCAL_TEST_URI} from '../../backend/services/test-payment-orders.mjs';
import {previousIndiaDay,generateScheduledOutputs,recoverFailed,schedulerTick,schedulerHealth} from '../../backend/services/test-workflow-scheduler.mjs';
import {createApp} from '../../backend/app.mjs';
const O=mongoose.mongo.ObjectId;
test('IST yesterday uses a half-open day boundary',()=>{const x=previousIndiaDay(new Date('2026-12-14T19:00:00Z'));assert.equal(x.date,'2026-12-14');assert.equal(x.start.toISOString(),'2026-12-13T18:30:00.000Z');assert.equal(x.end.toISOString(),'2026-12-14T18:30:00.000Z')});
test('scheduled outputs are synthetic, deduplicated and bounded; heartbeat and recovery are durable',async()=>{
 assert.equal(process.env.MONGODB_URI,LOCAL_TEST_URI);process.env.NODE_ENV='test';
 const {client,db}=await connectMongo(),now=new Date(),guest=new O(),property=new O(),order=new O(),entity=new O(),ids=Array.from({length:4},()=>new O()),eventId='scheduler-fixture-'+randomUUID(),reportId='daily-report:'+previousIndiaDay(now).date;
 const deliveries=db.collection('test_workflow_deliveries'),state=db.collection('test_scheduler_state'),outbox=db.collection('test_outbox_events');
 const reminders=ids.map(id=>'reminder:'+String(id));
 const relayKey=randomBytes(32).toString('hex'),receiverKey=randomBytes(32).toString('hex'),schedulerKey=randomBytes(32).toString('hex');
 const server=createApp({client,db,frontendOrigin:'http://localhost:3000',secureCookies:false,workflowReceiverKey:receiverKey,schedulerKey,schedulerRelayKey:relayKey}).listen(0,'127.0.0.1');
 await new Promise(r=>server.once('listening',r));const base='http://127.0.0.1:'+server.address().port;
 try{
  // CI database is disposable; use unique IDs and explicit test confirmation mode.
  for(let i=0;i<ids.length;i++){const startsAt=new Date(+now+(i===3?26:3)*3600000);await db.collection('reservations').insertOne({_id:ids[i],propertyId:property,guestId:guest,requestId:randomUUID(),startsAt,endsAt:new Date(+startsAt+14400000),guests:2,quotedPaise:10000,currency:'INR',status:i===1?'cancelled':'confirmed',confirmationMode:i===2?'live':'test',createdAt:now,holdExpiresAt:now})}
  const first=await generateScheduledOutputs(db,now);assert.ok(first.reminders>=1);
  assert.equal(await deliveries.countDocuments({eventId:{$in:reminders}}),1);
  assert.equal(await deliveries.countDocuments({eventId:reminders[0],'outputs.recipientId':guest,'outputs.kind':'booking_reminder'}),1);
  await Promise.all([generateScheduledOutputs(db,now),generateScheduledOutputs(db,now)]);
  assert.equal(await deliveries.countDocuments({eventId:reminders[0]}),1);assert.equal(await deliveries.countDocuments({eventId:reportId}),1);
  const report=await deliveries.findOne({eventId:reportId});assert.equal(report.outputs[0].recipientId,null);assert.equal(report.outputs[0].date,previousIndiaDay(now).date);
  await outbox.insertOne({eventId,type:'test.booking.confirmed',entityId:entity,status:'failed',mode:'test',createdAt:now,updatedAt:new Date(+now-700000),lastError:'delivery_failed',attempts:5,payload:{schemaVersion:1,mode:'test',reservationId:String(entity),orderId:String(order),paymentStatus:'captured',reservationStatus:'confirmed',resolution:'confirmed'}});
  await recoverFailed(db,now);let recovered=await outbox.findOne({eventId});assert.equal(recovered.status,'pending');assert.equal(recovered.recoveryCount,1);assert.equal(recovered.attempts,0);
  await outbox.updateOne({eventId},{$set:{status:'failed',attempts:5,lastError:'delivery_failed',updatedAt:new Date(+now-700000)}});await recoverFailed(db,now);assert.equal((await outbox.findOne({eventId})).status,'failed');
  const call=(key,headers={})=>fetch(base+'/internal/test-workflows/tick',{method:'POST',headers:{'content-type':'application/json','x-funfarm-scheduler-key':key,...headers},body:'{}'});
  assert.equal((await call('0'.repeat(64))).status,403);assert.equal((await call(schedulerKey,{origin:'http://localhost:3000'})).status,403);
  // Mock the external n8n webhook; the receiver and relay themselves are covered in 7.2.
  await state.deleteOne({_id:'n8n-sandbox'});
  const opts={secret:relayKey,clock:()=>now,fetchImpl:async(_url,req)=>{const b=JSON.parse(req.body);const routes={'test.booking.confirmed':'booking_confirmation','test.payment.refunded':'refund_update','test.payment.reconciliation_required':'reconciliation_alert','test.owner.approved':'owner_approval','test.owner.rejected':'owner_rejection','test.support.requested':'support_triage'};return new Response(JSON.stringify({accepted:true,mode:'test',eventId:b.eventId,route:routes[b.type]}))}};
  const results=await Promise.all([schedulerTick(db,opts),schedulerTick(db,opts)]);assert.ok(results.some(r=>r.status==='completed'));assert.ok(results.every(r=>['completed','busy'].includes(r.status)));
  assert.equal((await schedulerHealth(db,now)).state,'completed');assert.equal((await schedulerHealth(db,new Date(+now+190000))).state,'stale');
  await state.updateOne({_id:'n8n-sandbox'},{$set:{state:'running',leaseUntil:new Date(+now-1)}});assert.equal((await schedulerHealth(db,now)).state,'stalled');assert.equal((await schedulerTick(db,opts)).status,'completed');
  assert.equal(await db.collection('notifications').countDocuments({userId:guest}),0);
 }finally{await new Promise(r=>server.close(r));await deliveries.deleteMany({eventId:{$in:[...reminders,reportId]}});await state.deleteOne({_id:'n8n-sandbox'});await outbox.deleteOne({eventId});await db.collection('reservations').deleteMany({_id:{$in:ids}});await client.close()}
});
