import {fail} from '../../utils/http.mjs';
import {LANGUAGES,tr} from '../../../lib/concierge-language.mjs';
import {CHAT_TOOLS} from '../concierge-chat.mjs';
import {fixtureInventory} from './signals.mjs';
import {CITIES,requireSyntheticGuest} from './lead-preferences.mjs';
import {assertTestOrderMode} from '../test-payment-orders.mjs';
const messages={
 en:(city,n)=>'Find a property in '+city+' for '+n+' guests',
 hi:(city,n)=>city+' में '+n+' मेहमानों के लिए प्रॉपर्टी दिखाएं',
 mr:(city,n)=>city+' मध्ये '+n+' पाहुण्यांसाठी प्रॉपर्टी दाखवा',
 hinglish:(city,n)=>city+' mein '+n+' guests ke liye property dikhao'
};
export function validatePreview(body){
 if(!body||Array.isArray(body)||typeof body!=='object'||Object.keys(body).length!==3||Object.keys(body).some(k=>!['city','guests','language'].includes(k))||!CITIES.includes(body.city)||!Number.isSafeInteger(body.guests)||body.guests<1||body.guests>100||!LANGUAGES.includes(body.language))throw fail(400,'Choose a fictional city, guest count and language');
 return {city:body.city,guests:body.guests,language:body.language};
}
export function previewPlanMatches(call,{city,guests}){
 const a=call?.arguments;
 return call?.name==='search_inventory'&&a&&typeof a==='object'&&!Array.isArray(a)&&Object.keys(a).length===2&&Object.hasOwn(a,'city')&&Object.hasOwn(a,'guests')&&a.city===city&&a.guests===guests;
}
export async function previewWhatsApp(db,user,input,{provider,signal}){
 assertTestOrderMode();requireSyntheticGuest(user);
 if(db.databaseName!=='funfarm_v2')throw Error('Unexpected database');
 const p=validatePreview(input),message=messages[p.language](p.city,p.guests);
 const base={mode:'test',channel:'whatsapp_preview',delivery:'disabled',language:p.language,message};
 const plan=await provider.chooseTool({messages:[{role:'system',content:'Extract exactly the city and number of guests from this fictional property inquiry. Use search_inventory with city and guests only; preserve the city and count exactly.'},{role:'user',content:message}],tools:CHAT_TOOLS.filter(t=>t.function.name==='search_inventory'),signal});
 signal?.throwIfAborted();
 if(!previewPlanMatches(plan,p))return {...base,source:'model_needs_review',text:tr(p.language,'clarify'),properties:[]};
 const rows=await db.collection('properties').find({...fixtureInventory,city:p.city,maxGuests:{$gte:p.guests}},{projection:{_id:0,slug:1,name:1,city:1,maxGuests:1,hourlyRatePaise:1}}).sort({_id:1}).limit(6).maxTimeMS(5000).toArray();
 signal?.throwIfAborted();
 const properties=rows.slice(0,5);
 return {...base,source:'model_validated',text:tr(p.language,properties.length?'matches':'noMatches',{n:properties.length})+tr(p.language,'unchecked')+(rows.length>5?tr(p.language,'more'):''),properties,availabilityChecked:false,hasMore:rows.length>5};
}
