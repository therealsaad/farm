import express from 'express';
import {validateAppConfig} from './config/app-config.mjs';
import {createSessionMiddleware} from './middleware/auth.js';
import {createRateLimiter} from './middleware/rate-limit.mjs';
import {installHeaders,installBrowserMiddleware,installErrorHandlers} from './middleware/http.mjs';
import {createInternalWorkflowsRouter} from './routes/internal-workflows.mjs';
import {createPaymentWebhookRouter} from './routes/payment-webhook.mjs';
import {createHealthRouter} from './routes/health.mjs';
import {createAuthRouter} from './routes/auth.js';
import {createPropertiesRouter} from './routes/properties.mjs';
import {createExternalDiscoveryRouter} from './routes/external-discovery.mjs';
import {createConciergeRouter} from './routes/concierge.mjs';
import {createReservationsRouter} from './routes/reservations.mjs';
import {createPaymentsRouter} from './routes/payments.mjs';
import {createOwnerOnboardingRouter} from './routes/owner-onboarding.mjs';
import {createOwnerPropertiesRouter} from './routes/owner-properties.mjs';
import {createPropertyMediaRouter} from './routes/property-media.mjs';
import {createPropertyPublicationRouter} from './routes/property-publication.mjs';
import {createWorkflowsRouter} from './routes/workflows.mjs';
import {createBusinessAutomationRouter} from './routes/business-automation.mjs';
import {createDashboardsRouter} from './routes/dashboards.mjs';

export function createApp(options){
 const config=validateAppConfig(options);
 const app=express();
 const context={...config,...createSessionMiddleware(config),rate:createRateLimiter(config.db)};
 installHeaders(app);
 // Internal callbacks and signed raw webhooks must precede the browser JSON parser.
 app.use(createInternalWorkflowsRouter(context));
 app.use(createPaymentWebhookRouter(context));
 installBrowserMiddleware(app,config.frontendOrigin);
 app.use(createHealthRouter(context));
 app.use(createAuthRouter(context));
 app.use(createPropertiesRouter(context));
 app.use(createExternalDiscoveryRouter(context));
 app.use(createConciergeRouter(context));
 app.use(createReservationsRouter(context));
 app.use(createPaymentsRouter(context));
 app.use(createOwnerOnboardingRouter(context));
 app.use(createOwnerPropertiesRouter(context));
 app.use(createPropertyMediaRouter(context));
 app.use(createPropertyPublicationRouter(context));
 app.use(createWorkflowsRouter(context));
 app.use(createDashboardsRouter(context));
 app.use(createBusinessAutomationRouter(context));
 installErrorHandlers(app);
 return app;
}
