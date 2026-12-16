import express from 'express';

import {createOwnerPropertiesController} from '../controllers/owner-properties.mjs';
export function createOwnerPropertiesRouter(context){
 const {enableOwnerProperties,protect}=context;
 const router=express.Router(),controller=createOwnerPropertiesController(context);
 router.get('/api/owner-properties/capabilities',protect,controller.capabilities);
 if(enableOwnerProperties){
  router.get('/api/owner-properties',protect,controller.list);
  router.get('/api/owner-properties/:propertyId',protect,controller.read);
  router.post('/api/owner-properties',protect,controller.create);
  router.patch('/api/owner-properties/:propertyId',protect,controller.update);
  router.delete('/api/owner-properties/:propertyId',protect,controller.archive);
 }

 return router;
}
