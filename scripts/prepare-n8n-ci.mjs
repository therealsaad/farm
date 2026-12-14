// Generate ephemeral import files solely for a fresh disposable CI n8n instance.
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
if(process.env.CI!=='true'||process.env.NODE_ENV!=='test'||process.env.MONGODB_URI!=='mongodb://127.0.0.1:27017/?replicaSet=rs0'||process.env.FUNFARM_SHOWCASE_SEED!=='YES'||process.argv.slice(2).join(' ')!=='--fresh-ci')throw Error('Disposable CI only');
const defs=[['relay','x-funfarm-relay-key','FUNFARM_N8N_RELAY_KEY'],['receiver','x-funfarm-receiver-key','FUNFARM_N8N_RECEIVER_KEY'],['scheduler','x-funfarm-scheduler-key','FUNFARM_N8N_SCHEDULER_KEY']];
const keys=defs.map(d=>process.env[d[2]]);
if(keys.some(k=>typeof k!=='string'||!/^[a-f0-9]{64}$/i.test(k))||new Set(keys).size!==3)throw Error('Distinct local credentials required');
const credentials=defs.map(([kind,header],i)=>({id:'ffci'+kind+'0000000000',name:'FunFarm CI '+kind,type:'httpHeaderAuth',data:{name:header,value:keys[i]},createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()}));
const credential=i=>({httpHeaderAuth:{id:credentials[i].id,name:credentials[i].name}});
const read=async name=>JSON.parse(await readFile(new URL('../automation/workflows/'+name+'.json',import.meta.url),'utf8'));
const router=await read('showcase-event-router'),scheduler=await read('showcase-scheduler');
function bind(workflow,name,index){const n=workflow.nodes.find(n=>n.name===name);if(!n)throw Error('Workflow node missing');n.credentials=credential(index)}
bind(router,'Authenticated booking event',0);bind(router,'Persist deduplicated outputs',1);bind(scheduler,'Run bounded scheduler',2);
for(const [w,id] of [[router,'ffciRouter000001'],[scheduler,'ffciSchedule0001']]){w.id=id;w.versionId=randomUUID();w.active=false;w.settings={...w.settings,saveDataSuccessExecution:'none',saveDataErrorExecution:'none',saveManualExecutions:false}}
await mkdir('.showcase/n8n-ci',{mode:0o700});
for(const [name,data] of [['credentials',credentials],['router',router],['scheduler',scheduler]])await writeFile('.showcase/n8n-ci/'+name+'.json',JSON.stringify(data),{mode:0o600,flag:'wx'});
console.log('Prepared ephemeral n8n imports; credentials not printed.');
