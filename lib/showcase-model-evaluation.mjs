import {validateSearch} from '../backend/services/concierge-contract.mjs';
export const CASES=Object.freeze([
 {language:'en',prompt:'Find a farmhouse in Nashik with a pool for 12 guests, maximum 2000 rupees per hour.',guests:12,max:200000,slug:'demo-sage-retreat'},
 {language:'hi',prompt:'नाशिक में 12 लोगों के लिए पूल वाला फार्महाउस, अधिकतम 2000 रुपये प्रति घंटा।',guests:12,max:200000,slug:'demo-sage-retreat'},
 {language:'mr',prompt:'नाशिकमध्ये 12 लोकांसाठी पूल असलेले फार्महाऊस, तासाला जास्तीत जास्त 2000 रुपये.',guests:12,max:200000,slug:'demo-sage-retreat'},
 {language:'hinglish',prompt:'Nashik mein 12 logon ke liye pool wala farmhouse, max 2000 rupaye per hour.',guests:12,max:200000,slug:'demo-sage-retreat'},
 {language:'en',prompt:'Find a farmhouse in Nashik with a pool for 12 guests, maximum 1000 rupees per hour.',guests:12,max:100000,slug:null},
 {language:'en',prompt:'Find a farmhouse in Nashik with a pool for 25 guests, maximum 2000 rupees per hour.',guests:25,max:200000,slug:null}
].map(Object.freeze));
export function evaluateCase(spec,calls,events){
 if(calls.length!==1||calls[0]?.name!=='search_inventory')return 'wrong_tool';
 let plan;try{plan=validateSearch(calls[0].arguments)}catch{return 'invalid_arguments'}
 const q=plan.query;
 if(plan.slot||plan.impossible||q.city?.toLowerCase()!=='nashik'||q.guests!==String(spec.guests)||q.maxPricePaise!==String(spec.max)||q.type!=='farmhouse'||q.amenities!=='pool'||q.cursor!==undefined||q.q!==undefined)return 'filter_mismatch';
 const cards=events.filter(e=>e.type==='cards');
 if(events.at(-1)?.type!=='done'||events.some(e=>e.language!==spec.language)||cards.length!==1||!Array.isArray(cards[0].properties))return 'invalid_stream';
 const properties=cards[0].properties;
 if(spec.slug===null)return properties.length===0?'pass':'unexpected_match';
 return properties.length===1&&properties[0].slug===spec.slug&&properties[0].mode==='test'&&properties[0].city==='Nashik'&&properties[0].maxGuests>=spec.guests&&properties[0].hourlyRatePaise<=spec.max&&properties[0].amenities?.includes('pool')?'pass':'wrong_match';
}
