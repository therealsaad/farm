import mongoose from 'mongoose';
import {AMENITIES,PROPERTY_TYPES} from '../../lib/property-fields.mjs';
const {ObjectId}=mongoose.mongo;
const fail=(status,message)=>Object.assign(new Error(message),{status});
export const publicFilter=enabled=>({status:'published',archivedAt:{$exists:false},...(!enabled?{publicationMode:{$ne:'test'}}:{})});
const fields={slug:1,name:1,city:1,maxGuests:1,hourlyRatePaise:1,description:1,status:1,propertyType:1,amenities:1,publicationMode:1};
const escapeRegex=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
function string(v,max){if(typeof v!=='string'||!v.trim()||v.length>max)throw fail(400,'Invalid search filter');return v.trim();}
function integer(v,min,max){if(typeof v!=='string'||!/^\d+$/.test(v)||!Number.isSafeInteger(Number(v))||Number(v)<min||Number(v)>max)throw fail(400,'Invalid numeric filter');return Number(v);}
function oid(v){if(typeof v!=='string'||!/^[0-9a-f]{24}$/i.test(v))throw fail(400,'Invalid cursor');return new ObjectId(v);}
const variants=new Set(['image','thumbnail']);
async function approvedPhotos(db,pids){
 if(!pids.length)return new Map();
 const rows=await db.collection('property_media').find({propertyId:{$in:pids},status:'approved'},{projection:{propertyId:1,width:1,height:1}}).sort({_id:1}).toArray();
 const map=new Map();for(const row of rows){const key=String(row.propertyId);if(!map.has(key))map.set(key,[]);const items=map.get(key);if(items.length<12)items.push({id:String(row._id),width:row.width,height:row.height});}return map;
}
export async function searchProperties(db,q,enabled,{preview=false}={}){
 const f=preview?{status:'published',publicationMode:'live',showcaseFixture:{$ne:true},archivedAt:{$exists:false}}:publicFilter(enabled);
 if(q.city!==undefined)f.city=string(q.city,100);
 if(q.q!==undefined){const re=new RegExp(escapeRegex(string(q.q,80)),'i');f.$or=[{name:re},{city:re}];}
 if(q.guests!==undefined)f.maxGuests={$gte:integer(q.guests,1,1000)};
 if(q.maxPricePaise!==undefined)f.hourlyRatePaise={$lte:integer(q.maxPricePaise,1,100000000)};
 if(q.type!==undefined){if(!PROPERTY_TYPES.includes(q.type))throw fail(400,'Invalid property type');f.propertyType=q.type;}
 if(q.amenities!==undefined){const a=string(q.amenities,200).split(',');if(a.some(x=>!AMENITIES.includes(x)))throw fail(400,'Invalid amenity');f.amenities={$all:[...new Set(a)]};}
 if(q.cursor!==undefined)f._id={$lt:oid(q.cursor)};
 const rows=await db.collection('properties').find(f,{projection:fields}).sort({_id:-1}).limit(25).toArray(),page=rows.slice(0,24);
 const photos=enabled?await approvedPhotos(db,page.filter(p=>p.publicationMode==='test').map(p=>p._id)):new Map();
 return {properties:page.map(p=>({...p,photos:photos.get(String(p._id))?.slice(0,1)??[]})),nextCursor:rows.length>24?String(page[23]._id):null};
}
export async function propertyDetail(db,slug,enabled){
 const p=await db.collection('properties').findOne({...publicFilter(enabled),slug},{projection:fields});if(!p)throw fail(404,'Property not found');
 return {...p,photos:enabled&&p.publicationMode==='test'?(await approvedPhotos(db,[p._id])).get(String(p._id))??[]:[]};
}
export async function publicPhoto(db,mediaId,variant,enabled){
 if(!enabled||!variants.has(variant))throw fail(404,'Photo not found');
 const m=await db.collection('property_media').findOne({_id:oid(mediaId),status:'approved'},{projection:{propertyId:1,ownerId:1,[variant]:1}});
 if(!m||!await db.collection('properties').findOne({_id:m.propertyId,ownerId:m.ownerId,...publicFilter(enabled),publicationMode:'test'},{projection:{_id:1}}))throw fail(404,'Photo not found');
 return Buffer.from(m[variant].value());
}
export async function availability(db,slug,q,enabled){
 if(!enabled)throw fail(404,'Availability calendar disabled');
 const p=await db.collection('properties').findOne({...publicFilter(enabled),slug},{projection:{maxGuests:1,hourlyRatePaise:1}});if(!p)throw fail(404,'Property not found');
 const day=string(q.date,10),hours=integer(q.hours,4,24),guests=integer(q.guests,1,1000);
 if(!/^\d{4}-\d{2}-\d{2}$/.test(day)||![4,6,8,12,24].includes(hours))throw fail(400,'Invalid date or duration');
 const start=new Date(day+'T00:00:00+05:30'),now=new Date(),end=new Date(+start+(24+hours)*3600000);
 if(!Number.isFinite(+start)||new Date(+start+19800000).toISOString().slice(0,10)!==day||+start+86400000<=+now||+start>+now+365*86400000)throw fail(400,'Date outside booking window');
 const busy=await db.collection('reservations').find({propertyId:p._id,startsAt:{$lt:end},endsAt:{$gt:start},$or:[{status:'confirmed'},{status:'held',holdExpiresAt:{$gt:now}}]},{projection:{startsAt:1,endsAt:1,_id:0}}).toArray();
 const slots=Array.from({length:24},(_,i)=>{const a=+start+i*3600000,b=a+hours*3600000;return {time:String(i).padStart(2,'0')+':00',available:a>+now&&a<=+now+365*86400000&&guests<=p.maxGuests&&!busy.some(r=>+r.startsAt<b&&+r.endsAt>a)};});
 return {date:day,timeZone:'Asia/Kolkata',hours,guests,quotedPaise:p.hourlyRatePaise*hours,slots,checkedAt:now};
}
