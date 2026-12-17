// Constrained loopback-only inference. The model chooses a server-defined enum;
// it cannot emit executable actions, URLs, arbitrary copy or private records.
export function createBusinessDecisionProvider({model='qwen2.5:1.5b',fetchImpl=fetch}={}){
 if(!/^[a-zA-Z0-9][a-zA-Z0-9._-]*:[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(model)||model.includes('cloud'))throw Error('Configure a local model tag');
 return Object.freeze({async select({instruction,input,choices,signal}){
  const deadline=AbortSignal.any([signal??new AbortController().signal,AbortSignal.timeout(90000)]);
  const response=await fetchImpl('http://127.0.0.1:11434/api/chat',{method:'POST',redirect:'error',headers:{'Content-Type':'application/json'},body:JSON.stringify({model,messages:[{role:'system',content:instruction+' Return exactly one JSON object with the choice field; never invent a choice.'},{role:'user',content:input}],format:{type:'object',properties:{choice:{type:'string',enum:choices}},required:['choice'],additionalProperties:false},stream:false,keep_alive:'5m',options:{temperature:0,num_ctx:2048,num_predict:64}}),signal:deadline});
  if(!response.ok)throw Error('Local model unavailable');
  const reader=response.body?.getReader();if(!reader)throw Error('Missing model response');
  const decoder=new TextDecoder();let raw='',bytes=0;
  try{for(;;){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>32768)throw Error('Oversized model response');raw+=decoder.decode(value,{stream:true})}raw+=decoder.decode()}finally{await reader.cancel().catch(()=>{});reader.releaseLock()}
  deadline.throwIfAborted();
  const part=JSON.parse(raw);
  if(part.done!==true||part.error||typeof part.message?.content!=='string'||part.message.content.length>512)throw Error('Incomplete model response');
  const result=JSON.parse(part.message.content);
  if(!result||typeof result!=='object'||Array.isArray(result)||Object.keys(result).length!==1||!Object.hasOwn(result,'choice')||!choices.includes(result.choice))throw Error('Invalid model decision');
  return result.choice;
 }});
}
