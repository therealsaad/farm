import express from 'express';
import {receiveWorkflow,validateReceiverKey,receiverAuthorized,createSupport,workflowInbox} from '../services/test-workflow-delivery.mjs';
import {fail} from '../utils/http.mjs';
import {createInternalWorkflowsController} from '../controllers/internal-workflows.mjs';
export function createInternalWorkflowsRouter(context){
 const {workflowReceiverKey,schedulerKey}=context;
 const router=express.Router(),controller=createInternalWorkflowsController(context);
 if(workflowReceiverKey!==null){
  router.post('/internal/test-workflows/receive',(req,_res,next)=>{
   if(req.get('origin')||req.get('cookie')||!['127.0.0.1','::ffff:127.0.0.1','::1'].includes(req.socket.remoteAddress)||!receiverAuthorized(workflowReceiverKey,req.get('x-funfarm-receiver-key')))return next(fail(403,'Local workflow authentication required'));
   next();
  },express.json({limit:'4kb'}),controller.receive);
 }
 if(schedulerKey!==null){
  router.post('/internal/test-workflows/tick',(req,_res,next)=>{
   if(req.get('origin')||req.get('cookie')||!['127.0.0.1','::ffff:127.0.0.1','::1'].includes(req.socket.remoteAddress)||!receiverAuthorized(schedulerKey,req.get('x-funfarm-scheduler-key')))return next(fail(403,'Local scheduler authentication required'));
   next();
  },express.json({limit:'1kb'}),controller.tick);
 }

 return router;
}
