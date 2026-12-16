import express from 'express';

import {requireSuperadmin} from '../middleware/auth.js';
import {createOwnerOnboardingController} from '../controllers/owner-onboarding.mjs';
export function createOwnerOnboardingRouter(context){
 const {enableOwnerOnboarding,protect}=context;
 const router=express.Router(),controller=createOwnerOnboardingController(context);
 router.get('/api/owner-onboarding/capabilities',protect,controller.capabilities);
 if(enableOwnerOnboarding){
  router.get('/api/owner-onboarding/application',protect,controller.readApplication);
  router.post('/api/owner-onboarding/application',protect,controller.submitApplication);
  router.get('/api/owner-onboarding/reviews',protect,requireSuperadmin,controller.listReviews);
  router.post('/api/owner-onboarding/reviews/:applicationId',protect,requireSuperadmin,controller.review);
 }

 return router;
}
