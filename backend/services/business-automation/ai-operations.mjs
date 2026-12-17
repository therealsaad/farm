import {assertTestOrderMode} from '../test-payment-orders.mjs';
import {fail} from '../../utils/http.mjs';
import {CITIES,requireSyntheticGuest,readPreferences} from './lead-preferences.mjs';
import {fixtureInventory,leadSignal} from './signals.mjs';
import {scenario,campaignChoices,campaignCopy} from './ai-scenarios.mjs';
const guard=db=>{assertTestOrderMode();if(db.databaseName!=='funfarm_v2')throw Error('Unexpected database')};
export function requireSyntheticOperator(user){if(user?.role!=='superadmin'||user.showcaseFixture!==true||user.disabled===true)throw fail(403,'Synthetic platform operator required')}
export function validateScenario(input){
 if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).length!==2||!Object.hasOwn(input,'task')||!Object.hasOwn(input,'id')||typeof input.id!=='string'||!scenario(input.task,input.id))throw fail(400,'Choose a synthetic review or support scenario');
 return scenario(input.task,input.id);
}
export async function analyzeScenario(db,user,input,{provider,signal}){
 guard(db);requireSyntheticOperator(user);const s=validateScenario(input);
 const choice=await provider.select({instruction:s.instruction,input:s.text,choices:s.choices,signal});signal?.throwIfAborted();
 if(!s.choices.includes(choice))throw Error('Invalid decision');
 return {mode:'test',source:'model_classified',task:s.task,id:s.id,text:s.text,choice,requiresHumanReview:true,delivery:'disabled'};
}
export function validateCampaign(input){
 if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).length!==1||!Object.hasOwn(input,'revision')||!Number.isSafeInteger(input.revision)||input.revision<1)throw fail(400,'Current consent revision required');
 return input.revision;
}
export async function enhanceCampaign(db,user,input,{provider,signal,now=new Date()}){
 guard(db);requireSyntheticGuest(user);const revision=validateCampaign(input),col=db.collection('test_business_preferences');
 const scope={_id:user._id,mode:'test',revision,marketing:true,'marketingDraft.source':'rule_based'};
 const row=await col.findOne(scope,{projection:{city:1,marketingDraft:1}});
 if(!row||!CITIES.includes(row.city))throw fail(409,'Current opted-in scheduled marketing draft required');
 const count=await db.collection('properties').countDocuments({...fixtureInventory,city:row.city},{limit:101,maxTimeMS:5000}),inventorySignal=leadSignal(count);
 const choices=count?campaignChoices.filter(c=>c!=='wait'):['wait'];
 const choice=await provider.select({instruction:'Choose an appropriate fictional campaign approach based solely on the provided inventory count. Explore means browse; compare means compare listings; wait means no inventory. Never imply an offer or guaranteed availability.',input:JSON.stringify({city:row.city,matchCount:inventorySignal.matchCount}),choices,signal});
 signal?.throwIfAborted();
 if(!choices.includes(choice))throw Error('Invalid campaign choice');
 const text=campaignCopy(choice,row.city,count);
 const current=await db.collection('users').findOne({_id:user._id,role:'user',disabled:{$ne:true},showcaseFixture:true},{projection:{_id:1}});
 if(!current)throw fail(403,'Synthetic guest account required');
 signal?.throwIfAborted();
 const result=await col.updateOne(scope,{$set:{marketingDraft:{mode:'test',status:'draft',source:'model_selected',createdAt:now,text,inventorySignal,template:choice}}},{writeConcern:{w:'majority'}});
 if(!result.matchedCount)throw fail(409,'Consent or draft changed; refresh');
 return readPreferences(db,user);
}
