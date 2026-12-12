import {request} from './api';
const view=u=>{const [firstName,...rest]=u.name.split(/\s+/);return {...u,firstName,lastName:rest.join(' ')}};
export const userProfilesDB={
 async fetchProfile(){return view((await request('/profile')).user)},
 async updateProfile(_id,updates){try{const {user}=await request('/profile','PATCH',{name:updates.name||[updates.firstName,updates.lastName].filter(Boolean).join(' '),phone:updates.phone});return {success:true,data:view(user)}}catch(e){return {success:false,error:e.message}}}
};
