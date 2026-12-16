import {randomBytes} from 'node:crypto';
import {hash,fail,safeUser,wrap,cookieName,sessionMs,tokenHash} from '../utils/http.mjs';
export function createSessionMiddleware({db,secureCookies}){
 const users=db.collection('users'),sessions=db.collection('sessions');
 const cookieOptions={httpOnly:true,secure:secureCookies,sameSite:'lax',path:'/'};
 async function issue(req,res,user){
  const previous=tokenHash(req);if(previous)await sessions.deleteOne({tokenHash:previous});
  const token=randomBytes(32).toString('hex'),now=new Date();
  await sessions.insertOne({tokenHash:hash(token),userId:user._id,createdAt:now,expiresAt:new Date(+now+sessionMs)});
  res.cookie(cookieName,token,{...cookieOptions,maxAge:sessionMs});
  return safeUser(user);
 }
 const protect=wrap(async(req,res,next)=>{
  const h=tokenHash(req);if(!h)throw fail(401,'Sign in required');
  const session=await sessions.findOne({tokenHash:h,expiresAt:{$gt:new Date()}});
  if(!session)throw fail(401,'Session expired');
  const user=await users.findOne({_id:session.userId},{projection:{password:0}});
  if(!user||user.disabled===true)throw fail(401,'Account unavailable');
  req.user=user;req.session=session;next();
 });
 return {users,sessions,cookieOptions,issue,protect};
}
export const requireSuperadmin=(req,_res,next)=>req.user.role==='superadmin'?next():next(fail(403,'Superadmin access required'));
