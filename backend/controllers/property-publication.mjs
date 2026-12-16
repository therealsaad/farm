import {getPublication,submitPublication,reviewQueue,reviewPublication} from '../services/property-publication.mjs';
import {wrap} from '../utils/http.mjs';
export function createPropertyPublicationController({client,db,enablePropertyDiscovery,rate}){
 const handleCapabilities=(_req,res)=>res.json({success:true,enabled:enablePropertyDiscovery});
 const handleRead=wrap(async(req,res)=>res.json({success:true,property:await getPublication(db,req.user._id,req.params.propertyId)}));
 const handleSubmit=wrap(async(req,res)=>{await rate('publish-submit:'+String(req.user._id),30);res.json({success:true,property:await submitPublication(client,db,req.user._id,req.params.propertyId,req.body)});});
 const handleReviews=wrap(async(req,res)=>res.json({success:true,...await reviewQueue(db,req.user._id,req.query)}));
 const handleReview=wrap(async(req,res)=>{await rate('publish-review:'+String(req.user._id),60);res.json({success:true,property:await reviewPublication(client,db,req.user._id,req.params.propertyId,req.body)});});
 return {capabilities:handleCapabilities,read:handleRead,submit:handleSubmit,reviews:handleReviews,review:handleReview};
}
