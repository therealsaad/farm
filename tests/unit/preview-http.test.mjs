import test from 'node:test';
import assert from 'node:assert/strict';
import {createApp} from '../../backend/app.mjs';
test('public preview never reaches write routes and uses explicit real publication filter',async()=>{
 let query;
 const db={databaseName:'funfarm_v2',command:async()=>({ok:1}),collection:()=>({find:q=>{query=q;return {sort(){return this},limit(){return this},async toArray(){return []}}}})};
 const app=createApp({db,frontendOrigin:'https://preview.example.invalid',releaseMode:'preview'}),server=app.listen(0,'127.0.0.1');
 await new Promise(r=>server.once('listening',r));const origin='http://127.0.0.1:'+server.address().port;
 try{
  for(const path of ['/api/auth/register','/api/auth/login','/api/reservations/hold','/api/test/payments/orders','/api/business/whatsapp/preview','/internal/test-workflows/tick'])assert.equal((await fetch(origin+path,{method:'POST',headers:{origin:'https://preview.example.invalid','content-type':'application/json'},body:'{}'})).status,404);
  assert.equal((await fetch(origin+'/api/dashboard/runtime')).status,404);
  const response=await fetch(origin+'/api/properties');assert.equal(response.status,200);assert.deepEqual((await response.json()).properties,[]);assert.equal(query.publicationMode,'live');assert.deepEqual(query.showcaseFixture,{$ne:true});
  assert.equal((await fetch(origin+'/api/health/ready')).status,200);
 }finally{await new Promise(r=>server.close(r))}
});
