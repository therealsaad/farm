import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import sharp from 'sharp';
import {connectMongo,initializeMongo,collections} from '../backend/db/mongo-foundation.mjs';
import {assertTestOrderMode} from '../backend/services/test-payment-orders.mjs';
const {ObjectId:O,Binary}=mongoose.mongo;
assertTestOrderMode();
if(process.env.FUNFARM_SHOWCASE_SEED!=='YES')throw Error('Explicit local fixture consent required');
const roles=[['guest','user','Guest'],['owner','admin','Owner'],['admin','superadmin','Platform administrator']];
const users=await Promise.all(roles.map(async ([key,role,name])=>{const p=process.env['SHOWCASE_'+key.toUpperCase()+'_PASSWORD'];if(typeof p!=='string'||!/^[a-f0-9]{64}$/.test(p))throw Error('Generate private local credentials first');return {_id:new O(),email:key+'@showcase.example.invalid',name:'Demo '+name,role,password:await bcrypt.hash(p,12),showcaseFixture:true,createdAt:new Date()}}));
const owner=users[1]._id,now=new Date();
const specs=[['demo-sage-retreat','Demo Sage Retreat','Nashik',16,180000,'farmhouse',['pool','garden','parking'],'nashik-vineyards.svg'],['demo-mist-villa','Demo Mist Villa','Igatpuri',10,240000,'villa',['pool','wifi','parking'],'igatpuri-mist.svg'],['demo-hill-cottage','Demo Hill Cottage','Trimbakeshwar',6,100000,'cottage',['garden','parking'],'trimbak-hills.svg']];
const assets=await Promise.all(specs.map(async ([slug,name,city,maxGuests,hourlyRatePaise,propertyType,amenities,asset])=>{
 const svg=await readFile(new URL('../public/showcase/'+asset,import.meta.url));
 const image=await sharp(svg).resize({width:1200}).webp({quality:78}).toBuffer(),thumbnail=await sharp(svg).resize({width:400}).webp({quality:70}).toBuffer(),meta=await sharp(image).metadata(),pid=new O();
 return {property:{_id:pid,ownerId:owner,slug,name,city,maxGuests,hourlyRatePaise,propertyType,amenities,description:'Fictional showcase property. Original concept illustration, not a photograph or a real rental offer. Sandbox only.',status:'published',publicationMode:'test',editRevision:1,reservationVersion:0,showcaseFixture:true,createdAt:now,updatedAt:now},media:{_id:new O(),propertyId:pid,ownerId:owner,status:'approved',revision:1,createdAt:now,image:new Binary(image),thumbnail:new Binary(thumbnail),width:meta.width,height:meta.height,bytes:image.length,sha256:createHash('sha256').update(image).digest('hex'),showcaseFixture:true}}
}));
const {client,db}=await connectMongo();try{
 // Never overwrite or mix fixtures into an existing database, even if local.
 for(const name of Object.keys(collections))if(await db.collection(name).findOne({}, {projection:{_id:1}}))throw Error('Use a fresh dedicated local replica-set database; no data changed');
 await initializeMongo(db);
 const session=client.startSession();try{await session.withTransaction(async()=>{const opts={session};for(const name of ['users','properties'])if(await db.collection(name).findOne({},opts))throw Error('Database no longer empty');
 await db.collection('users').insertMany(users,opts);
 await db.collection('owner_verifications').insertOne({ownerId:owner,status:'approved',revision:1,showcaseFixture:true},opts);
 for(const {property,media} of assets){await db.collection('properties').insertOne(property,opts);await db.collection('property_media').insertOne(media,opts);await db.collection('property_publications').insertOne({propertyId:property._id,ownerId:owner,status:'published',revision:1,editRevision:1,inventoryVersion:0,updatedAt:now,showcaseFixture:true},opts)}
 },{readConcern:{level:'snapshot'},writeConcern:{w:'majority'}})}finally{await session.endSession()}
 console.log('Seeded 3 labeled fictional properties and 3 isolated demo accounts. Passwords remain in ignored .showcase/local.env.');
}finally{await client.close()}
