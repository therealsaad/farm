import {assertTestOrderMode} from '../test-payment-orders.mjs';
import {fail} from '../../utils/http.mjs';
import {fixtureInventory,priceSuggestion,ratingSummary,supportQueue} from './signals.mjs';
const limit=100;
const sample=(db,name,filter,projection)=>db.collection(name).find(filter,{projection}).sort({_id:-1}).limit(limit+1).maxTimeMS(5000).toArray();
const bounded=rows=>rows.slice(0,limit);
const group=(rows,key,allowed)=>Object.fromEntries(allowed.map(value=>[value,rows.filter(r=>r[key]===value).length]));
export async function businessOperations(db,user,now=new Date()){
 assertTestOrderMode();
 if(db.databaseName!=='funfarm_v2')throw Error('Unexpected database');
 if(user?.role!=='superadmin'||user.showcaseFixture!==true||user.disabled===true)throw fail(403,'Synthetic platform operator required');
 const [properties,guests,owners]=await Promise.all([
  sample(db,'properties',fixtureInventory,{_id:1,name:1,city:1,hourlyRatePaise:1}),
  sample(db,'users',{showcaseFixture:true,role:'user',disabled:{$ne:true}},{_id:1}),
  sample(db,'users',{showcaseFixture:true,role:'admin',disabled:{$ne:true}},{_id:1})
 ]);
 const propertyIds=bounded(properties).map(p=>p._id),guestIds=bounded(guests).map(g=>g._id),ownerIds=bounded(owners).map(o=>o._id);
 const since=new Date(+now-30*86400000);
 const [bookings,reviews,applications,tickets,preferences]=await Promise.all([
  sample(db,'reservations',{propertyId:{$in:propertyIds},guestId:{$in:guestIds},confirmationMode:'test',status:'confirmed',createdAt:{$gte:since,$lte:now}},{propertyId:1,quotedPaise:1}),
  sample(db,'reviews',{showcaseFixture:true,propertyId:{$in:propertyIds},guestId:{$in:guestIds}},{rating:1}),
  sample(db,'owner_verifications',{ownerId:{$in:[...guestIds,...ownerIds]}},{status:1}),
  sample(db,'test_support_requests',{mode:'test',userId:{$in:guestIds}},{category:1}),
  sample(db,'test_business_preferences',{mode:'test',_id:{$in:guestIds}},{followUp:1,marketing:1,followUpDraft:1,marketingDraft:1})
 ]);
 const counts=new Map();
 for(const b of bounded(bookings))counts.set(String(b.propertyId),(counts.get(String(b.propertyId))??0)+1);
 const incomplete=[properties,guests,owners,bookings,reviews,applications,tickets,preferences].some(rows=>rows.length>limit);
 const confirmed=bounded(bookings);
 return {mode:'test',asOf:now,sampleLimit:limit,incomplete,pricing:bounded(properties).map(p=>({name:p.name,city:p.city,...priceSuggestion(p.hourlyRatePaise,counts.get(String(p._id))??0)})),
  reviews:ratingSummary(bounded(reviews).map(r=>r.rating)),onboarding:{...group(bounded(applications),'status',['pending','approved','rejected']),humanApprovalRequired:true},
  intelligence:{windowDays:30,confirmed:confirmed.length,quotedPaise:confirmed.reduce((sum,r)=>sum+(Number.isSafeInteger(r.quotedPaise)&&r.quotedPaise>0?r.quotedPaise:0),0),inventory:Math.min(properties.length,limit),
   optedInLeads:bounded(preferences).filter(p=>p.followUp).length,marketingOptIns:bounded(preferences).filter(p=>p.marketing).length,leadDrafts:bounded(preferences).filter(p=>p.followUp&&p.followUpDraft).length},
  support:{total:Math.min(tickets.length,limit),queues:group(bounded(tickets).map(t=>({queue:supportQueue(t.category)})),'queue',['booking_team','payment_review','inventory_team','technical_team','human_review']),humanReviewRequired:true}};
}
