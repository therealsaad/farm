import mongoose from 'mongoose';
import {assertTestOrderMode} from '../test-payment-orders.mjs';
import {fail} from '../../utils/http.mjs';
import {fixtureInventory,supportQueue} from './signals.mjs';
import {CITIES} from './lead-preferences.mjs';
import {requireSyntheticOperator} from './ai-operations.mjs';
import {controlMetrics,forecastWindow,crmByCity} from './control-metrics.mjs';
import {automationMonitor} from '../dashboard-analytics.mjs';
const cap=100,guard=db=>{assertTestOrderMode();if(db.databaseName!=='funfarm_v2')throw Error('Unexpected database')};
const sample=(db,name,filter,projection,limit=cap)=>db.collection(name).find(filter,{projection}).sort({_id:-1}).limit(limit+1).maxTimeMS(5000).toArray();
const bounded=(a,n=cap)=>a.slice(0,n);
export async function controlCentre(db,user,now=new Date()){
 guard(db);if(!['admin','superadmin'].includes(user?.role)||user.showcaseFixture!==true||user.disabled===true)throw fail(403,'Synthetic management account required');
 const platform=user.role==='superadmin',range=forecastWindow(now);
 const [allProperties,allGuests]=await Promise.all([
  sample(db,'properties',{...fixtureInventory,...(platform?{}:{ownerId:user._id})},{name:1,city:1}),
  sample(db,'users',{role:'user',showcaseFixture:true,disabled:{$ne:true}},{_id:1})
 ]);
 const properties=bounded(allProperties),guestIds=bounded(allGuests).map(g=>g._id),propertyIds=properties.map(p=>p._id);
 const bookings=await sample(db,'reservations',{confirmationMode:'test',status:'confirmed',guestId:{$in:guestIds},propertyId:{$in:propertyIds},startsAt:{$lt:range.end},endsAt:{$gt:range.start}},{propertyId:1,startsAt:1,endsAt:1,quotedPaise:1},500);
 const incomplete=allProperties.length>cap||allGuests.length>cap||bookings.length>500;
 const report={mode:'test',scope:platform?'platform':'owner',asOf:now,range,incomplete,metrics:controlMetrics(properties,bounded(bookings,500),range,incomplete)};
 if(!platform)return report;
 const [preferences,tickets,monitor]=await Promise.all([
  sample(db,'test_business_preferences',{mode:'test',_id:{$in:guestIds},$or:[{followUp:true},{marketing:true}]},{city:1,followUp:1,marketing:1,followUpDraft:1,marketingDraft:1}),
  sample(db,'test_support_requests',{mode:'test',userId:{$in:guestIds}},{category:1,createdAt:1}),
  automationMonitor(db,user,'all',now)
 ]);
 const reviews=await sample(db,'test_control_reviews',{_id:{$in:bounded(tickets).map(t=>t._id)},mode:'test'},{reviewedAt:1});
 const reviewed=new Map(reviews.map(r=>[String(r._id),r.reviewedAt]));
 report.crm={cities:crmByCity(bounded(preferences),CITIES),partial:allGuests.length>cap||preferences.length>cap};
 report.escalations={partial:allGuests.length>cap||tickets.length>cap,items:bounded(tickets).map(t=>({id:String(t._id),category:t.category,queue:supportQueue(t.category),createdAt:t.createdAt,reviewedAt:reviewed.get(String(t._id))??null}))};
 report.workflow={counts:monitor.counts,scheduler:monitor.scheduler,staleLeases:monitor.staleLeases};
 return report;
}
export async function acknowledgeSupport(db,user,input,now=new Date()){
 guard(db);requireSyntheticOperator(user);
 if(!input||Array.isArray(input)||typeof input!=='object'||Object.keys(input).length!==1||typeof input.ticketId!=='string'||!/^[a-f0-9]{24}$/i.test(input.ticketId))throw fail(400,'Valid ticket ID required');
 const id=new mongoose.mongo.ObjectId(input.ticketId);
 const ticket=await db.collection('test_support_requests').findOne({_id:id,mode:'test'},{projection:{userId:1}});
 if(!ticket||!await db.collection('users').findOne({_id:ticket.userId,role:'user',showcaseFixture:true,disabled:{$ne:true}},{projection:{_id:1}}))throw fail(404,'Synthetic support ticket unavailable');
 const col=db.collection('test_control_reviews');
 try{await col.updateOne({_id:id},{$setOnInsert:{mode:'test',actorId:user._id,reviewedAt:now}},{upsert:true,writeConcern:{w:'majority'}})}catch(e){if(e.code!==11000)throw e}
 const review=await col.findOne({_id:id,mode:'test'},{projection:{reviewedAt:1}});
 if(!review)throw fail(409,'Review unavailable');
 return {ticketId:String(id),reviewedAt:review.reviewedAt,status:'acknowledged',resolved:false};
}
