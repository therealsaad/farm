import {AMENITIES,PROPERTY_TYPES} from './property-fields.mjs';
// Only a bounded, validated subset is shown in the UI. Never transfer a cursor,
// arbitrary model-generated fields or raw model prose into the exact-search form.
export function filterReview(input){
 if(!input||typeof input!=='object'||Array.isArray(input))return null;
 const out={};
 for(const key of ['city','q'])if(typeof input[key]==='string'&&input[key].trim()&&input[key].length<=(key==='city'?100:80))out[key]=input[key].trim();
 if(Number.isSafeInteger(input.guests)&&input.guests>=1&&input.guests<=1000)out.guests=input.guests;
 if(Number.isSafeInteger(input.maxPricePaise)&&input.maxPricePaise>=1&&input.maxPricePaise<=100000000)out.maxPricePaise=input.maxPricePaise;
 if(PROPERTY_TYPES.includes(input.type))out.type=input.type;
 if(Array.isArray(input.amenities)&&input.amenities.every(a=>AMENITIES.includes(a)))out.amenities=[...new Set(input.amenities)];
 if(input.advanced===true||input.slot||input.maxTotalPaise!==undefined)out.advanced=true;
 return Object.keys(out).length?out:null;
}
export function reviewToForm(review){
 if(!review||review.advanced)return null;
 const safe=filterReview(review);if(!safe)return null;
 return {q:safe.q??'',city:safe.city??'',guests:safe.guests===undefined?'':String(safe.guests),budget:safe.maxPricePaise===undefined?'':String(safe.maxPricePaise/100),type:safe.type??'',amenities:safe.amenities??[],date:'',hours:'4',time:''};
}
