import {mkdir,writeFile} from 'node:fs/promises';
import {randomBytes} from 'node:crypto';
if(process.argv.length!==3||process.argv[2]!=='--local-demo')throw Error('Explicit --local-demo required');
const secret=()=>randomBytes(32).toString('hex');
const config={NODE_ENV:'test',MONGODB_URI:'mongodb://127.0.0.1:27017/?replicaSet=rs0',FRONTEND_URL:'http://localhost:3000',PORT:'5000',FUNFARM_SHOWCASE_SEED:'YES',FUNFARM_ENABLE_TEST_PAYMENTS:'true',FUNFARM_ENABLE_TEST_WEBHOOKS:'true',FUNFARM_TEST_WEBHOOK_SECRET:secret(),FUNFARM_ENABLE_TEST_SETTLEMENT:'true',FUNFARM_ENABLE_TEST_CHECKOUT:'true',FUNFARM_ENABLE_TEST_OPERATIONS:'true',FUNFARM_ENABLE_OWNER_ONBOARDING:'true',FUNFARM_ENABLE_OWNER_PROPERTIES:'true',FUNFARM_ENABLE_PROPERTY_MEDIA:'true',FUNFARM_ENABLE_PROPERTY_DISCOVERY:'true',FUNFARM_ENABLE_CONCIERGE_LLM:'true',FUNFARM_OLLAMA_MODEL:'qwen2.5:3b',FUNFARM_CONCIERGE_PLANNER:'structured',FUNFARM_ENABLE_EXTERNAL_DISCOVERY:'false',FUNFARM_ENABLE_TEST_WORKFLOWS:'true',FUNFARM_N8N_RECEIVER_KEY:secret(),FUNFARM_ENABLE_N8N_RELAY:'true',FUNFARM_N8N_RELAY_KEY:secret(),FUNFARM_ENABLE_TEST_SCHEDULER:'true',FUNFARM_N8N_SCHEDULER_KEY:secret(),SHOWCASE_GUEST_PASSWORD:secret(),SHOWCASE_OWNER_PASSWORD:secret(),SHOWCASE_ADMIN_PASSWORD:secret()};
await mkdir('.showcase',{recursive:true,mode:0o700});
await writeFile('.showcase/local.env',Object.entries(config).map(([k,v])=>k+'='+v).join('\n')+'\n',{flag:'wx',mode:0o600});
console.log('Created ignored .showcase/local.env; never share this file. Existing config is never overwritten.');
