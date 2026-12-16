import {assertOwnerOnboardingMode,readOwnerApplication,submitOwnerApplication,listOwnerApplications,reviewOwnerApplication} from '../services/owner-onboarding.mjs';
import {wrap} from '../utils/http.mjs';
export function createOwnerOnboardingController({client,db,enableOwnerOnboarding,rate}){
 const handleCapabilities=(_req,res)=>res.json({success:true,enabled:enableOwnerOnboarding});
 const handleReadApplication=wrap(async(req,res)=>{
   res.json({success:true,application:await readOwnerApplication(db,req.user._id),role:req.user.role});
  });
 const handleSubmitApplication=wrap(async(req,res)=>{
   await rate('owner-apply:'+String(req.user._id),10);
   const result=await submitOwnerApplication(client,db,req.user._id,req.body);
   res.status(result.duplicate?200:201).json({success:true,...result});
  });
 const handleListReviews=wrap(async(req,res)=>{
   res.json({success:true,...await listOwnerApplications(db,req.user._id,{status:req.query.status??'pending',cursor:req.query.cursor})});
  });
 const handleReview=wrap(async(req,res)=>{
   await rate('owner-review:'+String(req.user._id),60);
   res.json({success:true,...await reviewOwnerApplication(client,db,req.user._id,req.params.applicationId,req.body)});
  });
 return {capabilities:handleCapabilities,readApplication:handleReadApplication,submitApplication:handleSubmitApplication,listReviews:handleListReviews,review:handleReview};
}
