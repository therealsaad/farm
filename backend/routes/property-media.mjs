import express from 'express';
import {MAX_UPLOAD_BYTES} from '../services/property-image.mjs';
import {fail,wrap} from '../utils/http.mjs';
import {createPropertyMediaController} from '../controllers/property-media.mjs';
export function createPropertyMediaRouter(context){
 const {enablePropertyMedia,protect,rate}=context;
 const router=express.Router(),controller=createPropertyMediaController(context);
 router.get('/api/property-media/capabilities',protect,controller.capabilities);
 if(enablePropertyMedia){
  router.get('/api/property-media/properties/:propertyId',protect,controller.list);
  router.post('/api/property-media/properties/:propertyId',protect,wrap(async(req,_res,next)=>{
   await rate('property-media-upload:'+String(req.user._id),30);
   if(!['image/jpeg','image/png','image/webp'].includes(req.get('content-type')))throw fail(415,'Only JPEG, PNG and WebP accepted');
   if(req.get('content-encoding')&&req.get('content-encoding')!=='identity')throw fail(415,'Compressed request unsupported');
   next();
  }),express.raw({type:['image/jpeg','image/png','image/webp'],limit:MAX_UPLOAD_BYTES,inflate:false}),controller.upload);
  router.get('/api/property-media/images/:mediaId/:variant',protect,controller.image);
  router.get('/api/property-media/reviews',protect,controller.reviews);
  router.post('/api/property-media/reviews/:mediaId',protect,controller.moderate);
 }

 return router;
}
