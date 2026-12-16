import {randomUUID} from 'node:crypto';
import {assertTestOrderMode} from './test-payment-orders.mjs';
const endpoint='http://127.0.0.1:5678/webhook/funfarm-showcase';
import {ROUTES as routes,envelope,EVENT_ID} from './test-workflow-contract.mjs';
export {envelope};
const maxAttempts=5;
export async function relayOne(db,{secret,fetchImpl=fetch,now=()=>new Date(),eventId,collection='test_outbox_events'}={}){
 assertTestOrderMode();if(db.databaseName!=='funfarm_v2')throw Error('Unexpected database');
 if(typeof secret!=='string'||!/^[a-f0-9]{64}$/i.test(secret))throw Error('Configure a dedicated random 32-byte hex relay credential');
 if(!['test_outbox_events','test_workflow_events'].includes(collection)||eventId!==undefined&&(typeof eventId!=='string'||!EVENT_ID.test(eventId)))throw Error('Invalid relay scope');
 const col=db.collection(collection),at=now(),lease=randomUUID();
 const scope={mode:'test',...(eventId?{eventId}:{})};
 const eligible={$or:[{status:'pending', $or:[{nextAttemptAt:{$exists:false}},{nextAttemptAt:{$lte:at}}]},{status:'processing',leaseUntil:{$lte:at}}]};
 await col.updateMany({...scope,...eligible,attempts:{$gte:maxAttempts}},{$set:{status:'failed',lastError:'retry_limit',updatedAt:at},$unset:{leaseToken:'',leaseUntil:''}});
 const row=await col.findOneAndUpdate({...scope,$and:[eligible,{$or:[{attempts:{$exists:false}},{attempts:{$lt:maxAttempts}}]}]},{$set:{status:'processing',leaseToken:lease,leaseUntil:new Date(+at+60000),updatedAt:at},$inc:{attempts:1}},{sort:{createdAt:1,_id:1},returnDocument:'after'});
 if(!row)return {status:'idle'};
 const filter={_id:row._id,leaseToken:lease,status:'processing'};
 let failure='delivery_failed';
 try{
  const body=envelope(row);
  const response=await fetchImpl(endpoint,{method:'POST',redirect:'error',signal:AbortSignal.timeout(10000),headers:{'Content-Type':'application/json','x-funfarm-relay-key':secret},body:JSON.stringify(body)});
  if(!response.ok)throw Error('Webhook rejected');
  // A bounded response prevents untrusted endpoint data from entering the database.
  const reader=response.body.getReader();let raw='',bytes=0;const decoder=new TextDecoder();
  try{while(true){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>4096)throw Error('Acknowledgment too large');raw+=decoder.decode(value,{stream:true});}raw+=decoder.decode();}finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
  const ack=JSON.parse(raw);
  if(ack.accepted!==true||ack.mode!=='test'||ack.eventId!==body.eventId||ack.route!==routes[row.type])throw Error('Invalid acknowledgment');
  const updated=await col.updateOne(filter,{$set:{status:'delivered',deliveredAt:now(),route:ack.route,updatedAt:now()},$unset:{leaseToken:'',leaseUntil:'',nextAttemptAt:'',lastError:''}});
  return {status:updated.matchedCount?'delivered':'lease_lost',eventId:row.eventId};
 }catch{
  const finished=now(),terminal=row.attempts>=maxAttempts;
  const result=await col.updateOne(filter,{$set:{status:terminal?'failed':'pending',lastError:failure,nextAttemptAt:new Date(+finished+Math.min(60000,1000*2**row.attempts)),updatedAt:finished},$unset:{leaseToken:'',leaseUntil:''}});
  return {status:result.matchedCount?(terminal?'failed':'retry'):'lease_lost',eventId:row.eventId};
 }
}
