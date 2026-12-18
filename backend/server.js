import dotenv from 'dotenv';
import {fileURLToPath} from 'node:url';
import {connectMongo} from './db/mongo-foundation.mjs';
import {createApp} from './app.mjs';
import {readRuntimeEnvironment} from './config/runtime-environment.mjs';
import {assertPreviewDatabase} from './runtime/preview-release.mjs';
import {configureHttpServer,createShutdown} from './runtime/lifecycle.mjs';
dotenv.config({path:fileURLToPath(new URL('./.env',import.meta.url))});
dotenv.config();
let client;
try{
 const {releaseMode,production,frontendOrigin,port,host}=readRuntimeEnvironment(process.env);
 const enableTestPayments=process.env.FUNFARM_ENABLE_TEST_PAYMENTS==='true';
 if(enableTestPayments){const {assertTestOrderMode}=await import('./services/test-payment-orders.mjs');assertTestOrderMode();}
 const enableTestWebhooks=process.env.FUNFARM_ENABLE_TEST_WEBHOOKS==='true';
 const testWebhookSecret=enableTestWebhooks?(process.env.FUNFARM_TEST_WEBHOOK_SECRET||''):null;
 if(enableTestWebhooks){
  if(!enableTestPayments)throw Error('Test payments must be enabled');
  const {validateTestWebhookSecret}=await import('./providers/payments/test-webhook.mjs');validateTestWebhookSecret(testWebhookSecret);
 }
 const enableTestSettlement=process.env.FUNFARM_ENABLE_TEST_SETTLEMENT==='true';
 if(enableTestSettlement&&(!enableTestWebhooks||!enableTestPayments))throw Error('Enable isolated test payments and webhooks before settlement');
 const enableTestCheckout=process.env.FUNFARM_ENABLE_TEST_CHECKOUT==='true';
 if(enableTestCheckout&&!enableTestSettlement)throw Error('Enable isolated test settlement first');
 const enableTestOperations=process.env.FUNFARM_ENABLE_TEST_OPERATIONS==='true';
 if(enableTestOperations&&!enableTestCheckout)throw Error('Enable isolated test checkout first');
 const enableOwnerOnboarding=process.env.FUNFARM_ENABLE_OWNER_ONBOARDING==='true';
 if(enableOwnerOnboarding){const {assertOwnerOnboardingMode}=await import('./services/owner-onboarding.mjs');assertOwnerOnboardingMode();}
 const enableOwnerProperties=process.env.FUNFARM_ENABLE_OWNER_PROPERTIES==='true';
 if(enableOwnerProperties&&!enableOwnerOnboarding)throw Error('Enable isolated owner onboarding first');
 const enablePropertyMedia=process.env.FUNFARM_ENABLE_PROPERTY_MEDIA==='true';
 if(enablePropertyMedia&&!enableOwnerProperties)throw Error('Enable isolated owner properties first');
 const enablePropertyDiscovery=process.env.FUNFARM_ENABLE_PROPERTY_DISCOVERY==='true';
 if(enablePropertyDiscovery&&!enablePropertyMedia)throw Error('Enable isolated property media first');
 const enableConcierge=process.env.FUNFARM_ENABLE_CONCIERGE_LLM==='true';
 let conciergeModel=null;
 if(enableConcierge){const {assertTestOrderMode}=await import('./services/test-payment-orders.mjs');assertTestOrderMode();const planner=process.env.FUNFARM_CONCIERGE_PLANNER||'native';if(!['native','structured'].includes(planner))throw Error('Unsupported local planner');const model=process.env.FUNFARM_OLLAMA_MODEL||'qwen2.5:1.5b';if(planner==='structured'){const {createStructuredSearchProvider}=await import('./providers/ai/structured-search.mjs');conciergeModel=createStructuredSearchProvider({model});}else{const {createOllamaProvider}=await import('./providers/ai/ollama.mjs');conciergeModel=createOllamaProvider({model});}}
 let externalPlaces=null;
 if(process.env.FUNFARM_ENABLE_EXTERNAL_DISCOVERY==='true'){const {createGooglePlaces}=await import('./providers/google-places.mjs');externalPlaces=createGooglePlaces({key:process.env.FUNFARM_GOOGLE_PLACES_KEY});}
 const workflowReceiverKey=process.env.FUNFARM_ENABLE_TEST_WORKFLOWS==='true'?(process.env.FUNFARM_N8N_RECEIVER_KEY||''):null;
 if(workflowReceiverKey!==null){const {assertTestOrderMode}=await import('./services/test-payment-orders.mjs');assertTestOrderMode();}
 const schedulerKey=process.env.FUNFARM_ENABLE_TEST_SCHEDULER==='true'?(process.env.FUNFARM_N8N_SCHEDULER_KEY||''):null;
 const schedulerRelayKey=schedulerKey!==null?process.env.FUNFARM_N8N_RELAY_KEY:null;
 if(schedulerKey!==null&&process.env.FUNFARM_ENABLE_N8N_RELAY!=='true')throw Error('Enable local relay before scheduler');
 const enableBusinessAutomation=process.env.FUNFARM_ENABLE_BUSINESS_AUTOMATION==='true';
 const businessModel=enableBusinessAutomation&&enableConcierge?(await import('./providers/ai/business-decisions.mjs')).createBusinessDecisionProvider({model:process.env.FUNFARM_OLLAMA_MODEL||'qwen2.5:1.5b'}):null;
 const connection=await connectMongo();client=connection.client;
 if(releaseMode==='preview')await assertPreviewDatabase(connection.db);
 const app=createApp({...connection,releaseMode,frontendOrigin,secureCookies:production,enableTestPayments,testWebhookSecret,enableTestSettlement,enableTestCheckout,enableTestOperations,enableOwnerOnboarding,enableOwnerProperties,enablePropertyMedia,enablePropertyDiscovery,conciergeModel,conciergePlanner:process.env.FUNFARM_CONCIERGE_PLANNER||'native',externalPlaces,workflowReceiverKey,schedulerKey,schedulerRelayKey,enableBusinessAutomation,businessModel});
 const server=configureHttpServer(app.listen(port,host));
 await new Promise((resolve,reject)=>{server.once('listening',resolve);server.once('error',reject)});console.log('FunFarm API ready');
 const shutdown=createShutdown({server,client,runtime:app.locals.runtime});
 for(const sig of ['SIGINT','SIGTERM'])process.once(sig,()=>{shutdown().then(({forced})=>{console.log(forced?'API forced drain completed':'API drain completed');process.exitCode=0}).catch(()=>{console.error('API drain failed');process.exitCode=1})});
}catch(error){console.error('API startup failed:',error.name);await client?.close();process.exitCode=1;}
