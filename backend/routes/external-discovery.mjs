import express from 'express';

import {createExternalDiscoveryController} from '../controllers/external-discovery.mjs';
export function createExternalDiscoveryRouter(context){
 const {externalPlaces,protect}=context;
 const router=express.Router(),controller=createExternalDiscoveryController(context);
 router.get('/api/external-discovery/capabilities',protect,controller.capabilities);
 if(externalPlaces){
  router.post('/api/external-discovery/search',protect,controller.search);
  router.post('/api/external-discovery/photo',protect,controller.photo);
 }

 return router;
}
