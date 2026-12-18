import {randomUUID} from 'node:crypto';
const bounds=[25,100,250,500,1000,2500,10000,100000];
const histogram=()=>({count:0,total:0,bins:bounds.map(()=>0)});
function observe(h,n){h.count++;h.total+=n;const i=bounds.findIndex(v=>n<=v);if(i>=0)h.bins[i]++}
function summary(h){let count=0;const index=h.bins.findIndex(v=>(count+=v)>=Math.ceil(h.count*.95));return {count:h.count,averageMs:h.count?Math.round(h.total/h.count):null,p95UpperMs:h.count&&index>=0?bounds[index]:null,p95BeyondLastBucket:h.count>0&&index<0}}
export function createRuntime({clock=()=>performance.now(),maxHttp=128}={}){
 if(!Number.isSafeInteger(maxHttp)||maxHttp<1)throw Error('Invalid capacity');
 const started=clock(),http={inFlight:0,peak:0,completed:0,aborted:0,overloadRejected:0,status:{'2xx':0,'3xx':0,'4xx':0,'5xx':0,other:0}},model={active:0,admitted:0,rejected:0,completed:0,failed:0,cancelled:0},hl=histogram(),ml=histogram();let draining=false;
 return Object.freeze({get draining(){return draining},beginDrain(){draining=true},
 beginRequest({probe=false}={}){const start=clock(),allowed=probe||(!draining&&http.inFlight<maxHttp);http.inFlight++;http.peak=Math.max(http.peak,http.inFlight);if(!allowed&&!draining)http.overloadRejected++;let ended=false;return {id:randomUUID(),allowed,finish(status,aborted=false){if(ended)return;ended=true;http.inFlight--;if(aborted){http.aborted++;return}http.completed++;const key=Math.floor(status/100)+'xx';http.status[Object.hasOwn(http.status,key)?key:'other']++;observe(hl,Math.max(0,clock()-start))}}},
 acquireModel(){if(draining||model.active){model.rejected++;return null}model.active=1;model.admitted++;const start=clock();let ended=false;return(outcome='completed')=>{if(ended)return;ended=true;model.active=0;model[['completed','failed','cancelled'].includes(outcome)?outcome:'failed']++;observe(ml,Math.max(0,clock()-start))}},
 snapshot(){return {scope:'single_process',uptimeSeconds:Math.floor(Math.max(0,clock()-started)/1000),draining,http:{...http,status:{...http.status},capacity:maxHttp,latency:summary(hl)},model:{...model,capacity:1,latency:summary(ml)}}}
 });
}
