import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import {randomUUID} from 'node:crypto';
import {connectMongo} from '../../backend/db/mongo-foundation.mjs';
import {LOCAL_TEST_URI} from '../../backend/services/test-payment-orders.mjs';
import {beginHistory,saveHistory,readHistory,clearHistory} from '../../backend/services/business-automation/concierge-history.mjs';
import {acknowledgeSupport} from '../../backend/services/business-automation/control-centre.mjs';
const O=mongoose.mongo.ObjectId;
test('history is bounded, user scoped and cannot be restored by in-flight pre-clear inference; support review is idempotent',async()=>{
 assert.equal(process.env.MONGODB_URI,LOCAL_TEST_URI);process.env.NODE_ENV='test';
 const {client,db}=await connectMongo(),guest={_id:new O(),role:'user',showcaseFixture:true},other={_id:new O(),role:'user',showcaseFixture:true},operator={_id:new O(),role:'superadmin',showcaseFixture:true},ticket=new O(),now=new Date(),input={city:'Nashik',guests:8,language:'en'},preview={source:'model_validated',properties:[{name:'Fictional'}]};
 try{
  await db.collection('users').insertMany([guest,other,operator].map(u=>({...u,email:randomUUID()+'@example.invalid',name:'Synthetic fixture',password:'not-a-login'})));
  const generation=await beginHistory(db,guest,now);
  for(let i=0;i<22;i++)await saveHistory(db,guest,input,preview,generation,new Date(+now+i));
  const saved=await readHistory(db,guest,new Date(+now+100));assert.equal(saved.entries.length,20);assert.deepEqual(Object.keys(saved.entries[0]).sort(),['city','createdAt','guests','language','matchCount']);
  assert.equal((await readHistory(db,other,now)).entries.length,0);
  await clearHistory(db,guest,now);await assert.rejects(saveHistory(db,guest,input,preview,generation,now),{status:409});assert.equal((await readHistory(db,guest,now)).entries.length,0);
  const fresh=await beginHistory(db,guest,now);await saveHistory(db,guest,input,preview,fresh,now);assert.equal((await readHistory(db,guest,new Date(+now+7*86400000+1))).entries.length,0);
  await db.collection('test_support_requests').insertOne({_id:ticket,userId:guest._id,requestId:randomUUID(),category:'technical_issue',mode:'test',createdAt:now});
  await assert.rejects(acknowledgeSupport(db,guest,{ticketId:String(ticket)}),{status:403});
  const [a,b]=await Promise.all([acknowledgeSupport(db,operator,{ticketId:String(ticket)},now),acknowledgeSupport(db,operator,{ticketId:String(ticket)},new Date(+now+1))]);
  assert.equal(+a.reviewedAt,+b.reviewedAt);assert.equal(a.resolved,false);assert.equal(await db.collection('test_control_reviews').countDocuments({_id:ticket}),1);
  assert.equal((await db.collection('test_support_requests').findOne({_id:ticket})).status,undefined);
 }finally{await db.collection('test_concierge_history').deleteMany({_id:{$in:[guest._id,other._id]}});await db.collection('test_control_reviews').deleteOne({_id:ticket});await db.collection('test_support_requests').deleteOne({_id:ticket});await db.collection('users').deleteMany({_id:{$in:[guest._id,other._id,operator._id]}});await client.close()}
});
