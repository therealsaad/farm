import express from 'express';
import {WEBHOOK_PATH,MAX_WEBHOOK_BYTES,validateTestWebhookSecret,verifyTestWebhook} from '../providers/payments/test-webhook.mjs';
import {fail} from '../utils/http.mjs';
import {createPaymentWebhookController} from '../controllers/payment-webhook.mjs';
export function createPaymentWebhookRouter(context){
 const {testWebhookSecret}=context;
 const router=express.Router(),controller=createPaymentWebhookController(context);
 // A provider-to-server route has its own authentication, not browser cookies.
 // Mount only the explicit test route before the browser Origin/JSON middleware.
 if(testWebhookSecret!==null){
  router.post(WEBHOOK_PATH,(req,_res,next)=>{
   if(req.get('origin')||req.get('cookie'))return next(fail(403,'Server-to-server webhook only'));
   if(!/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(req.get('content-type')||''))return next(fail(415,'JSON content type required'));
   if(req.get('content-encoding')&&req.get('content-encoding').toLowerCase()!=='identity')return next(fail(415,'Compressed webhook bodies not supported'));
   next();
  },express.raw({type:'application/json',limit:MAX_WEBHOOK_BYTES,inflate:false}),controller.verify);
 }

 return router;
}
