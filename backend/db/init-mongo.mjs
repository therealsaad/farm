import dotenv from 'dotenv';
import {fileURLToPath} from 'node:url';
import {connectMongo,initializeMongo} from './mongo-foundation.mjs';
dotenv.config({path:fileURLToPath(new URL('../.env',import.meta.url))});
dotenv.config();
let client;
try{
 const connection=await connectMongo();client=connection.client;
 const names=await initializeMongo(connection.db);
 console.log('Initialized '+connection.db.databaseName+': '+names.join(', '));
}catch(error){console.error('Initialization failed. Check Atlas credentials, network permissions and existing schema. Code:',error.code??error.name);process.exitCode=1;}
finally{await client?.close();}
