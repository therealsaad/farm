import express from 'express';
import {fail} from '../utils/http.mjs';
export function installHeaders(app){
 app.disable('x-powered-by');
 app.use((req,res,next)=>{
  res.set('Cache-Control','no-store');res.set('X-Content-Type-Options','nosniff');
  next();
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
 app.use((err,_req,res,_next)=>{const status=Number.isInteger(err.status)&&err.status>=400&&err.status<500?err.status:500;if(status===500)console.error('API error:',err.name);res.status(status).json({success:false,message:status===500?'Internal service error':err.message});});
}
