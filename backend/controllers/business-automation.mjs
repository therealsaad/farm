import {readPreferences,savePreferences,CITIES} from '../services/business-automation/lead-preferences.mjs';
import {businessOperations} from '../services/business-automation/operations.mjs';
import {wrap} from '../utils/http.mjs';
export function createBusinessAutomationController({db,rate,conciergeModel,businessModel}){
 return {
  operations:wrap(async(req,res)=>{await rate('business-operations:'+String(req.user._id),15);res.json({success:true,aiEnabled:!!businessModel,operations:await businessOperations(db,req.user)})}),
  preferences:wrap(async(req,res)=>res.json({success:true,cities:CITIES,previewEnabled:!!conciergeModel,aiEnabled:!!businessModel,preferences:await readPreferences(db,req.user)})),
  updatePreferences:wrap(async(req,res)=>{await rate('business-preferences:'+String(req.user._id),30);res.json({success:true,preferences:await savePreferences(db,req.user,req.body)})})
 };
}
