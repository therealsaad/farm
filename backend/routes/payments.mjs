import express from 'express';

import {requireSuperadmin} from '../middleware/auth.js';
import {createPaymentsController} from '../controllers/payments.mjs';
export function createPaymentsRouter(context){
 const {enableTestPayments,enableTestCheckout,enableTestOperations,protect}=context;
 const router=express.Router(),controller=createPaymentsController(context);
 if(enableTestPayments){
  router.post('/api/test/payments/orders',protect,controller.createOrder);
  router.get('/api/test/payments/orders/:orderId',protect,controller.readOrder);
 }
 router.get('/api/payment-capabilities',protect,controller.capabilities);
 if(enableTestCheckout){
  router.get('/api/test/payments/checkout/:reservationId',protect,controller.checkout);
  router.post('/api/test/payments/orders/:orderId/simulate',protect,controller.simulate);
 }
 if(enableTestOperations){
  router.post('/api/test/payments/cancellations/:reservationId',protect,controller.cancel);
  router.get('/api/test/payments/admin',protect,requireSuperadmin,controller.listAdmin);
  router.post('/api/test/payments/admin/:orderId/resolve',protect,requireSuperadmin,controller.resolve);
 }

 return router;
}
