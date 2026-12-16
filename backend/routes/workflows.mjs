import express from 'express';

import {createWorkflowsController} from '../controllers/workflows.mjs';
export function createWorkflowsRouter(context){
 const {workflowReceiverKey,protect}=context;
 const router=express.Router(),controller=createWorkflowsController(context);
 router.get('/api/workflows/capabilities',protect,controller.capabilities);
 if(workflowReceiverKey!==null){
  router.get('/api/workflows/inbox',protect,controller.inbox);
  router.get('/api/workflows/platform',protect,controller.platform);
  router.post('/api/workflows/support',protect,controller.support);
 }

 return router;
}
