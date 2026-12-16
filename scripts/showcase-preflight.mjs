// Read-only local readiness probe. Never prints credentials, response bodies or personal data.
import {assertTestOrderMode} from '../backend/services/test-payment-orders.mjs';
assertTestOrderMode();
if(process.env.FUNFARM_SHOWCASE_SEED!=='YES')throw Error('Explicit local showcase configuration required');
const args=process.argv.slice(2);
if(args.length>1||args.length===1&&args[0]!=='--core-only')throw Error('Unsupported arguments');
const coreOnly=args.includes('--core-only'),base='http://127.0.0.1:3000/api/funfarm';
let failed=0;
async function check(name,fn){try{if(!await fn())throw Error('Check failed');console.log('PASS '+name)}catch{failed++;console.log('FAIL '+name)}}
const get=url=>fetch(url,{redirect:'error',signal:AbortSignal.timeout(8000),headers:{accept:'application/json'}});
async function json(url){const r=await get(url);if(!r.ok)throw Error('HTTP unavailable');return r.json()}
await check('Direct backend and MongoDB ping',async()=> (await json('http://127.0.0.1:5000/api/health')).success===true);
await check('Frontend same-origin API proxy',async()=> (await json(base+'/health')).success===true);
let property;
await check('Synthetic Nashik inventory and price',async()=>{const r=await json(base+'/properties?city=Nashik&guests=12&maxPricePaise=200000&amenities=pool');property=r.properties?.find(p=>p.slug==='demo-sage-retreat');return property?.publicationMode==='test'&&property.hourlyRatePaise===180000&&property.maxGuests===16});
await check('Approved synthetic gallery asset',async()=>{const p=(await json(base+'/properties/demo-sage-retreat')).property;const id=p?.photos?.[0]?.id;if(typeof id!=='string'||!/^[a-f0-9]{24}$/i.test(id))return false;const r=await get(base+'/public-property-photos/'+id+'/thumbnail');return r.ok&&r.headers.get('content-type')?.includes('image/webp')&&(await r.arrayBuffer()).byteLength>0});
await check('Availability and exact four-hour sandbox quote',async()=>{const date=new Date(Date.now()+19800000+2*86400000).toISOString().slice(0,10),r=await json(base+'/properties/demo-sage-retreat/availability?date='+date+'&hours=4&guests=12');return r.date===date&&r.hours===4&&r.guests===12&&r.quotedPaise===720000&&Array.isArray(r.slots)&&r.slots.length===24});
if(coreOnly)console.log('SKIP Ollama and n8n: core-only CI mode');else{
 const planner=process.env.FUNFARM_CONCIERGE_PLANNER||'native';console.log('Configured local planner: '+(['native','structured'].includes(planner)?planner:'invalid'));
 await check('Valid local planner configuration',async()=>['native','structured'].includes(planner));
 await check('Local Ollama model installed',async()=>{const model=process.env.FUNFARM_OLLAMA_MODEL||'qwen2.5:1.5b',r=await json('http://127.0.0.1:11434/api/tags');return Array.isArray(r.models)&&r.models.some(m=>m.name===model||m.model===model)});
 await check('Local n8n health endpoint reachable',async()=>{const r=await get('http://127.0.0.1:5678/healthz');return r.ok});
}
console.log('NOT VERIFIED: actual model inference, speech hardware, n8n workflow execution, full recording.');
if(failed)process.exitCode=1;
