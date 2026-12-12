import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {createApp} from '../../backend/app.mjs';
import {LOCAL_TEST_URI} from '../../backend/services/test-payment-orders.mjs';
import {WEBHOOK_PATH,MAX_WEBHOOK_BYTES} from '../../backend/providers/payments/test-webhook.mjs';
import {signTestWebhook,testWebhookEvent} from '../helpers/test-webhook-signing.mjs';

test('test webhook HTTP route authenticates raw bytes without database writes',async()=>{
 process.env.NODE_ENV='test';process.env.MONGODB_URI=LOCAL_TEST_URI;
 const secret=randomBytes(32).toString('hex'),servers=[];
 // Deliberately throws on any attempted database operation.
 const db={databaseName:'funfarm_v2',collection:()=>new Proxy({}, {get(){throw Error('Unexpected database access in verification-only route');}})};
 const config={db,client:null,frontendOrigin:'http://localhost:3000'};
 async function start(options){
  const server=createApp({...config,...options}).listen(0,'127.0.0.1');servers.push(server);
  await new Promise(resolve=>server.once('listening',resolve));
  return 'http://127.0.0.1:'+server.address().port;
 }
 const body=Buffer.from(JSON.stringify(testWebhookEvent())),timestamp=String(Math.floor(Date.now()/1000));
 const headers={'content-type':'application/json','x-funfarm-timestamp':timestamp,'x-funfarm-signature':signTestWebhook(body,timestamp,secret)};
 const send=(url,body=undefined,h=headers)=>fetch(url+WEBHOOK_PATH,{method:'POST',headers:h,body});
 try{
  const off=await start({enableTestPayments:true});
  assert.equal((await send(off,body)).status,403); // normal browser-origin guard remains intact
  assert.equal((await send(off,body,{...headers,origin:config.frontendOrigin})).status,404);
  assert.throws(()=>createApp({...config,testWebhookSecret:secret}),/isolated test payments/);
  assert.throws(()=>createApp({...config,enableTestPayments:true,testWebhookSecret:''}),/32-byte/);
  const url=await start({enableTestPayments:true,testWebhookSecret:secret});
  const ok=await send(url,body);assert.equal(ok.status,200);
  assert.deepEqual(await ok.json(),{success:true,mode:'test',verified:true,processed:false});
  assert.equal((await send(url,Buffer.concat([body,Buffer.from(' ')]))).status,401);
  assert.equal((await send(url,body,{'content-type':'application/json'})).status,401);
  assert.equal((await send(url,body,{...headers,'x-funfarm-signature':headers['x-funfarm-signature']+', '+headers['x-funfarm-signature']})).status,401);
  assert.equal((await send(url,body,{...headers,origin:config.frontendOrigin})).status,403);
  assert.equal((await send(url,body,{...headers,cookie:'ff_session=example'})).status,403);
  assert.equal((await send(url,body,{...headers,'content-type':'text/plain'})).status,415);
  assert.equal((await send(url,body,{...headers,'content-encoding':'gzip'})).status,415);
  assert.equal((await send(url,Buffer.alloc(MAX_WEBHOOK_BYTES+1,65))).status,413);
  assert.equal((await send(url,body)).status,200);
  process.env.NODE_ENV='production';
  assert.throws(()=>createApp({...config,enableTestPayments:true,testWebhookSecret:secret}),/isolated local/);
 }finally{process.env.NODE_ENV='test';for(const s of servers)await new Promise(resolve=>s.close(resolve));}
});
