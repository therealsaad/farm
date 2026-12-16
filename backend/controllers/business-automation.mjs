import {readPreferences,savePreferences,CITIES} from '../services/business-automation/lead-preferences.mjs';
import {wrap} from '../utils/http.mjs';
export function createBusinessAutomationController({db,rate}){
 return {
  preferences:wrap(async(req,res)=>res.json({success:true,cities:CITIES,preferences:await readPreferences(db,req.user)})),
  updatePreferences:wrap(async(req,res)=>{await rate('business-preferences:'+String(req.user._id),30);res.json({success:true,preferences:await savePreferences(db,req.user,req.body)})})
 };
}
