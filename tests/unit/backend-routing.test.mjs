import test from 'node:test';
import assert from 'node:assert/strict';
import {createApp} from '../../backend/app.mjs';
import {WEBHOOK_PATH} from '../../backend/providers/payments/test-webhook.mjs';
import {LOCAL_TEST_URI} from '../../backend/services/test-payment-orders.mjs';
const expected=[["post",'/internal/test-workflows/receive'],
 ["post",'/internal/test-workflows/tick'],
 ["post",WEBHOOK_PATH],
 ["get",'/api/health'],
 ["get",'/api/health/live'],
 ["get",'/api/health/ready'],
 ["post",'/api/auth/register'],
 ["post",'/api/auth/login'],
 ["get",'/api/auth/verify'],
 ["post",'/api/auth/logout'],
 ["get",'/api/profile'],
 ["patch",'/api/profile'],
 ["get",'/api/properties'],
 ["get",'/api/properties/:slug'],
 ["get",'/api/properties/:slug/availability'],
 ["get",'/api/public-property-photos/:mediaId/:variant'],
 ["get",'/api/external-discovery/capabilities'],
 ["post",'/api/external-discovery/search'],
 ["post",'/api/external-discovery/photo'],
 ["get",'/api/concierge/capabilities'],
 ["post",'/api/concierge/tools/:tool'],
 ["post",'/api/concierge/chat'],
 ["post",'/api/reservations/hold'],
 ["get",'/api/reservations'],
 ["post",'/api/test/payments/orders'],
 ["get",'/api/test/payments/orders/:orderId'],
 ["get",'/api/payment-capabilities'],
 ["get",'/api/test/payments/checkout/:reservationId'],
 ["post",'/api/test/payments/orders/:orderId/simulate'],
 ["post",'/api/test/payments/cancellations/:reservationId'],
 ["get",'/api/test/payments/admin'],
 ["post",'/api/test/payments/admin/:orderId/resolve'],
 ["get",'/api/owner-onboarding/capabilities'],
 ["get",'/api/owner-onboarding/application'],
 ["post",'/api/owner-onboarding/application'],
 ["get",'/api/owner-onboarding/reviews'],
 ["post",'/api/owner-onboarding/reviews/:applicationId'],
 ["get",'/api/owner-properties/capabilities'],
 ["get",'/api/owner-properties'],
 ["get",'/api/owner-properties/:propertyId'],
 ["post",'/api/owner-properties'],
 ["patch",'/api/owner-properties/:propertyId'],
 ["delete",'/api/owner-properties/:propertyId'],
 ["get",'/api/property-media/capabilities'],
 ["get",'/api/property-media/properties/:propertyId'],
 ["post",'/api/property-media/properties/:propertyId'],
 ["get",'/api/property-media/images/:mediaId/:variant'],
 ["get",'/api/property-media/reviews'],
 ["post",'/api/property-media/reviews/:mediaId'],
 ["get",'/api/property-publication/capabilities'],
 ["get",'/api/property-publication/owner/:propertyId'],
 ["post",'/api/property-publication/owner/:propertyId'],
 ["get",'/api/property-publication/reviews'],
 ["post",'/api/property-publication/reviews/:propertyId'],
 ["get",'/api/workflows/capabilities'],
 ["get",'/api/workflows/inbox'],
 ["get",'/api/workflows/platform'],
 ["post",'/api/workflows/support'],
 ["get",'/api/dashboard/analytics'],
 ["get",'/api/dashboard/automation'],
 ["get",'/api/management'],
 ["get",'/api/dashboard/runtime']];
function routes(app){return app.router.stack.flatMap(layer=>layer.handle?.stack??[layer]).filter(l=>l.route).flatMap(l=>Object.keys(l.route.methods).map(method=>[method,l.route.path]));}
const db={databaseName:'funfarm_v2',collection:()=>({}),command:async()=>({ok:1})};
test('all baseline and runtime route method/path pairs remain in their original order; disabled features remain unmounted',()=>{
 const oldEnv=process.env.NODE_ENV,oldUri=process.env.MONGODB_URI;process.env.NODE_ENV='test';process.env.MONGODB_URI=LOCAL_TEST_URI;
 try{const config={db,client:{},frontendOrigin:'http://localhost:3000',secureCookies:false};
 const enabled=createApp({...config,enableTestPayments:true,testWebhookSecret:'1'.repeat(64),enableTestSettlement:true,enableTestCheckout:true,enableTestOperations:true,enableOwnerOnboarding:true,enableOwnerProperties:true,enablePropertyMedia:true,enablePropertyDiscovery:true,conciergeModel:{},externalPlaces:{},workflowReceiverKey:'2'.repeat(64),schedulerKey:'3'.repeat(64),schedulerRelayKey:'4'.repeat(64)});
 assert.deepEqual(routes(enabled),expected);
 const disabled=routes(createApp(config));assert.ok(disabled.some(([m,p])=>m==='get'&&p==='/api/health'));for(const [,p] of disabled)assert.ok(!p.startsWith('/internal/')&&!p.startsWith('/api/test/payments/')&&p!=='/api/concierge/chat'&&p!==WEBHOOK_PATH);
 assert.throws(()=>createApp({...config,enableTestCheckout:true}),/settlement/);
 const business=createApp({...config,conciergeModel:{},workflowReceiverKey:'2'.repeat(64),schedulerKey:'3'.repeat(64),schedulerRelayKey:'4'.repeat(64),enableBusinessAutomation:true});
 const businessRoutes=routes(business);
 for(const [method,path] of [['get','/api/business/control'],['post','/api/business/control/acknowledge'],['get','/api/business/concierge/history'],['delete','/api/business/concierge/history'],['post','/api/business/concierge/remember']]){
  assert.ok(businessRoutes.some(([m,p])=>m===method&&p===path));assert.ok(!disabled.some(([m,p])=>m===method&&p===path));
 }

 }finally{if(oldEnv===undefined)delete process.env.NODE_ENV;else process.env.NODE_ENV=oldEnv;if(oldUri===undefined)delete process.env.MONGODB_URI;else process.env.MONGODB_URI=oldUri;}
});
