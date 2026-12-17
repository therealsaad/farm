import {randomUUID} from 'node:crypto';
import {assertTestOrderMode} from '../test-payment-orders.mjs';
import {requireSyntheticGuest} from './lead-preferences.mjs';
import {validatePreview} from './whatsapp-preview.mjs';
import {fail} from '../../utils/http.mjs';
const retention=7*86400000,limit=20;
const guard=(db,user)=>{assertTestOrderMode();requireSyntheticGuest(user);if(db.databaseName!=='funfarm_v2')throw Error('Unexpected database')};
const scope=user=>({_id:user._id,mode:'test'});
export async function readHistory(db,user,now=new Date()){
 guard(db,user);const row=await db.collection('test_concierge_history').findOne({...scope(user),expiresAt:{$gt:now}},{projection:{entries:1},maxTimeMS:5000});
 return {mode:'test',entries:(row?.entries??[]).filter(e=>+e.createdAt>+now-retention).slice(0,limit),retentionDays:7,limit};
}
export async function beginHistory(db,user,now=new Date()){
 guard(db,user);const col=db.collection('test_concierge_history'),filter=scope(user);
 try{await col.updateOne(filter,{$setOnInsert:{generation:randomUUID(),expiresAt:new Date(+now+retention),entries:[]}},{upsert:true,writeConcern:{w:'majority'}})}catch(e){if(e.code!==11000)throw e}
 const row=await col.findOne(filter,{projection:{generation:1},maxTimeMS:5000});
 if(!row)throw fail(409,'History changed; retry');
 return row.generation;
}
export async function clearHistory(db,user,now=new Date()){
 guard(db,user);const col=db.collection('test_concierge_history'),filter=scope(user),update={$set:{entries:[],generation:randomUUID(),expiresAt:new Date(+now+retention)}};
 // A generation tombstone prevents an in-flight inference from restoring deleted history.
 try{await col.updateOne(filter,update,{upsert:true,writeConcern:{w:'majority'}})}catch(e){if(e.code!==11000)throw e;await col.updateOne(filter,update,{writeConcern:{w:'majority'}})}
 return {mode:'test',cleared:true};
}
export async function saveHistory(db,user,input,preview,generation,now=new Date()){
 guard(db,user);const p=validatePreview(input);
 if(preview?.source!=='model_validated'||typeof generation!=='string')throw fail(409,'Only validated preview results can be saved');
 const active=await db.collection('users').findOne({_id:user._id,showcaseFixture:true,role:'user',disabled:{$ne:true}},{projection:{_id:1},maxTimeMS:5000});
 if(!active)throw fail(403,'Synthetic guest account required');
 const entry={...p,matchCount:preview.properties.length,createdAt:now};
 const col=db.collection('test_concierge_history');
 const result=await col.updateOne({...scope(user),generation},[{$set:{expiresAt:new Date(+now+retention),entries:{$slice:[{$concatArrays:[{$literal:[entry]},{$filter:{input:'$entries',as:'item',cond:{$gt:['$$item.createdAt',new Date(+now-retention)]}}}]},limit]}}}],{writeConcern:{w:'majority'}});
 if(!result.matchedCount)throw fail(409,'History was cleared during preview; nothing saved');
 return readHistory(db,user,now);
}
