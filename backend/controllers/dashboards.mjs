import {dashboardAnalytics,automationMonitor} from '../services/dashboard-analytics.mjs';
import {fail,wrap,effectiveReservation} from '../utils/http.mjs';
export function createDashboardsController({db,rate,runtime,readiness,conciergeModel,schedulerKey,enableBusinessAutomation}){
 const propertyFields={slug:1,name:1,city:1,maxGuests:1,hourlyRatePaise:1,description:1,images:1,status:1};
 const handleAnalytics=wrap(async(req,res)=>{
  if(Object.keys(req.query).some(k=>!['scope','days'].includes(k)))throw fail(400,'Unsupported analytics filter');
  await rate('dashboard-analytics:'+String(req.user._id),60);
  res.json({success:true,analytics:await dashboardAnalytics(db,req.user,req.query.scope??'customer',req.query.days??'30')});
 });
 const handleAutomation=wrap(async(req,res)=>{
  if(req.user.role!=='superadmin')throw fail(403,'Superadmin access required');
  if(Object.keys(req.query).some(k=>k!=='status'))throw fail(400,'Unsupported monitor filter');
  await rate('dashboard-automation:'+String(req.user._id),60);
  res.json({success:true,monitor:await automationMonitor(db,req.user,req.query.status??'all')});
 });
 const handleManagement=wrap(async(req,res)=>{
  if(!['admin','superadmin'].includes(req.user.role))throw fail(403,'Management access required');
  const all=req.user.role==='superadmin',filter=all?{}:{ownerId:req.user._id};
  const properties=await db.collection('properties').find(filter,{projection:propertyFields}).limit(100).toArray();
  const reservations=await db.collection('reservations').find(all?{}:{propertyId:{$in:properties.map(p=>p._id)}}).sort({createdAt:-1}).limit(100).toArray();
  const now=new Date();res.json({success:true,properties,reservations:reservations.map(r=>effectiveReservation(r,now))});
 });
 const runtimeStatus=wrap(async(req,res)=>{if(req.user.role!=='superadmin')throw fail(403,'Superadmin access required');if(Object.keys(req.query).length)throw fail(400,'Unsupported runtime filter');await rate('dashboard-runtime:'+String(req.user._id),60);const databaseReady=await readiness.check();res.json({success:true,runtime:{...runtime.snapshot(),databaseReady,configured:{localModel:!!conciergeModel,scheduler:schedulerKey!==null,businessAutomation:enableBusinessAutomation}}})});
 return {runtime:runtimeStatus,analytics:handleAnalytics,automation:handleAutomation,management:handleManagement};
}
