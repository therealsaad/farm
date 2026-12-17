import test from 'node:test';
import assert from 'node:assert/strict';
import {analyzeScenario,enhanceCampaign} from '../../backend/services/business-automation/ai-operations.mjs';
import {LOCAL_TEST_URI} from '../../backend/services/test-payment-orders.mjs';
test('consent race blocks campaign persistence and only synthetic operator may analyze',async()=>{
 const env=process.env.NODE_ENV,uri=process.env.MONGODB_URI;process.env.NODE_ENV='test';process.env.MONGODB_URI=LOCAL_TEST_URI;
 try{
 const guest={_id:'guest',role:'user',showcaseFixture:true},admin={role:'superadmin',showcaseFixture:true};
 let revoked=false,writes=0;
 const db={databaseName:'funfarm_v2',collection(name){
 if(name==='properties')return {countDocuments:async()=>1};
 if(name==='users')return {findOne:async()=>({_id:'guest'})};
 assert.equal(name,'test_business_preferences');return {findOne:async()=>({city:'Nashik',marketingDraft:{source:'rule_based'}}),updateOne:async(scope)=>{assert.equal(scope.marketing,true);assert.equal(scope.revision,1);assert.equal(scope['marketingDraft.source'],'rule_based');if(revoked)return {matchedCount:0};writes++;return {matchedCount:1}}};
 }};
 const provider={select:async()=>{revoked=true;return 'explore'}};
 await assert.rejects(enhanceCampaign(db,guest,{revision:1},{provider}),{status:409});assert.equal(writes,0);
 await assert.rejects(analyzeScenario(db,guest,{task:'review',id:'mixed'},{provider}),{status:403});
 await assert.rejects(analyzeScenario(db,admin,{task:'review',id:'mixed',text:'untrusted'},{provider}),{status:400});
 const result=await analyzeScenario(db,admin,{task:'review',id:'mixed'},{provider:{select:async()=> 'mixed'}});
 assert.equal(result.choice,'mixed');assert.equal(result.requiresHumanReview,true);assert.equal(result.delivery,'disabled');
 }finally{if(env===undefined)delete process.env.NODE_ENV;else process.env.NODE_ENV=env;if(uri===undefined)delete process.env.MONGODB_URI;else process.env.MONGODB_URI=uri;}
});
