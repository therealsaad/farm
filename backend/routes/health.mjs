import express from 'express';

import {createHealthController} from '../controllers/health.mjs';
export function createHealthRouter(context){
 const {}=context;
 const router=express.Router(),controller=createHealthController(context);
 router.get('/api/health',controller.health);

 return router;
}
