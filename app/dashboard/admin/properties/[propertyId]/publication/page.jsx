'use client';
import {use,useEffect,useRef,useState} from 'react';
import Link from 'next/link';
import Navbar from '@/components/navbar';
import {useAuth} from '@/lib/authContext';
import {request} from '@/lib/api';
export default function Page({params}){const {propertyId}=use(params),{user,loading}=useAuth();return <main><Navbar/><section className="mx-auto max-w-3xl px-5 pb-16 pt-28">{loading?<p>Checking session…</p>:user?.role!=='admin'?<p>Approved owner access required.</p>:<Publication key={user.id+':'+propertyId} id={propertyId}/>}</section></main>}
function Publication({id}){
 const [p,setP]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[rev,setRev]=useState(0);
 const active=useRef(false),working=useRef(false),endpoint='/property-publication/owner/'+encodeURIComponent(id);
 useEffect(()=>{active.current=true;return()=>{active.current=false}},[]);
 useEffect(()=>{const c=new AbortController();setP(null);request(endpoint,'GET',undefined,c.signal).then(r=>{if(!c.signal.aborted)setP(r.property)}).catch(e=>{if(!c.signal.aborted)setError(e.message)});return()=>c.abort()},[endpoint,rev]);
 async function submit(){if(working.current||!p)return;working.current=true;setBusy(true);setError('');try{const r=await request(endpoint,'POST',{editRevision:p.editRevision});if(active.current)setP(r.property)}catch(e){if(active.current)setError(e.message)}finally{working.current=false;if(active.current)setBusy(false)}}
 return <div className="space-y-5"><Link href="/dashboard/admin/properties" className="text-sm underline">Back to property drafts</Link><h1 className="text-3xl font-semibold">Listing publication</h1><p className="rounded-xl border p-4 text-sm">Sandbox only. Publishing makes fictional listings discoverable on the local site. Complete the description, obtain at least one approved photo and resolve all pending photo reviews first. Changes after submission require resubmission.</p>{error&&<p role="alert">{error}</p>}{!p?<p role="status">{error?'Publication unavailable.':'Loading listing…'}</p>:<article className="space-y-3 rounded-xl border bg-card p-5"><h2 className="text-xl font-semibold">{p.name}</h2><p>{p.city} · {p.status}</p><p className="font-medium">Review: {p.publicationStatus.replaceAll('_',' ')}</p>{p.reason&&<p>Reason: {p.reason}</p>}{['draft','suspended'].includes(p.status)&&<button disabled={busy} onClick={submit} className="rounded-lg bg-primary px-4 py-3 text-primary-foreground disabled:opacity-50">{busy?'Submitting…':p.publicationStatus==='pending'?'Resubmit current listing':'Submit for publication review'}</button>}{p.status==='published'&&<Link href={'/farmhouse/'+encodeURIComponent(p.slug)} className="block underline">View public sandbox listing</Link>}</article>}<button disabled={busy} onClick={()=>{setError('');setRev(v=>v+1)}} className="rounded-lg border px-4 py-2">Refresh status</button></div>
}
