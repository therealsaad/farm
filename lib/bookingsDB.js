import {request} from './api';
export const bookingsDB={
 async createBooking(_userId,propertyId,input){try{return await request('/reservations/hold','POST',{propertyId,startsAt:input.startsAt,endsAt:input.endsAt,guests:input.guests,requestId:input.requestId})}catch(e){return {success:false,error:e.message}}},
 async getUserBookings(){try{return {success:true,bookings:(await request('/reservations')).reservations}}catch(e){return {success:false,bookings:[],error:e.message}}}
};
