import {execFileSync} from 'node:child_process';
import {createHash,randomUUID} from 'node:crypto';
import mongoose from 'mongoose';
import {connectMongo,DATABASE_NAME,collections} from '../backend/db/mongo-foundation.mjs';
import {assertTestOrderMode} from '../backend/services/test-payment-orders.mjs';
assertTestOrderMode();
if(process.env.CI!=='true'||process.env.FUNFARM_SHOWCASE_SEED!=='YES'||process.argv.slice(2).join(' ')!=='--fresh-ci')throw Error('Fresh isolated CI only');
const target='funfarm_recovery_ci_'+randomUUID().replaceAll('-',''),archive='/tmp/'+target+'.gz';
const {client,db}=await connectMongo(),destination=client.db(target);
const docker=(...args)=>execFileSync('docker',['exec','funfarm-ci-mongo',...args],{stdio:'ignore',timeout:120000});
const digest=x=>createHash('sha256').update(mongoose.mongo.BSON.EJSON.stringify(x,{relaxed:false})).digest('hex');
async function snapshot(database){
 const info=await database.listCollections().toArray(),result={};
 for(const item of info.sort((a,b)=>a.name.localeCompare(b.name))){
  if(item.type!=='collection'||!Object.hasOwn(collections,item.name))throw Error('Unexpected collection in fresh rehearsal');
  const c=database.collection(item.name),docs=await c.find().sort({_id:1}).limit(1001).maxTimeMS(5000).toArray();
  if(docs.length>1000)throw Error('Fixture bound exceeded');
  const indexes=(await c.indexes()).sort((a,b)=>a.name.localeCompare(b.name)).map(({v,ns,...index})=>index);
  result[item.name]={count:docs.length,data:digest(docs),schema:digest({validator:item.options?.validator??{},level:item.options?.validationLevel??'strict',action:item.options?.validationAction??'error'}),indexes:digest(indexes)};
 }
 if(Object.keys(result).length!==Object.keys(collections).length)throw Error('Collection inventory mismatch');
 return result;
}
let owned=false;
try{
 const users=await db.collection('users').countDocuments(),properties=await db.collection('properties').countDocuments();
 if(users!==3||properties!==3||await db.collection('users').countDocuments({showcaseFixture:true,email:{$in:['guest@showcase.example.invalid','owner@showcase.example.invalid','admin@showcase.example.invalid']}})!==3||await db.collection('properties').countDocuments({showcaseFixture:true})!==3)throw Error('Not fresh synthetic seed');
 const before=await snapshot(db);
 for(const [name,value] of Object.entries(before))if(!['users','properties','owner_verifications','property_media','property_publications'].includes(name)&&value.count!==0)throw Error('Unexpected fixture records');
 if((await destination.listCollections().toArray()).length)throw Error('Restore destination already exists');
 owned=true;
 docker('mongodump','--db',DATABASE_NAME,'--archive='+archive,'--gzip');
 docker('mongorestore','--archive='+archive,'--gzip','--nsFrom',DATABASE_NAME+'.*','--nsTo',target+'.*','--stopOnError');
 const after=await snapshot(destination),sourceAfter=await snapshot(db);
 if(digest(before)!==digest(after)||digest(before)!==digest(sourceAfter))throw Error('Recovery integrity mismatch');
 console.log(JSON.stringify({recovery:'passed',collections:Object.keys(before).length,documents:Object.values(before).reduce((n,r)=>n+r.count,0),indexesAndValidators:'verified'}));
}finally{
 try{docker('rm','-f',archive)}finally{try{if(owned)await destination.dropDatabase()}finally{await client.close()}}
}
