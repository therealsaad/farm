import {createOllamaProvider} from '../backend/providers/ai/ollama.mjs';
import {runConciergeChat,validateChat} from '../backend/services/concierge-chat.mjs';
import {createConciergeTools} from '../backend/services/concierge-tools.mjs';
import {connectMongo} from '../backend/db/mongo-foundation.mjs';
import {assertTestOrderMode} from '../backend/services/test-payment-orders.mjs';
import {summarizeDurations} from '../lib/voice-diagnostics.mjs';
import {validateSearch} from '../backend/services/concierge-contract.mjs';
import {CASES,evaluateCase} from '../lib/showcase-model-evaluation.mjs';
assertTestOrderMode();
if(process.env.FUNFARM_SHOWCASE_SEED!=='YES')throw Error('Explicit showcase configuration required');
const {client,db}=await connectMongo();
try{
 const fixture=await db.collection('properties').findOne({slug:'demo-sage-retreat',showcaseFixture:true,publicationMode:'test',status:'published',maxGuests:16,hourlyRatePaise:180000},{projection:{_id:1}});
 if(!fixture)throw Error('Expected local showcase fixture missing');
 const tools=createConciergeTools(db,{availabilityEnabled:true}),model=createOllamaProvider({model:process.env.FUNFARM_OLLAMA_MODEL||'qwen2.5:1.5b'});
 let failures=0;const durations=[];
 for(const [i,spec] of CASES.entries()){
  const started=performance.now(),calls=[],events=[];let timing={};
  const provider={async chooseTool(input){const call=await model.chooseTool({...input,onTiming:value=>{timing=value}});if(call)calls.push(call);return call}};
  try{
   for await(const event of runConciergeChat({provider,tools,messages:validateChat({messages:[spec.prompt],language:'auto'}),language:'auto',availabilityEnabled:true}))events.push(event);
   const result=evaluateCase(spec,calls,events),ms=Math.round(performance.now()-started);durations.push(ms);console.log('Case '+(i+1)+' '+spec.language+': '+result.toUpperCase()+' ('+ms+' ms) '+JSON.stringify(timing));if(result!=='pass'){
    failures++;
    const a=calls[0]?.arguments,keys=['q','city','guests','maxPricePaise','maxTotalPaise','type','amenities','slot','cursor'];
    if(a&&typeof a==='object'&&!Array.isArray(a)){
     const shape=Object.fromEntries(keys.filter(k=>Object.hasOwn(a,k)).map(k=>[k,a[k]===null?'null':Array.isArray(a[k])?'array':typeof a[k]]));
     let validation='valid';try{validateSearch(a)}catch(e){validation=['Unexpected tool arguments','Invalid text filter','Invalid numeric filter','Invalid property type','Invalid amenities','Invalid cursor','Choose a valid date and duration','Date outside booking window','Choose an hourly arrival time','Guest filters must agree','Total budget requires a date and duration'].includes(e.message)?e.message:'Rejected arguments'}
     console.log('Synthetic case diagnostics: '+JSON.stringify({shape,unknownFieldCount:Object.keys(a).filter(k=>!keys.includes(k)).length,validation}));
    }else console.log('Synthetic case diagnostics: no structured arguments');
   }
  }catch{console.log('Case '+(i+1)+' '+spec.language+': FAIL (local model unavailable or invalid response)');failures++}
 }
 console.log('Completed case latency (includes failed evaluations): '+JSON.stringify(summarizeDurations(durations)));
 console.log((CASES.length-failures)+'/'+CASES.length+' strict local model cases passed. Speech input/output still requires device testing.');
 if(failures)process.exitCode=1;
}finally{await client.close()}
