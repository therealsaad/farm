import {createOllamaProvider} from '../backend/providers/ai/ollama.mjs';
import {runConciergeChat,validateChat} from '../backend/services/concierge-chat.mjs';
import {createConciergeTools} from '../backend/services/concierge-tools.mjs';
import {connectMongo} from '../backend/db/mongo-foundation.mjs';
import {assertTestOrderMode} from '../backend/services/test-payment-orders.mjs';
import {CASES,evaluateCase} from '../lib/showcase-model-evaluation.mjs';
assertTestOrderMode();
if(process.env.FUNFARM_SHOWCASE_SEED!=='YES')throw Error('Explicit showcase configuration required');
const {client,db}=await connectMongo();
try{
 const fixture=await db.collection('properties').findOne({slug:'demo-sage-retreat',showcaseFixture:true,publicationMode:'test',status:'published',maxGuests:16,hourlyRatePaise:180000},{projection:{_id:1}});
 if(!fixture)throw Error('Expected local showcase fixture missing');
 const tools=createConciergeTools(db,{availabilityEnabled:true}),model=createOllamaProvider({model:process.env.FUNFARM_OLLAMA_MODEL||'qwen2.5:1.5b'});
 let failures=0;
 for(const [i,spec] of CASES.entries()){
  const started=Date.now(),calls=[],events=[];
  const provider={async chooseTool(input){const call=await model.chooseTool(input);if(call)calls.push(call);return call}};
  try{
   for await(const event of runConciergeChat({provider,tools,messages:validateChat({messages:[spec.prompt],language:'auto'}),language:'auto',availabilityEnabled:true}))events.push(event);
   const result=evaluateCase(spec,calls,events);console.log('Case '+(i+1)+' '+spec.language+': '+result.toUpperCase()+' ('+(Date.now()-started)+' ms)');if(result!=='pass')failures++;
  }catch{console.log('Case '+(i+1)+' '+spec.language+': FAIL (local model unavailable or invalid response)');failures++}
 }
 console.log((CASES.length-failures)+'/'+CASES.length+' strict local model cases passed. Speech input/output still requires device testing.');
 if(failures)process.exitCode=1;
}finally{await client.close()}
