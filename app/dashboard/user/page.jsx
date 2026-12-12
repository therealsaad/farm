'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import Navbar from '@/components/navbar';
import ReservationList from '@/components/reservation-list';
import {useAuth} from '@/lib/authContext';
import {request} from '@/lib/api';
export default function UserDashboard(){const {user,loading}=useAuth();return <UserDashboardBody key={user?.id||'anonymous'} user={user} loading={loading}/>;}
function UserDashboardBody({user,loading}){
 const [testCheckout,setTestCheckout]=useState(false);
 useEffect(()=>{if(!user)return;const abort=new AbortController();request('/payment-capabilities','GET',undefined,abort.signal).then(r=>setTestCheckout(r.testCheckout===true)).catch(()=>{});return()=>abort.abort()},[user?.id]);
 const [reservations,setReservations]=useState(null),[message,setMessage]=useState(''),[name,setName]=useState(''),[phone,setPhone]=useState('');
 useEffect(()=>{if(!user)return;let active=true;setName(user.name);setPhone(user.phone||'');request('/reservations').then(r=>{if(active)setReservations(r.reservations)}).catch(e=>{if(active)setMessage(e.message)});return()=>{active=false}},[user]);
 async function save(e){e.preventDefault();try{await request('/profile','PATCH',{name,phone});setMessage('Profile saved.')}catch(e){setMessage(e.message)}}
 return <main><Navbar/><section className="mx-auto max-w-4xl px-5 pt-28 pb-16">{loading?<p>Checking session…</p>:!user?<Link href="/auth/login" className="underline">Sign in</Link>:<><h1 className="text-3xl font-semibold">Welcome, {user.name}</h1><Link href="/owner/apply" className="mt-5 inline-block rounded-lg border px-4 py-2">Owner application and status</Link><h2 className="mt-8 mb-4 text-xl font-semibold">Your reservations</h2>{reservations===null?<p>{message?'Unable to load reservations.':'Loading reservations…'}</p>:<ReservationList reservations={reservations} testCheckout={testCheckout}/>}<h2 className="mt-8 mb-4 text-xl font-semibold">Profile</h2><form onSubmit={save} className="grid gap-3 max-w-md"><label>Name<input required value={name} onChange={e=>setName(e.target.value)} className="block w-full rounded border bg-background p-2"/></label><label>Phone<input value={phone} onChange={e=>setPhone(e.target.value)} className="block w-full rounded border bg-background p-2"/></label><button className="rounded bg-primary p-2 text-primary-foreground">Save profile</button></form>{message&&<p role="status" className="mt-4">{message}</p>}<Link href="/search" className="mt-8 block underline">Browse properties</Link></>}</section></main>;
}
