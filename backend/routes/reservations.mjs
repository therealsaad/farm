import express from 'express';

import {createReservationsController} from '../controllers/reservations.mjs';
export function createReservationsRouter(context){
 const {protect}=context;
 const router=express.Router(),controller=createReservationsController(context);
 router.post('/api/reservations/hold',protect,controller.hold);
 router.get('/api/reservations',protect,controller.list);

 return router;
}
