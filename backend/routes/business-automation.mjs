import express from 'express';
import {createBusinessAutomationController} from '../controllers/business-automation.mjs';
export function createBusinessAutomationRouter(context){
 const router=express.Router(),controller=createBusinessAutomationController(context);
 if(context.enableBusinessAutomation){
  router.get('/api/business/control',context.protect,controller.control);
  router.post('/api/business/control/acknowledge',context.protect,controller.acknowledge);
  router.get('/api/business/concierge/history',context.protect,controller.history);
  router.delete('/api/business/concierge/history',context.protect,controller.clearHistory);
  router.get('/api/business/operations',context.protect,controller.operations);
  router.get('/api/business/preferences',context.protect,controller.preferences);
  router.patch('/api/business/preferences',context.protect,controller.updatePreferences);
 }
 return router;
}
