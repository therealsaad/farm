import express from 'express';

import {createDashboardsController} from '../controllers/dashboards.mjs';
export function createDashboardsRouter(context){
 const {protect}=context;
 const router=express.Router(),controller=createDashboardsController(context);
 router.get('/api/dashboard/analytics',protect,controller.analytics);
 router.get('/api/dashboard/automation',protect,controller.automation);
 router.get('/api/management',protect,controller.management);
 router.get('/api/dashboard/runtime',protect,controller.runtime);

 return router;
}
