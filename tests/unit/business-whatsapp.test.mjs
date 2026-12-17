import test from 'node:test';
import assert from 'node:assert/strict';
import {validatePreview,previewPlanMatches,previewWhatsApp} from '../../backend/services/business-automation/whatsapp-preview.mjs';
import {LOCAL_TEST_URI} from '../../backend/services/test-payment-orders.mjs';
const input={city:'Nashik',guests:8,language:'hi'},user={role:'user',showcaseFixture:true};
test('rejects contact details and unverified model plans',()=>{
 assert.deepEqual(validatePreview(input),input);
 assert.throws(()=>validatePreview({...input,phone:'123'}),{status:400});
 assert.throws(()=>validatePreview({...input,language:'auto'}),{status:400});
 assert.equal(previewPlanMatches({name:'search_inventory',arguments:{city:'Nashik',guests:8}},input),true);
 assert.equal(previewPlanMatches({name:'search_inventory',arguments:{city:'Pune',guests:8}},input),false);
 assert.equal(previewPlanMatches({name:'search_inventory',arguments:{city:'Nashik',guests:8,cursor:'x'}},input),false);
});
test('preview checks synthetic role, scoped fixture inventory and provider plan',async()=>{
 const oldEnv=process.env.NODE_ENV,oldUri=process.env.MONGODB_URI;
 process.env.NODE_ENV='test';process.env.MONGODB_URI=LOCAL_TEST_URI;
 try{
 const rows=[{slug:'demo',name:'Demo',city:'Nashik',maxGuests:10,hourlyRatePaise:10000}];
 let queries=0;
 const db={databaseName:'funfarm_v2',collection(name){assert.equal(name,'properties');return {find(query){queries++;assert.equal(query.showcaseFixture,true);assert.equal(query.publicationMode,'test');assert.equal(query.city,'Nashik');assert.deepEqual(query.maxGuests,{$gte:8});return {sort(){return this},limit(){return this},maxTimeMS(){return this},async toArray(){return rows}}}}}};
 const provider={async chooseTool({messages,tools}){assert.equal(tools.length,1);assert.match(messages[1].content,/8/);return {name:'search_inventory',arguments:{city:'Nashik',guests:8}}}};
 const result=await previewWhatsApp(db,user,input,{provider});
 assert.equal(result.delivery,'disabled');assert.equal(result.source,'model_validated');assert.equal(result.properties.length,1);assert.equal(result.availabilityChecked,false);
 await assert.rejects(previewWhatsApp(db,{role:'user'},input,{provider}),{status:403});
 const mismatch=await previewWhatsApp(db,user,input,{provider:{chooseTool:async()=>({name:'search_inventory',arguments:{city:'Pune',guests:8}})}});
 assert.equal(mismatch.source,'model_needs_review');assert.equal(queries,1);
 }finally{if(oldEnv===undefined)delete process.env.NODE_ENV;else process.env.NODE_ENV=oldEnv;if(oldUri===undefined)delete process.env.MONGODB_URI;else process.env.MONGODB_URI=oldUri;}
});
