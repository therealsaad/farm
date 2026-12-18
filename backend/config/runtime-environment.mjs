export const TEST_FLAGS=Object.freeze(['FUNFARM_ENABLE_TEST_PAYMENTS','FUNFARM_ENABLE_TEST_WEBHOOKS','FUNFARM_ENABLE_TEST_SETTLEMENT','FUNFARM_ENABLE_TEST_CHECKOUT','FUNFARM_ENABLE_TEST_OPERATIONS','FUNFARM_ENABLE_OWNER_ONBOARDING','FUNFARM_ENABLE_OWNER_PROPERTIES','FUNFARM_ENABLE_PROPERTY_MEDIA','FUNFARM_ENABLE_PROPERTY_DISCOVERY','FUNFARM_ENABLE_CONCIERGE_LLM','FUNFARM_ENABLE_N8N_RELAY','FUNFARM_ENABLE_TEST_WORKFLOWS','FUNFARM_ENABLE_TEST_SCHEDULER','FUNFARM_ENABLE_BUSINESS_AUTOMATION']);
export function readRuntimeEnvironment(env){
 const mode=env.NODE_ENV||'development';if(!['development','test','production'].includes(mode))throw Error('Invalid NODE_ENV');
 for(const flag of [...TEST_FLAGS,'FUNFARM_ENABLE_EXTERNAL_DISCOVERY'])if(env[flag]!==undefined&&!['true','false',''].includes(env[flag]))throw Error('Invalid boolean flag');
 const releaseMode=env.FUNFARM_RELEASE_MODE||'';
 if(mode==='production'){
  if(releaseMode!=='preview')throw Error('Production requires explicit preview release mode');
  let uri;try{uri=new URL(env.MONGODB_URI)}catch{throw Error('Production database URI required')}
  if(uri.protocol!=='mongodb+srv:'||!uri.username||!uri.password||!uri.hostname.endsWith('.mongodb.net')||uri.pathname!=='/funfarm_v2'||[...uri.searchParams].some(([k,v])=>['tls','ssl'].includes(k.toLowerCase())&&v.toLowerCase()!=='true'||['tlsinsecure','tlsallowinvalidcertificates','tlsallowinvalidhostnames'].includes(k.toLowerCase())&&v.toLowerCase()!=='false'))throw Error('Production requires a dedicated TLS Atlas database');
  if(env.FUNFARM_SHOWCASE_SEED==='YES'||env.FUNFARM_ENABLE_EXTERNAL_DISCOVERY==='true')throw Error('Preview must not enable synthetic seed or external discovery');
 }else if(releaseMode)throw Error('Release mode requires production');
 const sandbox=TEST_FLAGS.some(key=>env[key]==='true');
 if(sandbox&&(mode!=='test'||env.MONGODB_URI!=='mongodb://127.0.0.1:27017/?replicaSet=rs0'))throw Error('Sandbox flags require isolated test runtime');
 const raw=env.FRONTEND_URL||(mode==='production'?null:'http://localhost:3000');let url;try{url=new URL(raw)}catch{throw Error('Invalid FRONTEND_URL')}
 if(!['http:','https:'].includes(url.protocol)||url.username||url.password||url.pathname!=='/'||url.search||url.hash||mode==='production'&&url.protocol!=='https:')throw Error('Configure a valid frontend origin');
 const port=env.PORT===undefined||env.PORT===''?5000:Number(env.PORT);if(!Number.isSafeInteger(port)||port<1||port>65535)throw Error('Invalid PORT');
 return {releaseMode,production:mode==='production',frontendOrigin:url.origin,port,host:sandbox?'127.0.0.1':'0.0.0.0'};
}
