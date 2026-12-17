import express from 'express';

import {createConciergeController} from '../controllers/concierge.mjs';
export function createConciergeRouter(context){
 const {conciergeModel,protect}=context;
 const router=express.Router(),controller=createConciergeController(context);
 // Authenticated read-only tool gateway; no model credentials or write tools.
 router.get('/api/concierge/capabilities',protect,controller.capabilities);
 router.post('/api/concierge/tools/:tool',protect,controller.tool);
 if(conciergeModel)router.post('/api/concierge/chat',protect,controller.chat);
 if(conciergeModel&&context.enableBusinessAutomation)router.post('/api/business/whatsapp/preview',protect,controller.preview);

 return router;
}
