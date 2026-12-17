'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import Navbar from '@/components/navbar';
import Footer from '@/components/footer';
import BusinessPreferences from '@/components/business-preferences';
import WorkflowInbox from '@/components/workflow-inbox';
import DashboardAnalytics from '@/components/dashboard-analytics';
import {ArrowUpRight,AudioLines,CalendarDays} from 'lucide-react';
import ReservationList from '@/components/reservation-list';
import {useAuth} from '@/lib/authContext';
import {request} from '@/lib/api';
export default function UserDashboard(){const {user,loading}=useAuth();return <UserDashboardBody key={user?.id||'anonymous'} user={user} loading={loading}/>;}
function UserDashboardBody({user,loading}){
 const [testCheckout,setTestCheckout]=useState(false);
 useEffect(()=>{if(!user)return;const abort=new AbortController();request('/payment-capabilities','GET',undefined,abort.signal).then(r=>{if(!abort.signal.aborted)setTestCheckout(r.testCheckout===true)}).catch(()=>{});return()=>abort.abort()},[user?.id]);
 const [reservations,setReservations]=useState(null),[message,setMessage]=useState(''),[name,setName]=useState(''),[phone,setPhone]=useState('');
 useEffect(()=>{if(!user)return;let active=true;setName(user.name);setPhone(user.phone||'');request('/reservations').then(r=>{if(active)setReservations(r.reservations)}).catch(e=>{if(active)setMessage(e.message)});return()=>{active=false}},[user]);
 async function save(e){e.preventDefault();try{await request('/profile','PATCH',{name,phone});setMessage('Profile saved.')}catch(e){setMessage(e.message)}}
 return <><Navbar/><main className="ff-shell pt-28 pb-16">{loading?<p>Checking session…</p>:!user?<Link href="/auth/login" className="underline">Sign in</Link>:<><header className="ff-entrance rounded-[2rem] bg-[#102d24] p-7 text-[#f7f4eb] sm:p-10"><p className="ff-kicker text-[#b4d6b5]">Your FunFarm journal</p><h1 className="ff-display mt-4 text-[clamp(2.8rem,6vw,5rem)]">Welcome, {user.name}.</h1><p className="mt-4 text-[#d7e4d7]">Your reservations, upcoming escapes and personal preferences.</p><div className="mt-6 flex flex-wrap gap-3"><Link href="/search" className="ff-button bg-[#f7f4eb] text-[#102d24]">Find a stay <ArrowUpRight size={16}/></Link><Link href="/ai-assistant" className="ff-button border-white/40 text-white"><AudioLines size={18}/> Ask the concierge</Link></div></header><div className="my-9"><DashboardAnalytics scope="customer"/></div><div className="my-9"><WorkflowInbox allowSupport/></div><div className="my-9"><BusinessPreferences/></div><Link href="/owner/apply" className="ff-button ff-button-outline">Owner application and status <ArrowUpRight size={16}/></Link><h2 className="mt-10 mb-4 flex items-center gap-2 font-serif text-3xl"><CalendarDays size={23}/> Your reservations</h2><p className="mb-4 text-sm text-muted-foreground">Latest 100 reservations.</p>{reservations===null?<p>{message?'Unable to load reservations.':'Loading reservations…'}</p>:<ReservationList reservations={reservations} testCheckout={testCheckout}/>}<h2 className="mt-10 mb-4 font-serif text-3xl">Your profile</h2><form onSubmit={save} className="grid max-w-lg gap-4 rounded-2xl border bg-card p-5"><label>Name<input required value={name} onChange={e=>setName(e.target.value)} className="mt-2 block w-full rounded-xl border bg-background p-3"/></label><label>Phone<input value={phone} onChange={e=>setPhone(e.target.value)} className="block w-full rounded border bg-background p-2"/></label><button className="ff-button ff-button-primary">Save profile</button></form>{message&&<p role="status" className="mt-4">{message}</p>}<Link href="/search" className="mt-8 block underline">Browse properties</Link></>}</main><Footer/></>;
}
