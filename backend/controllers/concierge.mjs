import {assertTestOrderMode,createTestPaymentOrder,readTestPaymentOrder} from '../services/test-payment-orders.mjs';
import {searchProperties,propertyDetail,publicPhoto,availability} from '../services/property-discovery.mjs';
import {createConciergeTools} from '../services/concierge-tools.mjs';
import {detectLanguage,tr,LANGUAGES} from '../../lib/concierge-language.mjs';
import {validateChat,runConciergeChat} from '../services/concierge-chat.mjs';
import {previewWhatsApp,validatePreview} from '../services/business-automation/whatsapp-preview.mjs';
import {requireSyntheticGuest} from '../services/business-automation/lead-preferences.mjs';
import {analyzeScenario,enhanceCampaign,requireSyntheticOperator,validateScenario,validateCampaign} from '../services/business-automation/ai-operations.mjs';
import {beginHistory,saveHistory} from '../services/business-automation/concierge-history.mjs';
import {acquireModelLease} from '../services/model-lease.mjs';
import {fail,wrap} from '../utils/http.mjs';
export function createConciergeController({db,enablePropertyDiscovery,conciergeModel,conciergePlanner,businessModel,rate,runtime}){
 const concierge=createConciergeTools(db,{availabilityEnabled:enablePropertyDiscovery});
 const handleCapabilities=(_req,res)=>res.json({success:true,inventory:true,availability:enablePropertyDiscovery,model:!!conciergeModel,planner:conciergeModel?conciergePlanner:null,languages:LANGUAGES});
 const handleTool=wrap(async(req,res)=>{
  const name=req.params.tool;
  if(!['search_inventory','get_property','check_availability'].includes(name))throw fail(404,'Unknown concierge tool');
  await rate('concierge:'+String(req.user._id),30);
  res.json({success:true,tool:name,result:await concierge[name](req.body)});
 });
 const handleChat=wrap(async(req,res)=>{
  assertTestOrderMode();
  const messages=validateChat(req.body),language=detectLanguage(messages,req.body.language??'auto');
  const release=runtime.acquireModel();if(!release)throw fail(429,'Local model is busy. Try again shortly.');
  let outcome='completed',lease;
  const finishLease=async()=>{const held=lease;lease=null;if(held)await held.release().catch(()=>{});};
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),100000);
  const closed=()=>controller.abort();res.once('close',closed);
  try{
   await rate('concierge-chat:'+String(req.user._id),8);
   await rate('concierge-chat-global',40);
   lease=await acquireModelLease(db);if(!lease)throw fail(429,'Shared model is busy. Try again shortly.');controller.signal.throwIfAborted();
   res.set('Content-Type','application/x-ndjson; charset=utf-8');res.set('X-Accel-Buffering','no');res.flushHeaders();
   for await(const event of runConciergeChat({provider:conciergeModel,tools:concierge,messages,language,signal:controller.signal,availabilityEnabled:enablePropertyDiscovery})){
    if(res.destroyed||controller.signal.aborted)break;
    res.write(JSON.stringify(event)+'\n');
   }
  }catch(e){outcome='failed';
   if(!res.headersSent)throw e;
   if(!res.destroyed)res.write(JSON.stringify({type:'error',language,text:tr(language,'error')})+'\n');
  }finally{clearTimeout(timer);res.off('close',closed);await finishLease();release(controller.signal.aborted?'cancelled':outcome);if(res.headersSent&&!res.destroyed)res.end();}
 });
 const previewRun=(remember=false)=>wrap(async(req,res)=>{
  assertTestOrderMode();requireSyntheticGuest(req.user);const input=validatePreview(req.body);
  const release=runtime.acquireModel();if(!release)throw fail(429,'Local model is busy. Try again shortly.');
  let outcome='completed',lease;
  const finishLease=async()=>{const held=lease;lease=null;if(held)await held.release().catch(()=>{});};
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),100000);
  const closed=()=>controller.abort();res.once('close',closed);
  try{
   await rate('concierge-chat:'+String(req.user._id),8);await rate('concierge-chat-global',40);
   lease=await acquireModelLease(db);if(!lease)throw fail(429,'Shared model is busy. Try again shortly.');controller.signal.throwIfAborted();
   const generation=remember?await beginHistory(db,req.user):null;
   const result=await previewWhatsApp(db,req.user,input,{provider:conciergeModel,signal:controller.signal});
   if(!res.destroyed&&!controller.signal.aborted){const history=remember&&result.source==='model_validated'?await saveHistory(db,req.user,input,result,generation):null;await finishLease();res.json({success:true,preview:result,...(history?{history}:{})});}
  }catch(e){outcome='failed';if(!res.destroyed){if(e.status)throw e;throw fail(503,'Local concierge preview unavailable');}}
  finally{clearTimeout(timer);res.off('close',closed);await finishLease();release(controller.signal.aborted?'cancelled':outcome);}
 });
 // Shares the same model admission control as chat and WhatsApp preview.
 const businessRun=(kind)=>wrap(async(req,res)=>{
  assertTestOrderMode();
  if(kind==='campaign'){requireSyntheticGuest(req.user);validateCampaign(req.body)}else{requireSyntheticOperator(req.user);validateScenario(req.body)}
  const release=runtime.acquireModel();if(!release)throw fail(429,'Local model is busy. Try again shortly.');
  let outcome='completed',lease;
  const finishLease=async()=>{const held=lease;lease=null;if(held)await held.release().catch(()=>{});};
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),100000);
  const closed=()=>controller.abort();res.once('close',closed);
  try{
   await rate('concierge-chat:'+String(req.user._id),8);await rate('concierge-chat-global',40);
   lease=await acquireModelLease(db);if(!lease)throw fail(429,'Shared model is busy. Try again shortly.');controller.signal.throwIfAborted();
   const options={provider:businessModel,signal:controller.signal};
   const result=kind==='campaign'?await enhanceCampaign(db,req.user,req.body,options):await analyzeScenario(db,req.user,req.body,options);
   if(!res.destroyed&&!controller.signal.aborted){await finishLease();res.json({success:true,[kind==='campaign'?'preferences':'analysis']:result});}
  }catch(e){outcome='failed';if(!res.destroyed){if(e.status)throw e;throw fail(503,'Local business AI unavailable');}}
  finally{clearTimeout(timer);res.off('close',closed);await finishLease();release(controller.signal.aborted?'cancelled':outcome);}
 });
 return {capabilities:handleCapabilities,tool:handleTool,chat:handleChat,preview:previewRun(),remember:previewRun(true),campaign:businessRun('campaign'),analysis:businessRun('analysis')};
}
