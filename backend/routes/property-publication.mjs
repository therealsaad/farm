import express from 'express';

import {createPropertyPublicationController} from '../controllers/property-publication.mjs';
export function createPropertyPublicationRouter(context){
 const {enablePropertyDiscovery,protect}=context;
 const router=express.Router(),controller=createPropertyPublicationController(context);
 router.get('/api/property-publication/capabilities',protect,controller.capabilities);
 if(enablePropertyDiscovery){
  router.get('/api/property-publication/owner/:propertyId',protect,controller.read);
  router.post('/api/property-publication/owner/:propertyId',protect,controller.submit);
  router.get('/api/property-publication/reviews',protect,controller.reviews);
  router.post('/api/property-publication/reviews/:propertyId',protect,controller.review);
 }

 return router;
}
