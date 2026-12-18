import express from 'express';
import {fail} from '../utils/http.mjs';
export function installHeaders(app,runtime){
 app.disable('x-powered-by');
 app.use((req,res,next)=>{
  res.set('Cache-Control','no-store');res.set('X-Content-Type-Options','nosniff');
  res.set('Referrer-Policy','no-referrer');res.set('X-Frame-Options','DENY');
  const probe=['/api/health','/api/health/live','/api/health/ready'].includes(req.path)&&['GET','HEAD'].includes(req.method);
  const trace=runtime.beginRequest({probe});res.set('X-Request-Id',trace.id);
  res.once('finish',()=>trace.finish(res.statusCode));res.once('close',()=>trace.finish(res.statusCode,!res.writableFinished));
  if(!trace.allowed){res.set('Retry-After','5');return res.status(503).json({success:false,message:'Service temporarily unavailable'})}next();
 });
}
export function installBrowserMiddleware(app,frontendOrigin){
 app.use((req,_res,next)=>{
  if(!['GET','HEAD','OPTIONS'].includes(req.method)&&req.get('origin')!==frontendOrigin)return next(fail(403,'Untrusted request origin'));
  next();
 });
 app.use(express.json({limit:'32kb'}));
}
export function installErrorHandlers(app){
 app.use((_req,_res,next)=>next(fail(404,'Not found')));
 app.use((err,_req,res,next)=>{if(res.headersSent)return next(err);const status=Number.isInteger(err.status)&&err.status>=400&&err.status<500?err.status:err.status===503?503:500;if(status>=500)console.error('API request failed:',res.get('X-Request-Id')||'unknown');if(status===503)res.set('Retry-After','5');res.status(status).json({success:false,message:status===503?'Service temporarily unavailable':status===500?'Internal service error':err.message});});
}
