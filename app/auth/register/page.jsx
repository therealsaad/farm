'use client';
import {useState,useRef} from 'react';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {Leaf,Loader2} from 'lucide-react';
import {authAPI} from '@/lib/api';
import {useAuth} from '@/lib/authContext';
export default function RegisterPage(){
 const router=useRouter(),{register}=useAuth(),working=useRef(false);
 const [intent,setIntent]=useState('guest'),[name,setName]=useState(''),[email,setEmail]=useState(''),[password,setPassword]=useState(''),[confirmPassword,setConfirmPassword]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 async function submit(e){
  e.preventDefault();if(working.current)return;
  if(password!==confirmPassword){setError('Passwords do not match.');return}
  working.current=true;setBusy(true);setError('');
  try{const {user}=await authAPI.register(name,email,password,confirmPassword);register(user);router.push(intent==='owner'?'/owner/apply':'/dashboard/user');}
  catch(e){setError(e.message)}finally{working.current=false;setBusy(false)}
 }
 const input='block w-full rounded-xl border bg-background p-3 mt-1';
 return <main className="grid min-h-screen lg:grid-cols-2">
  <aside className="hidden bg-primary p-12 text-primary-foreground lg:flex lg:flex-col lg:justify-between"><Link href="/" className="flex items-center gap-2 text-2xl font-semibold"><Leaf/> FunFarm</Link><div className="max-w-md"><h2 className="text-4xl font-semibold">A new way to discover private getaways.</h2><p className="mt-4 leading-relaxed">Create a guest account or explore the owner application process.</p></div><p className="text-sm">Property listings require review before publication.</p></aside>
  <section className="flex items-center justify-center px-5 py-12"><div className="w-full max-w-md"><Link href="/" className="mb-6 flex items-center gap-2 font-semibold lg:hidden"><Leaf/> FunFarm</Link><h1 className="text-3xl font-semibold">Create your account</h1><p className="mt-2 text-sm text-muted-foreground">All new accounts start as guests. Owner privileges require approval.</p><form onSubmit={submit} className="mt-6 space-y-4">
   <fieldset className="space-y-2"><legend className="text-sm font-medium">I want to</legend><div className="grid grid-cols-2 gap-2">{[['guest','Explore properties'],['owner','Explore owner onboarding']].map(([value,label])=><label key={value} className="flex items-center gap-2 rounded-lg border p-3 text-sm"><input type="radio" name="intent" value={value} checked={intent===value} onChange={()=>setIntent(value)}/>{label}</label>)}</div></fieldset>
   <label className="block text-sm">Name<input autoComplete="name" required minLength={2} maxLength={100} className={input} value={name} onChange={e=>setName(e.target.value)}/></label>
   <label className="block text-sm">Email<input autoComplete="email" required type="email" className={input} value={email} onChange={e=>setEmail(e.target.value)}/></label>
   <label className="block text-sm">Password<input autoComplete="new-password" required minLength={8} type="password" className={input} value={password} onChange={e=>setPassword(e.target.value)}/></label>
   <label className="block text-sm">Confirm password<input autoComplete="new-password" required minLength={8} type="password" className={input} value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)}/></label>
   {error&&<p role="alert" className="text-sm text-destructive">{error}</p>}
   <button disabled={busy} className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary p-3 font-medium text-primary-foreground disabled:opacity-50">{busy&&<Loader2 aria-hidden="true" className="h-4 w-4 motion-safe:animate-spin"/>}{busy?'Creating account…':'Create account'}</button>
   </form><p className="mt-5 text-sm">Already registered? <Link href="/auth/login" className="underline">Sign in</Link></p></div></section>
 </main>
}
