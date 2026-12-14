import {AMENITIES,PROPERTY_TYPES,rupeesToPaise} from './property-fields.mjs';
export const DESTINATIONS=Object.freeze(['Nashik','Igatpuri','Trimbakeshwar']);
const scalar=v=>typeof v==='string'?v.trim():'';
export function initialCatalog(params={}){
 const form={q:'',city:'',guests:'',price:'',type:'',amenity:''};
 const q=scalar(params.q),city=scalar(params.city),guests=scalar(params.guests),price=scalar(params.price),type=scalar(params.type),amenity=scalar(params.amenity);
 if(q.length<=80)form.q=q;if(city.length<=100)form.city=city;
 if(/^\d{1,4}$/.test(guests)&&Number(guests)>=1&&Number(guests)<=1000)form.guests=String(Number(guests));
 if(rupeesToPaise(price)!==null)form.price=price;
 if(PROPERTY_TYPES.includes(type))form.type=type;if(AMENITIES.includes(amenity))form.amenity=amenity;
 return form;
}
export function catalogFilters(form){
 const f=initialCatalog(form),query={};
 for(const k of ['q','city','guests','type'])if(f[k])query[k]=f[k];
 if(f.amenity)query.amenities=f.amenity;if(f.price)query.maxPricePaise=String(rupeesToPaise(f.price));
 return query;
}
export function initialDestination(v){return DESTINATIONS.includes(v)?v:'Nashik'}
export function initialLanguage(v){return ['auto','en','hi','mr','hinglish'].includes(v)?v:'auto'}
