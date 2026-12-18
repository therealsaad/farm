import {performance} from 'node:perf_hooks';
import {setTimeout as sleep} from 'node:timers/promises';
if(process.env.CI!=='true'||process.argv.slice(2).join(' ')!=='--fresh-ci')throw Error('Fresh isolated CI only');
const origin='http://127.0.0.1:5000',workers=8,perWorker=40,latencies=[];
let errors=0;
await Promise.all(Array.from({length:workers},async(_,worker)=>{
 for(let i=0;i<perWorker;i++){
  const start=performance.now(),path=(worker+i)%2===0?'/api/health/ready':'/api/properties';
  try{
   const res=await fetch(origin+path,{signal:AbortSignal.timeout(5000),redirect:'error'});
   const body=await res.json();if(!res.ok||body?.success!==true||(path==='/api/properties'&&(!Array.isArray(body.properties)||body.properties.length!==3)))errors++;
  }catch{errors++}finally{latencies.push(performance.now()-start)}
  await sleep(200);
 }
}));
latencies.sort((a,b)=>a-b);
const p95=Math.round(latencies[Math.ceil(latencies.length*.95)-1]),summary={requests:latencies.length,concurrency:workers,errors,p95Ms:p95};
console.log(JSON.stringify(summary));
if(errors!==0||p95>2000)throw Error('Isolated HTTP readiness load gate failed');
