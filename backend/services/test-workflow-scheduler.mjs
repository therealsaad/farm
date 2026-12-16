import {randomUUID,createHash} from 'node:crypto';
import {assertTestOrderMode} from './test-payment-orders.mjs';
import {generateBusinessDrafts} from './business-automation/lead-preferences.mjs';
import {relayOne} from './test-n8n-relay.mjs';
const day=86400000,offset=19800000,collections=['test_outbox_events','test_workflow_events'];
const guard=db=>{assertTestOrderMode();if(db.databaseName!=='funfarm_v2')throw Error('Unexpected database')};
export function previousIndiaDay(now=new Date()){
 const end=new Date(Math.floor((+now+offset)/day)*day-offset),start=new Date(+end-day);
 return {date:new Date(+start+offset).toISOString().slice(0,10),start,end};
}
async function persist(db,record){
 try{await db.collection('test_workflow_deliveries').insertOne(record,{writeConcern:{w:'majority'}});return true}catch(e){if(e.code===11000)return false;throw e}
}
function outputRecord(eventId,type,route,outputs,now){return {eventId,type,route,outputs,mode:'test',createdAt:now,fingerprint:createHash('sha256').update(eventId).digest('hex')}}
export async function generateScheduledOutputs(db,now=new Date()){
 guard(db);const deliveries=db.collection('test_workflow_deliveries'),limit=25;
 // Exclude previously generated reminders before limiting, to avoid starving later bookings.
 const due=await db.collection('reservations').aggregate([
  {$match:{confirmationMode:'test',status:'confirmed',startsAt:{$gt:now,$lte:new Date(+now+day)}}},
  {$sort:{startsAt:1,_id:1}},
  {$set:{reminderId:{$concat:['reminder:',{$toString:'$_id'}]}}},
  {$lookup:{from:'test_workflow_deliveries',localField:'reminderId',foreignField:'eventId',as:'prior'}},
  {$match:{'prior.0':{$exists:false}}},{$limit:limit},{$project:{_id:1,guestId:1,startsAt:1}}
 ],{maxTimeMS:5000}).toArray();
 let reminders=0,report=0;
 for(const r of due){
  // Recheck immediately before persistence; this is a historical snapshot, not a guarantee.
  const current=await db.collection('reservations').findOne({_id:r._id,guestId:r.guestId,confirmationMode:'test',status:'confirmed',startsAt:{$gt:now,$lte:new Date(+now+day)}});
  if(!current)continue;
  const id='reminder:'+String(r._id);
  if(await persist(db,outputRecord(id,'test.booking.reminder','booking_reminder',[{recipientId:r.guestId,kind:'booking_reminder',reservationId:r._id,startsAt:current.startsAt}],now)))reminders++;
 }
 const range=previousIndiaDay(now),id='daily-report:'+range.date;
 if(!await deliveries.findOne({eventId:id},{projection:{_id:1}})){
  const filter={mode:'test',createdAt:{$gte:range.start,$lt:range.end}};
  const [events,support,decisions]=await Promise.all([
   db.collection('test_outbox_events').aggregate([{$match:filter},{$group:{_id:'$type',count:{$sum:1}}}],{maxTimeMS:5000}).toArray(),
   db.collection('test_support_requests').countDocuments(filter,{maxTimeMS:5000}),
   db.collection('test_workflow_events').countDocuments({...filter,type:{$in:['test.owner.approved','test.owner.rejected']}},{maxTimeMS:5000})
  ]);
  const count=type=>events.find(e=>e._id===type)?.count??0;
  if(await persist(db,outputRecord(id,'test.daily.report','daily_report',[{recipientId:null,kind:'daily_report',date:range.date,confirmations:count('test.booking.confirmed'),refunds:count('test.payment.refunded'),reconciliation:count('test.payment.reconciliation_required'),support,ownerDecisions:decisions}],now)))report=1;
 }
 return {reminders,report,batchLimitReached:due.length===limit};
}
export async function recoverFailed(db,now=new Date()){
 guard(db);let recovered=0;
 for(const name of collections){
  const col=db.collection(name),eligible={mode:'test',status:'failed',lastError:{$in:['delivery_failed','retry_limit']},updatedAt:{$lte:new Date(+now-600000)},recoveryCount:{$exists:false}};
  const rows=await col.find(eligible,{projection:{_id:1}}).sort({updatedAt:1,_id:1}).limit(5).maxTimeMS(5000).toArray();
  for(const r of rows){const result=await col.updateOne({_id:r._id,...eligible},{$set:{status:'pending',attempts:0,recoveryCount:1,recoveredAt:now,nextAttemptAt:now,updatedAt:now},$unset:{leaseToken:'',leaseUntil:'',lastError:''}});recovered+=result.modifiedCount}
 }
 return recovered;
}
export async function schedulerTick(db,{secret,fetchImpl=fetch,clock=()=>new Date(),enableBusinessAutomation=false}={}){
 guard(db);if(typeof secret!=='string'||!/^[a-f0-9]{64}$/i.test(secret))throw Error('Invalid relay credential');
 const col=db.collection('test_scheduler_state'),id='n8n-sandbox',now=clock(),lease=randomUUID();
 try{await col.updateOne({_id:id},{$setOnInsert:{mode:'test',state:'idle',leaseUntil:new Date(0)}},{upsert:true})}catch(e){if(e.code!==11000)throw e}
 const claimed=await col.findOneAndUpdate({_id:id,mode:'test',leaseUntil:{$lte:now}},{$set:{state:'running',leaseToken:lease,leaseUntil:new Date(+now+120000),startedAt:now}},{returnDocument:'after'});
 if(!claimed)return {mode:'test',status:'busy'};
 const scope={_id:id,leaseToken:lease};
 try{
  const generated=await generateScheduledOutputs(db,now),recovered=await recoverFailed(db,now);
  const results=await Promise.all(collections.map(collection=>relayOne(db,{collection,secret,fetchImpl,now:clock})));
  const business=enableBusinessAutomation?await generateBusinessDrafts(db,now):null;
  const result={...generated,...(business?{business}:{}),recovered,delivered:results.filter(r=>r.status==='delivered').length,relayErrors:results.filter(r=>['retry','failed','lease_lost'].includes(r.status)).length};
  const state=result.relayErrors?'degraded':'completed',finishedAt=clock();
  const update=await col.updateOne(scope,{$set:{state,finishedAt,leaseUntil:new Date(0),result,...(state==='completed'?{lastCompletedAt:finishedAt}:{})},$unset:{leaseToken:''}});
  return {mode:'test',status:update.matchedCount?state:'lease_lost',...result};
 }catch{
  await col.updateOne(scope,{$set:{state:'error',finishedAt:clock(),leaseUntil:new Date(0)},$unset:{leaseToken:'',result:''}});
  throw Error('Sandbox scheduler failed');
 }
}
export async function schedulerHealth(db,now=new Date()){
 const r=await db.collection('test_scheduler_state').findOne({_id:'n8n-sandbox',mode:'test'},{projection:{state:1,startedAt:1,finishedAt:1,lastCompletedAt:1,leaseUntil:1,result:1}});
 if(!r)return {state:'never_run'};
 const state=r.state==='running'&&r.leaseUntil<=now?'stalled':r.state!=='running'&&r.finishedAt&&+now-+r.finishedAt>180000?'stale':r.state;
 return {state,startedAt:r.startedAt??null,finishedAt:r.finishedAt??null,lastCompletedAt:r.lastCompletedAt??null,result:r.result??null};
}
