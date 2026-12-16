import bcrypt from 'bcryptjs';
import {hash,fail,safeUser,wrap,cookieName,validEmail,validPassword,tokenHash} from '../utils/http.mjs';
export function createAuthController({users,sessions,cookieOptions,issue,rate}){
 const handleRegister=wrap(async(req,res)=>{
  const {name,email,password,confirmPassword}=req.body||{};
  if(typeof name!=='string'||name.trim().length<2||name.trim().length>100||!validEmail(email)||!validPassword(password)||password!==confirmPassword)throw fail(400,'Invalid registration details');
  const normalized=email.trim().toLowerCase();await rate('register:'+normalized,5);await rate('register:global',300);
  const user={name:name.trim(),email:normalized,password:await bcrypt.hash(password,12),role:'user',createdAt:new Date()};
  try{user._id=(await users.insertOne(user)).insertedId;}catch(e){if(e.code===11000)throw fail(409,'Account already exists');throw e;}
  res.status(201).json({success:true,user:await issue(req,res,user)});
 });
 const handleLogin=wrap(async(req,res)=>{
  const {email,password}=req.body||{};
  if(!validEmail(email)||typeof password!=='string'||Buffer.byteLength(password)>72)throw fail(401,'Invalid credentials');
  const normalized=email.trim().toLowerCase();await rate('login:'+normalized);await rate('login:global',1000);
  const user=await users.findOne({email:normalized});
  // A valid fixed bcrypt hash equalizes the missing-account comparison path.
  const digest=user?.password||'$2b$12$C6UzMDM.H6dfI/f/IKcEe.8Tbfzk8x8qW8HlaA3UGZ6LPgKg1H8Ey';
  const matches=await bcrypt.compare(password,digest);
  if(!user||user.disabled===true||!matches)throw fail(401,'Invalid credentials');
  res.json({success:true,user:await issue(req,res,user)});
 });
 const handleVerify=(req,res)=>res.json({success:true,user:safeUser(req.user)});
 const handleLogout=wrap(async(req,res)=>{
  const h=tokenHash(req);if(h)await sessions.deleteOne({tokenHash:h});
  res.clearCookie(cookieName,cookieOptions);res.json({success:true});
 });
 const handleProfile=(req,res)=>res.json({success:true,user:safeUser(req.user)});
 const handleUpdateProfile=wrap(async(req,res)=>{
  const fields={};
  if(typeof req.body?.name==='string'&&req.body.name.trim().length>=2&&req.body.name.trim().length<=100)fields.name=req.body.name.trim();
  if(typeof req.body?.phone==='string'&&/^[+0-9 ()-]{0,25}$/.test(req.body.phone))fields.phone=req.body.phone;
  if(!Object.keys(fields).length)throw fail(400,'No valid editable fields');
  await users.updateOne({_id:req.user._id},{$set:fields});
  res.json({success:true,user:safeUser({...req.user,...fields})});
 });
 return {register:handleRegister,login:handleLogin,verify:handleVerify,logout:handleLogout,profile:handleProfile,updateProfile:handleUpdateProfile};
}
