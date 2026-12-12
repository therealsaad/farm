// Shared bounded streaming parser for the local model and browser transport.
export async function* readNdjson(body,{maxBytes=262144,signal}={}){
 if(!body)throw Error('Missing stream');
 const reader=body.getReader(),decoder=new TextDecoder('utf-8',{fatal:true});
 let buffer='',bytes=0;
 try{
  while(true){
   signal?.throwIfAborted();
   const {done,value}=await reader.read();
   if(done)break;
   bytes+=value.byteLength;if(bytes>maxBytes)throw Error('Stream limit exceeded');
   buffer+=decoder.decode(value,{stream:true});
   let i;while((i=buffer.indexOf('\n'))!==-1){const line=buffer.slice(0,i).trim();buffer=buffer.slice(i+1);if(line)yield JSON.parse(line);}
  }
  buffer+=decoder.decode();if(buffer.trim())yield JSON.parse(buffer);
 }finally{try{await reader.cancel()}catch{}reader.releaseLock()}
}
