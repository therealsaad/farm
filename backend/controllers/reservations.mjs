import {holdReservation} from '../services/reservations.mjs';
import {wrap,effectiveReservation} from '../utils/http.mjs';
export function createReservationsController({client,db,enablePropertyDiscovery}){
 const handleHold=wrap(async(req,res)=>{
  const reservation=await holdReservation(client,db,req.user._id,req.body,{allowTestPublication:enablePropertyDiscovery});
  res.status(201).json({success:true,reservation});
 });
 const handleList=wrap(async(req,res)=>{
  const list=await db.collection('reservations').find({guestId:req.user._id}).sort({createdAt:-1}).limit(100).toArray();
  const now=new Date();res.json({success:true,reservations:list.map(r=>effectiveReservation(r,now))});
 });
 return {hold:handleHold,list:handleList};
}
