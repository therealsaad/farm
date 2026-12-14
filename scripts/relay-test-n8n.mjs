import dotenv from 'dotenv';
import {fileURLToPath} from 'node:url';
import {connectMongo} from '../backend/db/mongo-foundation.mjs';
import {assertTestOrderMode} from '../backend/services/test-payment-orders.mjs';
import {relayOne} from '../backend/services/test-n8n-relay.mjs';
dotenv.config({path:fileURLToPath(new URL('../backend/.env',import.meta.url))});
dotenv.config();
let client;
try{
 assertTestOrderMode();
 if(process.env.FUNFARM_ENABLE_N8N_RELAY!=='true')throw Error('Relay disabled');
 const conn=await connectMongo();client=conn.client;
 const result=await relayOne(conn.db,{secret:process.env.FUNFARM_N8N_RELAY_KEY});
 console.log(JSON.stringify(result));
 if(['retry','failed','lease_lost'].includes(result.status))process.exitCode=1;
}catch{console.error('Sandbox relay unavailable; check local configuration.');process.exitCode=1}
finally{await client?.close()}
