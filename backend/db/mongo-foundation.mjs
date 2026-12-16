import mongoose from 'mongoose';
export const DATABASE_NAME = 'funfarm_v2';
const oid={bsonType:'objectId'}, str={bsonType:'string'}, date={bsonType:'date'};
const int=(min,max=Number.MAX_SAFE_INTEGER)=>({bsonType:['int','long','double','decimal'],minimum:min,maximum:max,multipleOf:1});
const state=(...values)=>({enum:values});
const schema=(required,properties)=>({$jsonSchema:{bsonType:'object',required,properties}});
export const collections={
 users:{validator:schema(['email','name','password','role'],{email:str,name:str,password:str,role:state('user','admin','superadmin')}),indexes:[[{email:1},{unique:true}]]},
 properties:{validator:schema(['ownerId','slug','name','city','status','maxGuests','hourlyRatePaise'],{ownerId:oid,slug:str,name:str,city:str,status:state('draft','published','suspended'),maxGuests:int(1,1000),hourlyRatePaise:int(1,100000000),reservationVersion:int(0)}),indexes:[[{slug:1},{unique:true}],[{ownerId:1,status:1},{}],[{status:1,city:1},{}],[{ownerId:1,_id:-1},{}]]},
 reservations:{validator:schema(['propertyId','guestId','requestId','startsAt','endsAt','guests','quotedPaise','status','holdExpiresAt','createdAt','currency'],{propertyId:oid,guestId:oid,requestId:str,startsAt:date,endsAt:date,guests:int(1,1000),quotedPaise:int(1),status:state('held','confirmed','expired','cancelled'),holdExpiresAt:date,createdAt:date,currency:state('INR')}),indexes:[[{guestId:1,requestId:1},{unique:true}],[{propertyId:1,status:1,startsAt:1,endsAt:1},{}],[{status:1,holdExpiresAt:1},{}],[{guestId:1,createdAt:-1},{}]]},
 payments:{validator:schema(['reservationId','provider','providerOrderId','amountPaise','status'],{reservationId:oid,provider:str,providerOrderId:str,amountPaise:int(1),status:state('created','authorized','captured','failed','refunded')}),indexes:[[{provider:1,providerOrderId:1},{unique:true}],[{reservationId:1},{}]]},
 test_payment_orders:{validator:schema(['reservationId','guestId','provider','providerOrderId','amountPaise','currency','status','mode','holdExpiresAt','createdAt','startsAt'],{reservationId:oid,guestId:oid,provider:state('offline-test'),providerOrderId:str,amountPaise:int(1),currency:state('INR'),status:state('created'),mode:state('test'),holdExpiresAt:date,createdAt:date,startsAt:date}),indexes:[[{reservationId:1},{unique:true}],[{providerOrderId:1},{unique:true}],[{guestId:1,createdAt:-1},{}]]},
 test_payment_requests:{validator:schema(['guestId','requestId','reservationId','orderId','createdAt'],{guestId:oid,requestId:str,reservationId:oid,orderId:oid,createdAt:date}),indexes:[[{guestId:1,requestId:1},{unique:true}],[{orderId:1},{}]]},
 test_payment_states:{validator:schema(['orderId','providerPaymentId','status','resolution','updatedAt'],{orderId:oid,providerPaymentId:str,status:state('authorized','captured','failed','refunded'),resolution:state('none','confirmed','review_required','refunded_review'),updatedAt:date}),indexes:[[{orderId:1},{unique:true}],[{providerPaymentId:1},{unique:true}]]},
 test_payment_events:{validator:schema(['eventId','fingerprint','orderId','reservationId','paymentStatus','reservationStatus','resolution','createdAt'],{eventId:str,fingerprint:str,orderId:oid,reservationId:oid,paymentStatus:state('created','authorized','captured','failed','refunded'),reservationStatus:state('held','confirmed','expired','cancelled'),resolution:state('none','confirmed','review_required','refunded_review'),createdAt:date}),indexes:[[{eventId:1},{unique:true}],[{orderId:1,createdAt:1},{}]]},
 test_outbox_events:{validator:schema(['eventId','type','entityId','status','mode','createdAt','payload'],{eventId:str,type:state('test.booking.confirmed','test.payment.reconciliation_required','test.payment.refunded'),entityId:oid,status:state('pending','processing','delivered','failed'),mode:state('test'),createdAt:date,payload:{bsonType:'object'}}),indexes:[[{eventId:1},{unique:true}],[{status:1,createdAt:1},{}],[{entityId:1},{}]]},
 test_workflow_events:{validator:schema(['eventId','type','entityId','status','mode','createdAt','payload'],{eventId:str,type:state('test.owner.approved','test.owner.rejected','test.support.requested'),entityId:oid,status:state('pending','processing','delivered','failed'),mode:state('test'),createdAt:date,payload:{bsonType:'object'}}),indexes:[[{eventId:1},{unique:true}],[{status:1,createdAt:1},{}]]},
 test_workflow_deliveries:{validator:schema(['eventId','type','route','mode','fingerprint','createdAt','outputs'],{eventId:str,type:str,route:str,mode:state('test'),fingerprint:str,createdAt:date,outputs:{bsonType:'array'}}),indexes:[[{eventId:1},{unique:true}],[{'outputs.recipientId':1,createdAt:-1},{}],[{type:1,createdAt:-1},{}]]},
 test_scheduler_state:{validator:schema(['_id','mode','state','leaseUntil'],{_id:str,mode:state('test'),state:state('idle','running','completed','degraded','error'),leaseUntil:date}),indexes:[]},
 test_support_requests:{validator:schema(['userId','requestId','category','mode','createdAt'],{userId:oid,requestId:str,category:state('booking_question','test_payment_question','property_question','technical_issue'),mode:state('test'),createdAt:date}),indexes:[[{userId:1,requestId:1},{unique:true}],[{createdAt:-1},{}]]},
 test_payment_cases:{validator:schema(['reservationId','guestId','status','policyVersion','createdAt','updatedAt'],{reservationId:oid,guestId:oid,status:state('cancelled_unpaid','refund_requested','resolved'),policyVersion:str,createdAt:date,updatedAt:date}),indexes:[[{reservationId:1},{unique:true}],[{status:1,updatedAt:-1},{}]]},
 test_payment_audit:{validator:schema(['actionId','actorId','reservationId','action','mode','createdAt'],{actionId:str,actorId:oid,reservationId:oid,action:state('cancel_unpaid','request_full_refund','resolve_test_refund'),mode:state('test'),createdAt:date}),indexes:[[{actionId:1},{unique:true}],[{reservationId:1,createdAt:-1},{}]]},
 reviews:{validator:schema(['reservationId','propertyId','guestId','rating'],{reservationId:oid,propertyId:oid,guestId:oid,rating:int(1,5)}),indexes:[[{reservationId:1},{unique:true}],[{propertyId:1},{}]]},
 wishlists:{validator:schema(['guestId','propertyId'],{guestId:oid,propertyId:oid}),indexes:[[{guestId:1,propertyId:1},{unique:true}]]},
 notifications:{validator:schema(['userId','eventId','createdAt'],{userId:oid,eventId:str,createdAt:date}),indexes:[[{userId:1,eventId:1},{unique:true}],[{userId:1,createdAt:-1},{}]]},
 audit_logs:{validator:schema(['action','createdAt'],{action:str,createdAt:date}),indexes:[[{createdAt:-1},{}]]},
 outbox_events:{validator:schema(['eventId','type','entityId','status','createdAt'],{eventId:str,type:str,entityId:oid,status:state('pending','processing','delivered','failed'),createdAt:date}),indexes:[[{eventId:1},{unique:true}],[{status:1,createdAt:1},{}]]},
 owner_verifications:{validator:schema(['ownerId','status'],{ownerId:oid,status:state('pending','approved','rejected')}),indexes:[[{ownerId:1},{unique:true}],[{status:1,_id:1},{}]]},
 owner_application_events:{validator:schema(['eventId','applicationId','ownerId','actorId','revision','action','createdAt'],{eventId:str,applicationId:oid,ownerId:oid,actorId:oid,revision:int(1),action:state('submitted','approved','rejected'),createdAt:date}),indexes:[[{eventId:1},{unique:true}],[{applicationId:1,revision:1,createdAt:1},{}]]},
 property_create_requests:{validator:schema(['ownerId','requestId','propertyId','fingerprint','createdAt'],{ownerId:oid,requestId:str,propertyId:oid,fingerprint:str,createdAt:date}),indexes:[[{ownerId:1,requestId:1},{unique:true}],[{propertyId:1},{}]]},
 property_edit_events:{validator:schema(['eventId','propertyId','ownerId','revision','action','createdAt','snapshot'],{eventId:str,propertyId:oid,ownerId:oid,revision:int(1),action:state('created','updated','archived'),createdAt:date,snapshot:{bsonType:'object'}}),indexes:[[{eventId:1},{unique:true}],[{propertyId:1,revision:1},{}]]},
 property_media:{validator:schema(['propertyId','ownerId','status','revision','createdAt','image','thumbnail','width','height','bytes','sha256'],{propertyId:oid,ownerId:oid,status:state('pending','approved','rejected'),revision:int(1),createdAt:date,image:{bsonType:'binData'},thumbnail:{bsonType:'binData'},width:int(1,1600),height:int(1,1600),bytes:int(1,1500000),sha256:str}),indexes:[[{propertyId:1,sha256:1},{unique:true}],[{status:1,_id:1},{}]]},
 property_media_events:{validator:schema(['eventId','mediaId','propertyId','actorId','action','revision','createdAt'],{eventId:str,mediaId:oid,propertyId:oid,actorId:oid,action:state('uploaded','approved','rejected'),revision:int(1),createdAt:date}),indexes:[[{eventId:1},{unique:true}],[{propertyId:1,createdAt:1},{}]]},
 property_publications:{validator:schema(['propertyId','ownerId','status','revision','editRevision','inventoryVersion','updatedAt'],{propertyId:oid,ownerId:oid,status:state('pending','published','rejected','suspended'),revision:int(1),editRevision:int(1),inventoryVersion:int(0),updatedAt:date}),indexes:[[{propertyId:1},{unique:true}],[{status:1,_id:1},{}]]},
 property_publication_events:{validator:schema(['eventId','propertyId','actorId','revision','action','createdAt'],{eventId:str,propertyId:oid,actorId:oid,revision:int(1),action:state('submitted','published','rejected','suspended'),createdAt:date}),indexes:[[{eventId:1},{unique:true}],[{propertyId:1,createdAt:1},{}]]},
 sessions:{validator:schema(['tokenHash','userId','expiresAt','createdAt'],{tokenHash:str,userId:oid,expiresAt:date,createdAt:date}),indexes:[[{tokenHash:1},{unique:true}],[{expiresAt:1},{expireAfterSeconds:0}],[{userId:1},{}]]},
 auth_rate_limits:{validator:schema(['key','count','expiresAt'],{key:str,count:int(1),expiresAt:date}),indexes:[[{key:1},{unique:true}],[{expiresAt:1},{expireAfterSeconds:0}]]},
 test_business_preferences:{validator:schema(['_id','mode','revision','city','followUp','marketing','updatedAt'],{_id:oid,mode:state('test'),revision:int(1),city:str,followUp:{bsonType:'bool'},marketing:{bsonType:'bool'},updatedAt:date,followUpDraft:{bsonType:'object'},marketingDraft:{bsonType:'object'}}),indexes:[[{mode:1,updatedAt:1,_id:1},{}]]},
 guest_locks:{validator:schema(['_id','version'],{_id:oid,version:int(0)}),indexes:[]}
};
export async function connectMongo(uri=process.env.MONGODB_URI){
 if(!uri) throw new Error('MONGODB_URI required');
 const client=new mongoose.mongo.MongoClient(uri,{serverSelectionTimeoutMS:10000,appName:'funfarm-v2'});
 try{await client.connect();return {client,db:client.db(DATABASE_NAME)};}catch(e){await client.close();throw e;}
}
export async function initializeMongo(db){
 if(db.databaseName!==DATABASE_NAME) throw new Error('Unexpected database');
 for(const [name,config] of Object.entries(collections)){
  const existing=await db.listCollections({name}).next();
  if(!existing){await db.createCollection(name,{validator:config.validator,validationLevel:'strict',validationAction:'error'});}
  else if(JSON.stringify(existing.options?.validator)!==JSON.stringify(config.validator)||existing.options?.validationAction==='warn'||existing.options?.validationLevel==='off'||existing.options?.validationLevel==='moderate'){
    throw new Error('Existing validator differs: '+name+'; review migration');
  }
  for(const [keys,options] of config.indexes) await db.collection(name).createIndex(keys,options);
 }
 return Object.keys(collections);
}
