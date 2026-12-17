import {readPreferences,savePreferences,CITIES} from '../services/business-automation/lead-preferences.mjs';
import {businessOperations} from '../services/business-automation/operations.mjs';
import {controlCentre,acknowledgeSupport} from '../services/business-automation/control-centre.mjs';
import {readHistory,clearHistory} from '../services/business-automation/concierge-history.mjs';
import {fail,wrap} from '../utils/http.mjs';
export function createBusinessAutomationController({db,rate,conciergeModel,businessModel}){
 return {
  control:wrap(async(req,res)=>{if(Object.keys(req.query).length)throw fail(400,'Unsupported control centre filter');await rate('business-control:'+String(req.user._id),15);res.json({success:true,control:await controlCentre(db,req.user)})}),
  acknowledge:wrap(async(req,res)=>{await rate('business-review:'+String(req.user._id),20);res.json({success:true,review:await acknowledgeSupport(db,req.user,req.body)})}),
  history:wrap(async(req,res)=>{await rate('business-history:'+String(req.user._id),30);res.json({success:true,history:await readHistory(db,req.user)})}),
  clearHistory:wrap(async(req,res)=>{await rate('business-history:'+String(req.user._id),30);res.json({success:true,history:await clearHistory(db,req.user)})}),
  operations:wrap(async(req,res)=>{await rate('business-operations:'+String(req.user._id),15);res.json({success:true,aiEnabled:!!businessModel,operations:await businessOperations(db,req.user)})}),
  preferences:wrap(async(req,res)=>res.json({success:true,cities:CITIES,previewEnabled:!!conciergeModel,aiEnabled:!!businessModel,preferences:await readPreferences(db,req.user)})),
  updatePreferences:wrap(async(req,res)=>{await rate('business-preferences:'+String(req.user._id),30);res.json({success:true,preferences:await savePreferences(db,req.user,req.body)})})
 };
}
