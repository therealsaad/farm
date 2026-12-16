import {uploadMedia,listMedia,readMedia,moderationQueue,moderateMedia} from '../services/property-media.mjs';
import {wrap} from '../utils/http.mjs';
export function createPropertyMediaController({client,db,enablePropertyMedia,rate}){
 const handleCapabilities=(_req,res)=>res.json({success:true,enabled:enablePropertyMedia});
 const handleList=wrap(async(req,res)=>res.json({success:true,media:await listMedia(db,req.user._id,req.params.propertyId)}));
 const handleUpload=wrap(async(req,res)=>{
   const result=await uploadMedia(client,db,req.user._id,req.params.propertyId,req.body,req.get('content-type'));res.status(result.duplicate?200:201).json({success:true,...result});
  });
 const handleImage=wrap(async(req,res)=>{
   const bytes=await readMedia(db,req.user._id,req.user.role,req.params.mediaId,req.params.variant);res.set('Content-Type','image/webp');res.set('Content-Disposition','inline');res.send(bytes);
  });
 const handleReviews=wrap(async(req,res)=>res.json({success:true,...await moderationQueue(db,req.user._id,req.query.cursor)}));
 const handleModerate=wrap(async(req,res)=>{
   await rate('property-media-review:'+String(req.user._id),60);res.json({success:true,...await moderateMedia(client,db,req.user._id,req.params.mediaId,req.body)});
  });
 return {capabilities:handleCapabilities,list:handleList,upload:handleUpload,image:handleImage,reviews:handleReviews,moderate:handleModerate};
}
