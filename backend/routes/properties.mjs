import express from 'express';
import {searchProperties,propertyDetail,publicPhoto,availability} from '../services/property-discovery.mjs';
import {createPropertiesController} from '../controllers/properties.mjs';
export function createPropertiesRouter(context){
 const {}=context;
 const router=express.Router(),controller=createPropertiesController(context);
 router.get('/api/properties',controller.search);
 router.get('/api/properties/:slug',controller.detail);
 router.get('/api/properties/:slug/availability',controller.availability);
 router.get('/api/public-property-photos/:mediaId/:variant',controller.photo);

 return router;
}
