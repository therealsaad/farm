import {assertTestOrderMode} from '../test-payment-orders.mjs';
import {fail} from '../../utils/http.mjs';
import {fixtureInventory,leadSignal} from './signals.mjs';
export const CITIES=Object.freeze(['Nashik','Igatpuri','Trimbakeshwar','Pune','Mumbai','Lonavala','Shirdi']);
const guard=db=>{assertTestOrderMode();if(db.databaseName!=='funfarm_v2')throw Error('Unexpected database')};
const collection=db=>db.collection('test_business_preferences');
const consentKeys=['followUp','marketing'];
export function validatePreferences(body){
 if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).length!==4||Object.keys(body).some(k=>!['revision','city',...consentKeys].includes(k))||!Number.isSafeInteger(body.revision)||body.revision<0||typeof body.followUp!=='boolean'||typeof body.marketing!=='boolean'||!CITIES.includes(body.city))throw fail(400,'Choose a city, explicit consent options and current revision');
 return {revision:body.revision,city:body.city,followUp:body.followUp,marketing:body.marketing};
}
function view(row){return row?{mode:'test',revision:row.revision,city:row.city,followUp:row.followUp,marketing:row.marketing,followUpDraft:row.followUp?row.followUpDraft??null:null,marketingDraft:row.marketing?row.marketingDraft??null:null}:{mode:'test',revision:0,city:'Nashik',followUp:false,marketing:false,followUpDraft:null,marketingDraft:null}}
export function requireSyntheticGuest(user){
 if(user?.role!=='user'||user.showcaseFixture!==true||user.disabled===true)throw fail(403,'Synthetic guest account required');
}
export async function readPreferences(db,user){guard(db);requireSyntheticGuest(user);return view(await collection(db).findOne({_id:user._id,mode:'test'}))}
export async function savePreferences(db,user,input,now=new Date()){
 guard(db);requireSyntheticGuest(user);const p=validatePreferences(input),col=collection(db),prior=await col.findOne({_id:user._id,mode:'test'});
 if((prior?.revision??0)!==p.revision)throw fail(409,'Preferences changed; refresh before editing');
 if(prior&&prior.city===p.city&&consentKeys.every(k=>prior[k]===p[k]))return view(prior);
 const next={city:p.city,followUp:p.followUp,marketing:p.marketing,revision:p.revision+1,updatedAt:now};
 if(!prior){try{await col.insertOne({_id:user._id,mode:'test',...next},{writeConcern:{w:'majority'}})}catch(e){if(e.code===11000)throw fail(409,'Preferences changed; refresh before editing');throw e}}
 else{
  const unset={};for(const k of consentKeys)if(!p[k]||p[k]!==prior[k]||p.city!==prior.city)unset[k+'Draft']='';
  const update=await col.updateOne({_id:user._id,mode:'test',revision:p.revision},{$set:next,...(Object.keys(unset).length?{$unset:unset}:{})},{writeConcern:{w:'majority'}});
  if(!update.matchedCount)throw fail(409,'Preferences changed; refresh before editing');
 }
 return readPreferences(db,user);
}
export function makeDraft(kind,city,now){
 if(!CITIES.includes(city)||!consentKeys.includes(kind))throw Error('Invalid draft kind or city');
 return {mode:'test',status:'draft',source:'rule_based',createdAt:now,text:kind==='followUp'?'Still interested in a stay near '+city+'? Review current inventory and availability in FunFarm.':'Explore fictional retreat listings near '+city+' in the FunFarm sandbox. No real offer or discount is implied.'};
}
// The existing authenticated n8n schedule triggers this generator. Each draft is an
// atomic conditional update on the same document as its consent; no contact data,
// external messaging, inferred preferences, repeated campaigns or auto-send.
export async function generateBusinessDrafts(db,now=new Date()){
 guard(db);const col=collection(db);let followUpDrafts=0,marketingDrafts=0;
 const rows=await col.find({mode:'test',$or:[{followUp:true,followUpDraft:{$exists:false}},{marketing:true,marketingDraft:{$exists:false}}]},{projection:{_id:1,revision:1,city:1,followUp:1,marketing:1,followUpDraft:1,marketingDraft:1}}).sort({updatedAt:1,_id:1}).limit(25).maxTimeMS(5000).toArray();
 for(const row of rows){
  const guest=await db.collection('users').findOne({_id:row._id,showcaseFixture:true,role:'user',disabled:{$ne:true}},{projection:{_id:1}});
  if(!guest)continue;
  const count=await db.collection('properties').countDocuments({...fixtureInventory,city:row.city},{limit:101,maxTimeMS:5000});
  const signal=leadSignal(count);
  for(const kind of consentKeys){
   const field=kind+'Draft';if(!row[kind]||row[field])continue;
   const result=await col.updateOne({_id:row._id,mode:'test',revision:row.revision,[kind]:true,[field]:{$exists:false}},{$set:{[field]:{...makeDraft(kind,row.city,now),inventorySignal:signal}}},{writeConcern:{w:'majority'}});
   if(result.modifiedCount){if(kind==='followUp')followUpDrafts++;else marketingDrafts++}
  }
 }
 return {followUpDrafts,marketingDrafts};
}
