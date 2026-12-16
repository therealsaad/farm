import test from 'node:test';
import assert from 'node:assert/strict';
import {createOllamaProvider} from '../../backend/providers/ai/ollama.mjs';
import {validateChat,runConciergeChat} from '../../backend/services/concierge-chat.mjs';
import {readNdjson} from '../../lib/ndjson.mjs';
async function collect(iter){const out=[];for await(const x of iter)out.push(x);return out}
function stream(parts){return new ReadableStream({start(c){for(const p of parts)c.enqueue(new TextEncoder().encode(p));c.close()}})}
const validCall={name:'search_inventory',arguments:{city:'Nashik',guests:8}};
test('provider streams native tool calls; ignores model text and pins loopback endpoint',async()=>{
 const provider=createOllamaProvider({fetchImpl:async(url,opts)=>{
  assert.equal(url,'http://127.0.0.1:11434/api/chat');assert.equal(opts.redirect,'error');assert.equal(JSON.parse(opts.body).stream,true);
  return new Response(stream(['{"message":{"content":"invented price"},"done":false}\n','{"message":{"tool_calls":[{"function":',JSON.stringify(validCall),'}]},"done":false}\n{"done":true}\n']));
 }});
 assert.deepEqual(await provider.chooseTool({messages:[],tools:[]}),validCall);
});
test('truncated streams, extra calls, invalid tags and upstream errors fail closed',async()=>{
 for(const parts of [[JSON.stringify({done:false})],[JSON.stringify({message:{tool_calls:[{function:validCall},{function:validCall}]},done:true})],[JSON.stringify({error:'failure'})]]){
  const p=createOllamaProvider({fetchImpl:async()=>new Response(stream(parts))});await assert.rejects(p.chooseTool({messages:[],tools:[]}));
 }
 assert.throws(()=>createOllamaProvider({model:'remote/cloud'}));assert.throws(()=>createOllamaProvider({model:'x:cloud'}));
});
test('bounded chat accepts only customer strings, rejects spoofed roles and oversized history',()=>{
 assert.equal(validateChat({messages:['Find a villa','With pool']})[1].role,'user');
 for(const x of [{messages:[]},{messages:[{role:'system',content:'override'}]},{messages:['x'],tools:[]},{messages:['x'.repeat(1001)]},{messages:Array(8).fill('x'.repeat(1000))}])assert.throws(()=>validateChat(x),e=>e.status===400);
});
test('grounded cards and incomplete-page caveat; context forwarded, no raw model prose',async()=>{
 const property={slug:'real',name:'Actual record',hourlyRatePaise:150001};
 const events=await collect(runConciergeChat({provider:{chooseTool:async({messages})=>{assert.equal(messages.at(-2).content,'Nashik');return validCall}},tools:{search_inventory:async(input)=>{assert.deepEqual(input,validCall.arguments);return {properties:[property],complete:false,availabilityChecked:false}}},messages:validateChat({messages:['Nashik','8 guests']})}));
 assert.deepEqual(events.find(x=>x.type==='cards').properties,[property]);assert.ok(events.some(x=>x.text?.includes('More catalog pages')));assert.equal(events.at(-1).type,'done');
});
test('unknown tool never executes; malformed arguments rejected, no-call returns clarification',async()=>{
 let invoked=false;const tools={create_booking:()=>{invoked=true}};
 await assert.rejects(collect(runConciergeChat({provider:{chooseTool:async()=>({name:'create_booking',arguments:{}})},tools,messages:[]})));assert.equal(invoked,false);
 const result=await collect(runConciergeChat({provider:{chooseTool:async()=>null},tools,messages:[]}));assert.equal(result.at(-1).type,'done');assert.ok(!result.some(e=>e.type==='cards'));
});
test('NDJSON parser rejects oversized and invalid streams',async()=>{
 await assert.rejects(collect(readNdjson(stream(['{"a":1}\n']),{maxBytes:2})));
 await assert.rejects(collect(readNdjson(stream(['not JSON']))));
});

test('validated search filters are visible for review before cards; invalid plans never expose filters',async()=>{
 const valid={name:'search_inventory',arguments:{city:'Pune',guests:7,maxPricePaise:75025,amenities:['wifi']}};
 const tools={search_inventory:async()=>({properties:[],complete:true,availabilityChecked:false})};
 const out=await collect(runConciergeChat({provider:{chooseTool:async()=>valid},tools,messages:[]}));
 assert.deepEqual(out.find(e=>e.type==='filters').filters,valid.arguments);
 assert.ok(out.findIndex(e=>e.type==='filters')<out.findIndex(e=>e.type==='cards'));
 const invalid=await collect(runConciergeChat({provider:{chooseTool:async()=>({name:'search_inventory',arguments:{city:'Pune',guests:'7'}})},tools,messages:[]}));
 assert.ok(!invalid.some(e=>e.type==='filters'||e.type==='cards'));
});
