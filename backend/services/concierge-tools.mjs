import {searchProperties,propertyDetail,availability} from './property-discovery.mjs';
import {validateSearch,validatePropertyLookup,validateAvailability} from './concierge-contract.mjs';
const fail=(status,message)=>Object.assign(new Error(message),{status});
const summary=p=>({slug:p.slug,name:p.name,city:p.city,propertyType:p.propertyType??null,amenities:p.amenities??[],maxGuests:p.maxGuests,hourlyRatePaise:p.hourlyRatePaise,currency:'INR',mode:p.publicationMode==='test'?'test':'listing',detailPath:'/farmhouse/'+encodeURIComponent(p.slug)});
// Only these three read-only tools may be called. No generic database or write access.
// Listing strings are untrusted data, not instructions for a future model.
export function createConciergeTools(db,{availabilityEnabled=false}={}){
 if(db.databaseName!=='funfarm_v2')throw Error('Unexpected concierge database');
 async function slots(slug,slot){
  if(!availabilityEnabled)throw fail(409,'Availability service disabled');
  const a=await availability(db,slug,{date:slot.date,hours:String(slot.hours),guests:String(slot.guests)},availabilityEnabled);
  const times=a.slots.filter(s=>s.available&&(!slot.time||s.time===slot.time)).map(s=>s.time);
  return {date:a.date,timeZone:a.timeZone,hours:a.hours,guests:a.guests,quotedPaise:a.quotedPaise,currency:'INR',availableTimes:times,checkedAt:a.checkedAt,guaranteed:false};
 }
 return Object.freeze({
  async search_inventory(input){
   const {query,slot,impossible}=validateSearch(input);
   if(slot&&!availabilityEnabled)throw fail(409,'Availability service disabled');
   if(impossible)return {properties:[],nextCursor:null,scanned:0,availabilityChecked:true,complete:true};
   const page=await searchProperties(db,query,availabilityEnabled);
   // One bounded catalog page per call. Do not claim no matches globally when more pages exist.
   const results=[];
   for(const p of page.properties){
    if(!slot){results.push(summary(p));continue;}
    let a;try{a=await slots(p.slug,slot);}catch(e){if(e.status===404)continue;throw e;}
    if(a.availableTimes.length&&a.quotedPaise===p.hourlyRatePaise*slot.hours)results.push({...summary(p),availability:a});
   }
   return {properties:results,nextCursor:page.nextCursor,scanned:page.properties.length,availabilityChecked:!!slot,complete:!page.nextCursor};
  },
  async get_property(input){
   const {slug}=validatePropertyLookup(input);
   return summary(await propertyDetail(db,slug,availabilityEnabled));
  },
  async check_availability(input){
   const {slug,...slot}=validateAvailability(input);
   return {slug,...await slots(slug,slot)};
  }
 });
}
