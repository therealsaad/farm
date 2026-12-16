import {assertTestOrderMode,createTestPaymentOrder,readTestPaymentOrder} from '../services/test-payment-orders.mjs';
import {WEBHOOK_PATH,MAX_WEBHOOK_BYTES,validateTestWebhookSecret,verifyTestWebhook} from '../providers/payments/test-webhook.mjs';
import {settleVerifiedTestEvent} from '../services/test-payment-settlement.mjs';
import {wrap} from '../utils/http.mjs';
export function createPaymentWebhookController({client,db,testWebhookSecret,enableTestSettlement}){
  const singleHeader=(req,name)=>{
   const values=[];for(let i=0;i<req.rawHeaders.length;i+=2)if(req.rawHeaders[i].toLowerCase()===name)values.push(req.rawHeaders[i+1]);
   return values.length===1?values[0]:null;
  };
 const handleVerify=wrap(async(req,res)=>{
   assertTestOrderMode();
   const event=verifyTestWebhook({rawBody:req.body,timestamp:singleHeader(req,'x-funfarm-timestamp'),signature:singleHeader(req,'x-funfarm-signature'),secret:testWebhookSecret});
   if(enableTestSettlement){
    const outcome=await settleVerifiedTestEvent(client,db,event);
    return res.json({success:true,mode:'test',verified:true,processed:true,...outcome});
   }
   res.json({success:true,mode:'test',verified:true,processed:false});
  });
 return {verify:handleVerify};
}
