import {AMENITIES,PROPERTY_TYPES,rupeesToPaise} from '../../../lib/property-fields.mjs';
import {canonicalCatalogCity,normalizeCatalogLanguage} from '../../../lib/catalog-language.mjs';
import {validateSearch} from '../../services/concierge-contract.mjs';
const nullable=schema=>({anyOf:[schema,{type:'null'}]});
const fields={intent:{type:'string',enum:['search','clarify']},city:nullable({type:'string'}),guests:nullable({type:'integer'}),hourlyBudgetInr:nullable({type:'number'}),propertyType:nullable({type:'string',enum:PROPERTY_TYPES}),amenities:{type:'array',items:{type:'string',enum:AMENITIES}}};
export const SEARCH_FORMAT={type:'object',properties:fields,required:Object.keys(fields),additionalProperties:false};
const fail=()=>{throw Error('Invalid constrained search plan')};
export function decodeSearchPlan(raw){
 if(!raw||typeof raw!=='object'||Array.isArray(raw)||Object.keys(raw).length!==Object.keys(fields).length||Object.keys(fields).some(k=>!Object.hasOwn(raw,k)))fail();
 if(raw.intent==='clarify')return null;
 if(raw.intent!=='search'||!Array.isArray(raw.amenities))fail();
 const args={};
 if(raw.city!==null){if(typeof raw.city!=='string')fail();args.city=canonicalCatalogCity(raw.city);}
 if(raw.guests!==null)args.guests=raw.guests;
 if(raw.hourlyBudgetInr!==null){if(typeof raw.hourlyBudgetInr!=='number'||!Number.isFinite(raw.hourlyBudgetInr))fail();const paise=rupeesToPaise(String(raw.hourlyBudgetInr));if(paise===null)fail();args.maxPricePaise=paise;}
 if(raw.propertyType!==null)args.type=raw.propertyType;
 if(raw.amenities.length)args.amenities=raw.amenities;
 validateSearch(args);
 return Object.keys(args).length?{name:'search_inventory',arguments:args}:null;
}
// Experimental inventory-only model adapter. Never activated by default. No native tool
// output, database credentials, private data, or model-written facts are exposed.
export function createStructuredSearchProvider({model='qwen2.5:1.5b',fetchImpl=fetch}={}){
 if(!/^[a-zA-Z0-9][a-zA-Z0-9._-]*:[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(model)||model.includes('cloud'))throw Error('Configure a local model tag');
 return Object.freeze({async chooseTool({messages,signal,onTiming}){
  const users=messages.filter(m=>m.role==='user').map(m=>({role:'user',content:normalizeCatalogLanguage(m.content)}));
  const prompt='Extract explicitly requested property search filters in English catalog terms from the customer messages. Interpret English, Hindi, Marathi and Hinglish, including mixed-language catalog glossary substitutions. Preserve explicitly requested amenities. Output JSON only. Use null for unknown city, guests, hourlyBudgetInr or propertyType; amenities is an array of requested amenities. Preserve numbers. Hourly budget stays in rupees, NOT paise. Normalize city spelling only when known. For exact slug lookup, dates, durations, total budget, payments, bookings, unrelated requests, ambiguous constraints or unsupported filters choose clarify. Do not guess. The newest customer request overrides older preferences. Example: villa in Pune for 7 people, wifi, at most 750 rupees per hour => {"intent":"search","city":"Pune","guests":7,"hourlyBudgetInr":750,"propertyType":"villa","amenities":["wifi"]}.';
  const deadline=AbortSignal.any([signal??new AbortController().signal,AbortSignal.timeout(90000)]);
  const response=await fetchImpl('http://127.0.0.1:11434/api/chat',{method:'POST',redirect:'error',headers:{'Content-Type':'application/json'},body:JSON.stringify({model,messages:[{role:'system',content:prompt},...users],format:SEARCH_FORMAT,stream:false,keep_alive:'5m',options:{temperature:0,num_ctx:4096,num_predict:192}}),signal:deadline});
  if(!response.ok)throw Error('Local model unavailable');
  const reader=response.body?.getReader();if(!reader)throw Error('Missing local model response');let raw='',bytes=0;const decoder=new TextDecoder();
  try{for(;;){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>65536)throw Error('Oversized local model response');raw+=decoder.decode(value,{stream:true})}raw+=decoder.decode()}finally{await reader.cancel().catch(()=>{});reader.releaseLock()}
  deadline.throwIfAborted();
  const part=JSON.parse(raw);if(part.done!==true||part.error||typeof part.message?.content!=='string'||part.message.content.length>4096)throw Error('Invalid local model response');
  if(typeof onTiming==='function'){const timing={};for(const k of ['total_duration','load_duration','prompt_eval_duration','eval_duration','prompt_eval_count','eval_count']){const v=part[k];if(Number.isFinite(v)&&v>=0)timing[k.endsWith('_duration')?k.replace('_duration','Ms'):k]=k.endsWith('_duration')?Math.round(v/1e6):Math.round(v)}onTiming(timing)}
  return decodeSearchPlan(JSON.parse(part.message.content));
 }});
}
