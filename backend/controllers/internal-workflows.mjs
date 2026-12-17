import {receiveWorkflow,validateReceiverKey,receiverAuthorized,createSupport,workflowInbox} from '../services/test-workflow-delivery.mjs';
import {schedulerTick} from '../services/test-workflow-scheduler.mjs';
import {fail,wrap} from '../utils/http.mjs';
export function createInternalWorkflowsController({db,schedulerRelayKey,enableBusinessAutomation}){
 const handleReceive=wrap(async(req,res)=>res.json(await receiveWorkflow(db,req.body)));
 const handleTick=wrap(async(req,res)=>{
   if(!req.body||Array.isArray(req.body)||Object.keys(req.body).length)throw fail(400,'Empty scheduler request required');
   const result=await schedulerTick(db,{secret:schedulerRelayKey,enableBusinessAutomation});res.json(result);
  });
 return {receive:handleReceive,tick:handleTick};
}
