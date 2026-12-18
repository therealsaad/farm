import {wrap} from '../utils/http.mjs';
export function createHealthController({readiness}){const ready=wrap(async(_req,res)=>{const success=await readiness.check();if(!success)res.set('Retry-After','5');res.status(success?200:503).json({success})});return {health:ready,ready,live:(_req,res)=>res.json({success:true})}}
