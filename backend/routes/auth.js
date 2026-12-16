import express from 'express';

import {createAuthController} from '../controllers/authController.js';
export function createAuthRouter(context){
 const {protect}=context;
 const router=express.Router(),controller=createAuthController(context);
 router.post('/api/auth/register',controller.register);
 router.post('/api/auth/login',controller.login);
 router.get('/api/auth/verify',protect,controller.verify);
 router.post('/api/auth/logout',controller.logout);
 router.get('/api/profile',protect,controller.profile);
 router.patch('/api/profile',protect,controller.updateProfile);

 return router;
}
