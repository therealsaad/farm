// Coalesce probes and bound latency; never expose private diagnostics.
export function createReadiness({db,runtime,clock=Date.now,timeoutMs=2000,cacheMs=1000}){
 let cached=null,inFlight=null;
 return {async check(){
  if(runtime.draining)return false;
  if(cached&&clock()-cached.at<cacheMs)return cached.ready;
  if(!inFlight)inFlight=(async()=>{let timer;try{
   const result=await Promise.race([Promise.resolve().then(()=>db.command({ping:1},{timeoutMS:timeoutMs})),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Probe timeout')),timeoutMs)})]);return result?.ok===1;
  }catch{return false}finally{clearTimeout(timer)}})().then(ready=>{cached={ready,at:clock()};return ready}).finally(()=>{inFlight=null});
  return (await inFlight)&&!runtime.draining;
 }};
}
