import dotenv from 'dotenv';
import {fileURLToPath} from 'node:url';
import {connectMongo} from './db/mongo-foundation.mjs';
import {createApp} from './app.mjs';
dotenv.config({path:fileURLToPath(new URL('./.env',import.meta.url))});
dotenv.config();
const production=process.env.NODE_ENV==='production';
let client;
try{
 const origin=process.env.FRONTEND_URL||(!production?'http://localhost:3000':null);
 if(!origin||(production&&!origin.startsWith('https://')))throw Error('Configure HTTPS FRONTEND_URL');
 const connection=await connectMongo();client=connection.client;
 const app=createApp({...connection,frontendOrigin:new URL(origin).origin,secureCookies:production});
 const server=app.listen(Number(process.env.PORT||5000),()=>console.log('FunFarm API ready'));
 for(const sig of ['SIGINT','SIGTERM'])process.once(sig,()=>server.close(async()=>{await client.close();process.exit(0);}));
}catch(error){console.error('API startup failed:',error.name);await client?.close();process.exitCode=1;}
