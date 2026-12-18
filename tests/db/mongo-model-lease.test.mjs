import test from 'node:test';
import assert from 'node:assert/strict';
import {connectMongo} from '../../backend/db/mongo-foundation.mjs';
import {LOCAL_TEST_URI} from '../../backend/services/test-payment-orders.mjs';
import {acquireModelLease,MODEL_LEASE_MS} from '../../backend/services/model-lease.mjs';
test('independent clients share one model slot and recover expired leases safely',async()=>{
 assert.equal(process.env.MONGODB_URI,LOCAL_TEST_URI);process.env.NODE_ENV='test';
 const a=await connectMongo(),b=await connectMongo(),now=new Date(),clock=()=>now;
 try{
  await a.db.collection('test_model_leases').deleteOne({_id:'local-qwen'});
  const claims=await Promise.all(Array.from({length:12},(_,i)=>acquireModelLease(i%2?a.db:b.db,{clock})));
  const winners=claims.filter(Boolean);assert.equal(winners.length,1);
  assert.equal(await acquireModelLease(b.db,{clock}),null);
  const recovered=await acquireModelLease(b.db,{clock:()=>new Date(+now+MODEL_LEASE_MS+1)});
  assert.ok(recovered);assert.equal(await winners[0].release(),false);
  assert.equal(await acquireModelLease(a.db,{clock:()=>new Date(+now+MODEL_LEASE_MS+1)}),null);
  assert.equal(await recovered.release(),true);
  const next=await acquireModelLease(a.db,{clock});assert.ok(next);assert.equal(await next.release(),true);
 }finally{await a.db.collection('test_model_leases').deleteOne({_id:'local-qwen'});await Promise.all([a.client.close(),b.client.close()]);}
});
