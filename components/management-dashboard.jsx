'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import Navbar from '@/components/navbar';
import ReservationList from '@/components/reservation-list';
import {useAuth} from '@/lib/authContext';
import {request} from '@/lib/api';
export default function ManagementDashboard({platform=false}){const {user,loading}=useAuth();return <ManagementBody key={(user?.id||'anonymous')+':'+(user?.role||'none')} user={user} loading={loading} platform={platform}/>;}
function ManagementBody({user,loading,platform}){
 const allowed=platform?user?.role==='superadmin':['admin','superadmin'].includes(user?.role);
 const [publication,setPublication]=useState(false);
 useEffect(()=>{if(!platform||!allowed)return;const c=new AbortController();request('/property-publication/capabilities','GET',undefined,c.signal).then(r=>setPublication(r.enabled===true)).catch(()=>{});return()=>c.abort()},[platform,allowed,user?.id]);
 const [propertyMedia,setPropertyMedia]=useState(false);
 useEffect(()=>{if(!platform||!allowed)return;const c=new AbortController();request('/property-media/capabilities','GET',undefined,c.signal).then(r=>setPropertyMedia(r.enabled===true)).catch(()=>{});return()=>c.abort()},[platform,allowed,user?.id]);
 const [ownerProperties,setOwnerProperties]=useState(false);
 useEffect(()=>{if(platform||user?.role!=='admin')return;const c=new AbortController();request('/owner-properties/capabilities','GET',undefined,c.signal).then(r=>setOwnerProperties(r.enabled===true)).catch(()=>{});return()=>c.abort()},[platform,user?.id,user?.role]);
 const [ownerOnboarding,setOwnerOnboarding]=useState(false);
 useEffect(()=>{if(!platform||!allowed)return;const c=new AbortController();request('/owner-onboarding/capabilities','GET',undefined,c.signal).then(r=>setOwnerOnboarding(r.enabled===true)).catch(()=>{});return()=>c.abort()},[platform,allowed,user?.id]);
 const [testOperations,setTestOperations]=useState(false);
 useEffect(()=>{if(!platform||!allowed)return;const c=new AbortController();request('/payment-capabilities','GET',undefined,c.signal).then(r=>setTestOperations(r.testOperations===true)).catch(()=>{});return()=>c.abort()},[platform,allowed,user?.id]);
 const [data,setData]=useState(null),[error,setError]=useState('');
 useEffect(()=>{if(!allowed)return;let active=true;request('/management').then(r=>{if(active)setData(r)}).catch(e=>{if(active)setError(e.message)});return()=>{active=false}},[allowed,user?.id]);
 return <main><Navbar/><section className="mx-auto max-w-5xl px-5 pt-28 pb-16"><h1 className="text-3xl font-semibold">{platform?'Platform':'Owner'} dashboard</h1>{loading?<p>Checking session…</p>:!allowed?<Link href="/auth/login" className="underline">Authorized sign-in required</Link>:error?<p role="alert">{error}</p>:!data?<p>Loading operational data…</p>:<>{ownerProperties&&<Link className="my-5 mr-3 inline-block rounded-lg border px-4 py-2" href="/dashboard/admin/properties">Manage property drafts</Link>}{publication&&<Link className="my-5 mr-3 inline-block rounded-lg border px-4 py-2" href="/dashboard/superadmin/listings">Review property listings</Link>}{propertyMedia&&<Link className="my-5 mr-3 inline-block rounded-lg border px-4 py-2" href="/dashboard/superadmin/media">Review property photos</Link>}{ownerOnboarding&&<Link className="my-5 mr-3 inline-block rounded-lg border px-4 py-2" href="/dashboard/superadmin/owners">Review owner applications</Link>}{testOperations&&<Link className="my-5 inline-block rounded-lg border px-4 py-2" href="/dashboard/superadmin/payments">Manage test payments</Link>}<h2 className="my-5 text-xl font-semibold">Properties</h2>{data.properties.length?data.properties.map(p=><p key={p._id}>{p.name} · {p.city} · {p.status}</p>):<p>No properties found.</p>}<h2 className="my-5 text-xl font-semibold">Reservations</h2><ReservationList reservations={data.reservations}/></>}</section></main>;
}
