import {hash,fail} from '../utils/http.mjs';
export function createRateLimiter(db){
 async function rate(key,max=10){
  const now=Date.now(),window=Math.floor(now/600000);
  const k=hash(key+':'+window),col=db.collection('auth_rate_limits');
  let r;
  try{r=await col.findOneAndUpdate({key:k},{$inc:{count:1},$setOnInsert:{expiresAt:new Date((window+2)*600000)}},{upsert:true,returnDocument:'after'});}
  catch(e){if(e.code!==11000)throw e;r=await col.findOneAndUpdate({key:k},{$inc:{count:1}},{returnDocument:'after'});}
  if((r?.value??r)?.count>max)throw fail(429,'Too many attempts. Try again later.');
 }
 return rate;
}
