import {receiveWorkflow,validateReceiverKey,receiverAuthorized,createSupport,workflowInbox} from '../services/test-workflow-delivery.mjs';
import {wrap} from '../utils/http.mjs';
export function createWorkflowsController({client,db,workflowReceiverKey,rate}){
 const handleCapabilities=(_req,res)=>res.json({success:true,enabled:workflowReceiverKey!==null});
 const handleInbox=wrap(async(req,res)=>res.json({success:true,items:await workflowInbox(db,req.user)}));
 const handlePlatform=wrap(async(req,res)=>res.json({success:true,items:await workflowInbox(db,req.user,true)}));
 const handleSupport=wrap(async(req,res)=>{await rate('test-support:'+String(req.user._id),6);res.status(201).json({success:true,ticket:await createSupport(client,db,req.user._id,req.body)})});
 return {capabilities:handleCapabilities,inbox:handleInbox,platform:handlePlatform,support:handleSupport};
}
