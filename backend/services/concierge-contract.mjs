import {AMENITIES,PROPERTY_TYPES} from '../../lib/property-fields.mjs';
const fail=message=>Object.assign(new Error(message),{status:400});
export const DURATIONS=Object.freeze([4,6,8,12,24]);
function shape(input,keys){
 if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).some(k=>!keys.includes(k)))throw fail('Unexpected tool arguments');
}
function text(v,max){if(typeof v!=='string'||!v.trim()||v.length>max||/[\u0000-\u001f\u007f]/.test(v))throw fail('Invalid text filter');return v.trim();}
function integer(v,min,max){if(!Number.isSafeInteger(v)||v<min||v>max)throw fail('Invalid numeric filter');return v;}
export function validateSlot(input,now=Date.now()){
 shape(input,['date','hours','guests','time']);
 if(typeof input.date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(input.date)||!DURATIONS.includes(input.hours))throw fail('Choose a valid date and duration');
 const day=Date.parse(input.date+'T00:00:00+05:30');
 if(!Number.isFinite(day)||new Date(day+19800000).toISOString().slice(0,10)!==input.date||day+86400000<=now||day>now+365*86400000)throw fail('Date outside booking window');
 if(input.time!==undefined&&(typeof input.time!=='string'||!/^([01]\d|2[0-3]):00$/.test(input.time)))throw fail('Choose an hourly arrival time');
 return {date:input.date,hours:input.hours,guests:integer(input.guests,1,1000),...(input.time!==undefined?{time:input.time}:{})};
}
export function validateSearch(input,now=Date.now()){
 shape(input,['q','city','guests','maxPricePaise','maxTotalPaise','type','amenities','slot','cursor']);
 const q={};
 for(const key of ['q','city'])if(input[key]!==undefined)q[key]=text(input[key],key==='q'?80:100);
 if(input.guests!==undefined)q.guests=String(integer(input.guests,1,1000));
 if(input.maxPricePaise!==undefined)q.maxPricePaise=String(integer(input.maxPricePaise,1,100000000));
 if(input.type!==undefined){if(!PROPERTY_TYPES.includes(input.type))throw fail('Invalid property type');q.type=input.type;}
 if(input.amenities!==undefined){if(!Array.isArray(input.amenities)||input.amenities.length>AMENITIES.length||input.amenities.some(a=>!AMENITIES.includes(a)))throw fail('Invalid amenities');if(input.amenities.length)q.amenities=[...new Set(input.amenities)].join(',');}
 if(input.cursor!==undefined){if(typeof input.cursor!=='string'||!/^[a-f0-9]{24}$/i.test(input.cursor))throw fail('Invalid cursor');q.cursor=input.cursor;}
 const slot=input.slot===undefined?null:validateSlot(input.slot,now);
 if(slot){if(q.guests&&Number(q.guests)!==slot.guests)throw fail('Guest filters must agree');q.guests=String(slot.guests);}
 if(input.maxTotalPaise!==undefined){
  if(!slot)throw fail('Total budget requires a date and duration');
  const max=integer(input.maxTotalPaise,1,2400000000),hourly=Math.floor(max/slot.hours);
  if(hourly<1)return {query:q,slot,impossible:true};
  q.maxPricePaise=String(Math.min(hourly,Number(q.maxPricePaise??100000000)));
 }
 return {query:q,slot,impossible:false};
}
export function validatePropertyLookup(input){
 shape(input,['slug']);
 return {slug:text(input.slug,150)};
}
export function validateAvailability(input,now=Date.now()){
 shape(input,['slug','date','hours','guests','time']);
 const {slug,...slot}=input;return {slug:text(slug,150),...validateSlot(slot,now)};
}
