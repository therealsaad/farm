import {assertTestOrderMode,createTestPaymentOrder,readTestPaymentOrder} from '../services/test-payment-orders.mjs';
import {readTestCheckout,simulateTestCheckout} from '../services/test-checkout.mjs';
import {cancelTestReservation,resolveTestRefund,listTestPayments} from '../services/test-payment-operations.mjs';
import {fail,wrap} from '../utils/http.mjs';
export function createPaymentsController({client,db,testWebhookSecret,enableTestCheckout,enableTestOperations,rate}){
 const handleCreateOrder=wrap(async(req,res)=>{
   await rate('test-order:'+String(req.user._id),40);
   const result=await createTestPaymentOrder(client,db,req.user._id,req.body);
   res.status(result.created?201:200).json({success:true,mode:'test',order:result.order});
  });
 const handleReadOrder=wrap(async(req,res)=>{
   res.json({success:true,mode:'test',order:await readTestPaymentOrder(db,req.user._id,req.params.orderId)});
  });
 const handleCapabilities=(_req,res)=>res.json({success:true,testCheckout:enableTestCheckout,livePayments:false,...(enableTestOperations?{testOperations:true}: {})});
 const handleCheckout=wrap(async(req,res)=>{
   await rate('test-checkout-read:'+String(req.user._id),300);
   res.json({success:true,checkout:await readTestCheckout(client,db,req.user._id,req.params.reservationId)});
  });
 const handleSimulate=wrap(async(req,res)=>{
   await rate('test-checkout-simulate:'+String(req.user._id),40);
   res.json({success:true,checkout:await simulateTestCheckout(client,db,req.user._id,req.params.orderId,req.body,testWebhookSecret)});
  });
 const handleCancel=wrap(async(req,res)=>{
   if(Object.keys(req.body??{}).length)throw fail(400,'No cancellation fields accepted');
   await rate('test-cancel:'+String(req.user._id),30);
   res.json({success:true,result:await cancelTestReservation(client,db,req.user._id,req.params.reservationId)});
  });
 const handleListAdmin=wrap(async(req,res)=>{
   res.json({success:true,mode:'test',orders:await listTestPayments(db,req.user._id)});
  });
 const handleResolve=wrap(async(req,res)=>{
   if(Object.keys(req.body??{}).length)throw fail(400,'No refund amount or status fields accepted');
   await rate('test-refund:'+String(req.user._id),30);
   res.json({success:true,result:await resolveTestRefund(client,db,req.user._id,req.params.orderId)});
  });
 return {createOrder:handleCreateOrder,readOrder:handleReadOrder,capabilities:handleCapabilities,checkout:handleCheckout,simulate:handleSimulate,cancel:handleCancel,listAdmin:handleListAdmin,resolve:handleResolve};
}
