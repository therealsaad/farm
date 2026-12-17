import express from 'express';
import {createBusinessAutomationController} from '../controllers/business-automation.mjs';
export function createBusinessAutomationRouter(context){
 const router=express.Router(),controller=createBusinessAutomationController(context);
 if(context.enableBusinessAutomation){
  router.get('/api/business/operations',context.protect,controller.operations);
  router.get('/api/business/preferences',context.protect,controller.preferences);
  router.patch('/api/business/preferences',context.protect,controller.updatePreferences);
 }
 return router;
}
