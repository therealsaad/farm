import {assertTestOrderMode,createTestPaymentOrder,readTestPaymentOrder} from '../services/test-payment-orders.mjs';
import {WEBHOOK_PATH,MAX_WEBHOOK_BYTES,validateTestWebhookSecret,verifyTestWebhook} from '../providers/payments/test-webhook.mjs';
import {assertOwnerOnboardingMode,readOwnerApplication,submitOwnerApplication,listOwnerApplications,reviewOwnerApplication} from '../services/owner-onboarding.mjs';
import {receiveWorkflow,validateReceiverKey,receiverAuthorized,createSupport,workflowInbox} from '../services/test-workflow-delivery.mjs';
export function validateAppConfig({client,db,frontendOrigin,secureCookies=true,enableTestPayments=false,testWebhookSecret=null,enableTestSettlement=false,enableTestCheckout=false,enableTestOperations=false,enableOwnerOnboarding=false,enableOwnerProperties=false,enablePropertyMedia=false,enablePropertyDiscovery=false,conciergeModel=null,conciergePlanner='native',externalPlaces=null,workflowReceiverKey=null,schedulerKey=null,schedulerRelayKey=null,enableBusinessAutomation=false,businessModel=null}){
 if(db.databaseName!=='funfarm_v2'||!frontendOrigin)throw Error('Invalid API configuration');
 if(enableTestPayments)assertTestOrderMode();
 if(testWebhookSecret!==null){if(!enableTestPayments)throw Error('Enable isolated test payments before test webhooks');validateTestWebhookSecret(testWebhookSecret);}
 if(enableTestSettlement&&(!enableTestPayments||testWebhookSecret===null||!client))throw Error('Test settlement requires isolated test payments, webhook secret and database client');
 if(enableTestCheckout&&!enableTestSettlement)throw Error('Test checkout requires test settlement');
 if(enableTestOperations&&!enableTestCheckout)throw Error('Test operations require test checkout');
 if(enableOwnerOnboarding){assertOwnerOnboardingMode();if(!client)throw Error('Owner onboarding requires database client');}
 if(enableOwnerProperties&&!enableOwnerOnboarding)throw Error('Owner properties require isolated owner onboarding');
 if(enablePropertyMedia&&!enableOwnerProperties)throw Error('Property media requires isolated owner properties');
 if(enablePropertyDiscovery&&!enablePropertyMedia)throw Error('Property discovery requires isolated property media');
 if(conciergeModel)assertTestOrderMode();
 if(workflowReceiverKey!==null){assertTestOrderMode();validateReceiverKey(workflowReceiverKey);if(!client)throw Error('Workflow receiver requires database client');}
 if(schedulerKey!==null){assertTestOrderMode();validateReceiverKey(schedulerKey);validateReceiverKey(schedulerRelayKey);if(!workflowReceiverKey||schedulerKey===workflowReceiverKey||schedulerKey===schedulerRelayKey||workflowReceiverKey===schedulerRelayKey)throw Error('Separate scheduler, receiver and relay credentials required');}
 if(enableBusinessAutomation){assertTestOrderMode();if(schedulerKey===null)throw Error('Business automation requires isolated n8n scheduler');}
 if(businessModel&&(!enableBusinessAutomation||!conciergeModel||typeof businessModel.select!=='function'))throw Error('Business AI requires isolated automation and local concierge');
 return {client,db,frontendOrigin,secureCookies,enableTestPayments,testWebhookSecret,enableTestSettlement,enableTestCheckout,enableTestOperations,enableOwnerOnboarding,enableOwnerProperties,enablePropertyMedia,enablePropertyDiscovery,conciergeModel,conciergePlanner,externalPlaces,workflowReceiverKey,schedulerKey,schedulerRelayKey,enableBusinessAutomation,businessModel};
}
