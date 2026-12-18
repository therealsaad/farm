import {randomUUID} from 'node:crypto';
import {assertTestOrderMode} from './test-payment-orders.mjs';

// One shared sandbox model slot. An expired holder cannot release its successor.
export const MODEL_LEASE_MS=150000;
export async function acquireModelLease(db,{clock=()=>new Date()}={}){
 assertTestOrderMode();
 if(db.databaseName!=='funfarm_v2')throw Error('Unexpected model lease database');
 const leases=db.collection('test_model_leases'),_id='local-qwen',token=randomUUID(),now=clock();
 const opts={timeoutMS:5000};
 try{await leases.updateOne({_id},{$setOnInsert:{mode:'test',leaseUntil:new Date(0)}},{...opts,upsert:true});}
 catch(e){if(e.code!==11000)throw e;}
 const claimed=await leases.findOneAndUpdate({_id,mode:'test',leaseUntil:{$lte:now}},{$set:{token,leaseUntil:new Date(+now+MODEL_LEASE_MS)}},{...opts,returnDocument:'after'});
 if(!claimed)return null;
 return {async release(){
  const result=await leases.updateOne({_id,mode:'test',token},{$set:{leaseUntil:new Date(0)},$unset:{token:''}},opts);
  return result.modifiedCount===1;
 }};
}
