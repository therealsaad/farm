import {schedulerHealth} from './test-workflow-scheduler.mjs';
const fail=(status,message)=>Object.assign(Error(message),{status});
const day=86400000,offset=19800000;
export const PERIODS=[7,30,90];
export function period(value='30',now=new Date()){
 if(typeof value!=='string'||!PERIODS.map(String).includes(value))throw fail(400,'Choose 7, 30 or 90 days');
 const days=Number(value),today=Math.floor((+now+offset)/day)*day-offset,start=new Date(today-(days-1)*day);
 return {days,start,end:new Date(+now),dateKeys:Array.from({length:days},(_,i)=>new Date(+start+offset+i*day).toISOString().slice(0,10))};
}
const statuses=['held','confirmed','expired','cancelled'];
const options={maxTimeMS:5000};
export async function dashboardAnalytics(db,user,scope,days,now=new Date()){
 if(db.databaseName!=='funfarm_v2')throw Error('Unexpected database');
 if(!['customer','owner','platform'].includes(scope))throw fail(400,'Invalid dashboard scope');
 if(scope==='owner'&&user.role!=='admin'||scope==='platform'&&user.role!=='superadmin')throw fail(403,'Dashboard access required');
 const range=period(days,now),match={createdAt:{$gte:range.start,$lte:range.end},...(scope==='customer'?{guestId:user._id}:{})};
 const ownerStages=scope==='owner'?[{$lookup:{from:'properties',let:{pid:'$propertyId'},pipeline:[{$match:{$expr:{$and:[{$eq:['$_id','$$pid']},{$eq:['$ownerId',user._id]}]}}},{$project:{_id:1}}],as:'owned'}},{$match:{'owned.0':{$exists:true}}}]:[];
 const rows=await db.collection('reservations').aggregate([{$match:match},...ownerStages,{$project:{date:{$dateToString:{format:'%Y-%m-%d',date:'$createdAt',timezone:'Asia/Kolkata'}},status:{$cond:[{$and:[{$eq:['$status','held']},{$lte:['$holdExpiresAt',now]}]},'expired','$status']},test:{$eq:['$confirmationMode','test']}}},{$group:{_id:{date:'$date',status:'$status'},count:{$sum:1},testConfirmed:{$sum:{$cond:[{$and:['$test',{$eq:['$status','confirmed']}]},1,0]}}}}],options).toArray();
 const counts=Object.fromEntries(statuses.map(s=>[s,0])),series=range.dateKeys.map(date=>({date,count:0,confirmed:0})),byDate=new Map(series.map(r=>[r.date,r]));let testConfirmed=0;
 for(const r of rows){const s=r._id.status,d=byDate.get(r._id.date);if(!Object.hasOwn(counts,s)||!d)continue;counts[s]+=r.count;d.count+=r.count;if(s==='confirmed')d.confirmed+=r.count;testConfirmed+=r.testConfirmed;}
 const result={scope,days:range.days,from:range.start,asOf:now,counts,total:Object.values(counts).reduce((a,b)=>a+b,0),testConfirmed,series};
 if(scope!=='customer'){
  const filter={archivedAt:{$exists:false},...(scope==='owner'?{ownerId:user._id}:{})};
  const inventory=await db.collection('properties').aggregate([{$match:filter},{$group:{_id:'$status',count:{$sum:1}}}],options).toArray();
  result.inventory={draft:0,published:0,suspended:0};for(const r of inventory)if(Object.hasOwn(result.inventory,r._id))result.inventory[r._id]=r.count;
 }
 if(scope==='platform'){
  const [owners,media,listings]=await Promise.all(['owner_verifications','property_media','property_publications'].map(c=>db.collection(c).countDocuments({status:'pending'},options)));
  result.pendingReviews={owners,media,listings};
 }
 return result;
}
export async function automationMonitor(db,user,status='all',now=new Date()){
 if(db.databaseName!=='funfarm_v2')throw Error('Unexpected database');
 if(user.role!=='superadmin')throw fail(403,'Superadmin access required');
 const allowed=['pending','processing','delivered','failed'];
 if(typeof status!=='string'||!['all',...allowed].includes(status))throw fail(400,'Invalid delivery status');
 const scope={mode:'test'},filter={...scope,...(status==='all'?{}:{status})};
 const sources=['test_outbox_events','test_workflow_events'].map(name=>db.collection(name));
 const parts=await Promise.all(sources.map(col=>Promise.all([col.aggregate([{$match:scope},{$group:{_id:'$status',count:{$sum:1}}}],options).toArray(),col.find(filter,{projection:{_id:0,eventId:1,type:1,status:1,attempts:1,createdAt:1,deliveredAt:1,nextAttemptAt:1,lastError:1,route:1}}).sort({createdAt:-1}).limit(50).maxTimeMS(5000).toArray(),col.countDocuments({...scope,status:'processing',leaseUntil:{$lte:now}},options)])));
 const groups=parts.flatMap(p=>p[0]),rows=parts.flatMap(p=>p[1]).sort((a,b)=>+b.createdAt-+a.createdAt).slice(0,50),stale=parts.reduce((n,p)=>n+p[2],0);
 const counts=Object.fromEntries(allowed.map(s=>[s,0]));for(const g of groups)if(Object.hasOwn(counts,g._id))counts[g._id]+=g.count;
 return {mode:'test',asOf:now,scheduler:await schedulerHealth(db,now),counts,staleLeases:stale,events:rows.map(r=>({eventId:r.eventId,type:r.type,status:r.status,attempts:r.attempts??0,createdAt:r.createdAt,deliveredAt:r.deliveredAt??null,nextAttemptAt:r.nextAttemptAt??null,route:['booking_confirmation','reconciliation_alert','refund_update','owner_approval','owner_rejection','support_triage'].includes(r.route)?r.route:null,error:['delivery_failed','retry_limit'].includes(r.lastError)?r.lastError:null})),limit:50};
}
