import {readNdjson} from '../../../lib/ndjson.mjs';
// Fixed loopback destination, never supplied by a customer or model. No cloud proxy.
export function createOllamaProvider({model='qwen2.5:1.5b',fetchImpl=fetch}={}){
 if(!/^[a-zA-Z0-9][a-zA-Z0-9._-]*:[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(model)||model.includes('cloud'))throw Error('Configure a local model tag');
 return Object.freeze({async chooseTool({messages,tools,signal,onTiming}){
  const deadline=AbortSignal.any([signal??new AbortController().signal,AbortSignal.timeout(90000)]);
  const response=await fetchImpl('http://127.0.0.1:11434/api/chat',{method:'POST',redirect:'error',headers:{'Content-Type':'application/json'},body:JSON.stringify({model,messages,tools,stream:true,...(model==='qwen3:4b'?{think:false}:{}),keep_alive:'5m',options:{temperature:0,num_predict:512,num_ctx:4096}}),signal:deadline});
  if(!response.ok)throw Error('Local model unavailable');
  const calls=[];let done=false;
  for await(const part of readNdjson(response.body,{signal:deadline})){
   if(part.error)throw Error('Local model failed');
   if(part.message?.tool_calls!==undefined){
    if(!Array.isArray(part.message.tool_calls))throw Error('Malformed model tool call');
    calls.push(...part.message.tool_calls);if(calls.length>1)throw Error('Multiple tool calls not supported');
   }
   // Discard free-form model text/thinking. Facts and visible text are server-grounded.
   if(part.done===true){done=true;if(typeof onTiming==='function'){const timing={};for(const key of ['total_duration','load_duration','prompt_eval_duration','eval_duration','prompt_eval_count','eval_count']){const value=part[key];if(Number.isFinite(value)&&value>=0)timing[key.endsWith('_duration')?key.replace('_duration','Ms'):key]=key.endsWith('_duration')?Math.round(value/1e6):Math.round(value)}onTiming(timing)}break;}
  }
  if(!done)throw Error('Incomplete model stream');
  return calls[0]?.function??null;
 }});
}
