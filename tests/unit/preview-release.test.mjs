import test from 'node:test';
import assert from 'node:assert/strict';
import {readRuntimeEnvironment,TEST_FLAGS} from '../../backend/config/runtime-environment.mjs';
import {previewPathAllowed,assertPreviewDatabase} from '../../backend/runtime/preview-release.mjs';
const config={NODE_ENV:'production',FRONTEND_URL:'https://preview.example.invalid',MONGODB_URI:'mongodb+srv://fixture:fixture@cluster.mongodb.net/funfarm_v2',FUNFARM_RELEASE_MODE:'preview'};
test('production fails closed and requires TLS Atlas and explicit preview',()=>{
 assert.equal(readRuntimeEnvironment(config).releaseMode,'preview');
 for(const change of [{FUNFARM_RELEASE_MODE:''},{MONGODB_URI:'mongodb://localhost/funfarm_v2'},{MONGODB_URI:config.MONGODB_URI+'?tls=false'},{MONGODB_URI:config.MONGODB_URI+'?tlsAllowInvalidCertificates=true'},{FRONTEND_URL:'http://preview.example.invalid'},{FUNFARM_SHOWCASE_SEED:'YES'},{FUNFARM_ENABLE_EXTERNAL_DISCOVERY:'true'},...TEST_FLAGS.map(key=>({[key]:'true'}))])assert.throws(()=>readRuntimeEnvironment({...config,...change}));
});
test('exact path and method allowlist excludes private and mutating endpoints',()=>{
 for(const path of ['/api/health','/api/health/live','/api/health/ready','/api/properties']){assert.equal(previewPathAllowed('GET',path),true);assert.equal(previewPathAllowed('HEAD',path),true);assert.equal(previewPathAllowed('POST',path),false)}
 for(const path of ['/api/auth/login','/api/auth/register','/api/reservations/hold','/api/test/payments/orders','/api/business/whatsapp/preview','/internal/test-workflows/tick','/api/dashboard/runtime','/api/properties/demo','/api/health/../profile','/api/properties/'])assert.equal(previewPathAllowed('GET',path),false);
});
test('preview startup rejects synthetic data and missing slug index',async()=>{
 const db=(fixture,indexes)=>({databaseName:'funfarm_v2',collection:()=>({findOne:async()=>fixture,indexes:async()=>indexes})});
 await assert.rejects(()=>assertPreviewDatabase(db({_id:1},[])));
 await assert.rejects(()=>assertPreviewDatabase(db(null,[])));
 await assertPreviewDatabase(db(null,[{unique:true,key:{slug:1}}]));
});

test('frontend preview serves read-only search and keeps transaction redirects',async()=>{
 const prev={...process.env};
 try{
  process.env.FUNFARM_RELEASE_MODE='preview';process.env.FUNFARM_API_ORIGIN='https://api.example.invalid';
  const {default:config}=await import('../../next.config.mjs?preview-test');
  const redirects=await config.redirects();assert.deepEqual(redirects.map(r=>r.source),['/auth/:path*','/booking/:path*','/checkout/:path*','/dashboard/:path*','/owner/:path*','/ai-assistant','/explore-live','/contact','/farmhouse/:path*']);
  assert.ok(redirects.every(r=>r.destination==='/'&&!r.permanent));assert.equal((await config.headers())[0].headers.find(h=>h.key==='X-Robots-Tag').value,'noindex, nofollow');
 }finally{for(const key of ['FUNFARM_RELEASE_MODE','FUNFARM_API_ORIGIN']){if(prev[key]===undefined)delete process.env[key];else process.env[key]=prev[key]}}
});
