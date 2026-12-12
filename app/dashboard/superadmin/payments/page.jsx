'use client';
import {useEffect,useRef,useState} from 'react';
import Link from 'next/link';
import Navbar from '@/components/navbar';
import {useAuth} from '@/lib/authContext';
import {request} from '@/lib/api';
export default function Page(){const {user,loading}=useAuth();return <main><Navbar/><section className="mx-auto max-w-5xl px-5 pt-28 pb-16">{loading?<p>Checking session…</p>:user?.role!=='superadmin'?<p>Superadmin access required.</p>:<Payments key={user.id}/>}</section></main>;}
function Payments(){
 const [rows,setRows]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[revision,setRevision]=useState(0);
 const working=useRef(false),active=useRef(false);
 useEffect(()=>{active.current=true;return()=>{active.current=false}},[]);
 useEffect(()=>{const c=new AbortController();setRows(null);request('/test/payments/admin','GET',undefined,c.signal).then(r=>{if(!c.signal.aborted)setRows(r.orders)}).catch(e=>{if(!c.signal.aborted)setError(e.message)});return()=>c.abort()},[revision]);
 async function resolve(row){
  if(working.current||!window.confirm('Resolve this synthetic refund case? No real money moves.'))return;
  working.current=true;setBusy(true);setError('');
  try{await request('/test/payments/admin/'+row._id+'/resolve','POST',{});if(active.current)setRevision(v=>v+1)}catch(e){if(active.current)setError(e.message)}finally{working.current=false;if(active.current)setBusy(false)}
 }
 return <div className="space-y-5"><Link href="/dashboard/superadmin" className="underline">Back to platform dashboard</Link><h1 className="text-3xl font-semibold">Test payment management</h1><p className="rounded-xl border p-4 text-sm">Sandbox only · Latest 100 test orders · Full simulated refunds only. Resolving a requested cancellation releases the reservation. External refunds without a cancellation request do not automatically release confirmed bookings.</p>{error&&<p role="alert">{error}</p>}<button disabled={busy} className="rounded border px-4 py-2" onClick={()=>{setError('');setRevision(v=>v+1)}}>Refresh orders</button>{rows===null?<p role="status">{error?'Unable to load orders.':'Loading orders…'}</p>:!rows.length?<p>No test orders.</p>:<div className="grid gap-3">{rows.map(r=><article key={r._id} className="rounded-xl border p-4"><div className="flex flex-wrap justify-between gap-2"><h2 className="font-semibold">{new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR'}).format(r.amountPaise/100)}</h2><span className="text-sm">Test {r.status}</span></div><p className="break-all text-xs text-muted-foreground">Order {r._id}</p><p className="text-sm">Reservation: {r.reservationStatus} · Resolution: {r.resolution} · Case: {r.caseStatus||'none'}</p>{r.canResolve&&<button disabled={busy} className="mt-3 rounded bg-primary px-4 py-2 text-primary-foreground disabled:opacity-50" onClick={()=>resolve(r)}>Resolve simulated refund</button>}</article>)}</div>}</div>;
}
