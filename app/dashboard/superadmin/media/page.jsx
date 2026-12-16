'use client';
import {useEffect,useState,useRef} from 'react';
import Link from 'next/link';
import Navbar from '@/components/navbar';
import {useAuth} from '@/lib/authContext';
import {request} from '@/lib/api';
const api='/api/funfarm/property-media';
export default function Page(){const {user,loading}=useAuth();return <main><Navbar/><section className="mx-auto max-w-5xl px-5 pt-28 pb-16">{loading?<p>Checking session…</p>:user?.role!=='superadmin'?<p>Superadmin access required.</p>:<Queue key={user.id}/>}</section></main>}
function Queue(){
 const [data,setData]=useState(null),[cursor,setCursor]=useState(null),[refresh,setRefresh]=useState(0),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const working=useRef(false),active=useRef(false);
 useEffect(()=>{active.current=true;return()=>{active.current=false}},[]);
 useEffect(()=>{const c=new AbortController();setData(null);request('/property-media/reviews'+(cursor?'?cursor='+encodeURIComponent(cursor):''),'GET',undefined,c.signal).then(r=>{if(!c.signal.aborted)setData(r)}).catch(e=>{if(!c.signal.aborted)setError(e.message)});return()=>c.abort()},[cursor,refresh]);
 async function review(m,body){
  if(working.current)return;working.current=true;setBusy(true);setError('');
  try{await request('/property-media/reviews/'+m.id,'POST',{revision:m.revision,...body});if(active.current){setCursor(null);setRefresh(v=>v+1)}}
  catch(e){if(active.current)setError(e.message)}finally{working.current=false;if(active.current)setBusy(false)}
 }
 return <div className="space-y-5"><Link href="/dashboard/superadmin" className="underline text-sm">Back to platform dashboard</Link><h1 className="text-3xl font-semibold">Property photo moderation</h1><p className="rounded-xl border p-4 text-sm">Review synthetic property photos for relevance, quality, privacy and rights. Approval does not publish photos or properties. No automated rights verification.</p>{error&&<p role="alert">{error}</p>}<button disabled={busy} className="rounded-lg border px-4 py-2" onClick={()=>{setError('');setCursor(null);setRefresh(v=>v+1)}}>Refresh queue</button>{!data?<p role="status">{error?'Queue unavailable.':'Loading queue…'}</p>:!data.media.length?<p>No pending photos.</p>:<div className="grid gap-4 sm:grid-cols-2">{data.media.map(m=><Review key={m.id+':'+m.revision} m={m} busy={busy} review={review}/>)}</div>}{data?.nextCursor&&<button disabled={busy} className="rounded border px-4 py-2" onClick={()=>setCursor(data.nextCursor)}>Next page</button>}</div>
}
function Review({m,busy,review}){
 const [confirmed,setConfirmed]=useState(false),[reason,setReason]=useState('');
 return <article className="overflow-hidden rounded-xl border bg-card"><a href={api+'/images/'+m.id+'/image'} target="_blank" rel="noreferrer"><img src={api+'/images/'+m.id+'/thumbnail'} alt="Test image awaiting review" className="aspect-video w-full object-contain bg-muted" loading="lazy"/></a><div className="space-y-3 p-4"><p className="break-all text-xs">Property: {m.propertyId}</p><p className="text-sm">{m.width} × {m.height} · pending</p><label className="flex gap-2 text-sm"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/>Manual synthetic relevance, rights and privacy review complete</label><button disabled={busy||!confirmed} className="rounded-lg bg-primary px-3 py-2 text-primary-foreground disabled:opacity-50" onClick={()=>review(m,{decision:'approved',rightsConfirmed:true})}>Approve image</button><label className="block text-sm">Rejection reason<select value={reason} onChange={e=>setReason(e.target.value)} className="mt-1 block w-full rounded border bg-background p-2"><option value="">Select reason</option>{['not_property_photo','rights_unverified','quality','privacy','other'].map(r=><option key={r} value={r}>{r.replaceAll('_',' ')}</option>)}</select></label><button disabled={busy||!reason} className="rounded border px-3 py-2 disabled:opacity-50" onClick={()=>review(m,{decision:'rejected',reason})}>Reject image</button></div></article>
}
