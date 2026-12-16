
import {wrap} from '../utils/http.mjs';
export function createHealthController({db}){
 const handleHealth=wrap(async(_req,res)=>{await db.command({ping:1});res.json({success:true});});
 return {health:handleHealth};
}
