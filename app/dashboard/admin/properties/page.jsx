'use client';
import {useEffect,useRef,useState} from 'react';
import Link from 'next/link';
import {Building2,Loader2,Plus} from 'lucide-react';
import Navbar from '@/components/navbar';
import {useAuth} from '@/lib/authContext';
import {request} from '@/lib/api';
import {AMENITIES,PROPERTY_TYPES,amenityLabel,rupeesToPaise} from '@/lib/property-fields.mjs';
const blank=()=>({name:'',city:'',description:'',propertyType:'farmhouse',price:'',maxGuests:'1',amenities:[]});
const currency=n=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR'}).format(n/100);
const field='mt-1 block w-full rounded-xl border bg-background px-3 py-2.5';
export default function Page(){
 const {user,loading}=useAuth();
 return <main><Navbar/><section className="mx-auto max-w-6xl px-5 pb-16 pt-28">{loading?<p role="status">Checking session…</p>:user?.role!=='admin'?<p>Approved owner access required.</p>:<Workspace key={user.id}/>}</section></main>
}
function Workspace(){
 const [data,setData]=useState(null),[cursor,setCursor]=useState(null),[revision,setRevision]=useState(0),[error,setError]=useState(''),[editor,setEditor]=useState(null);
 useEffect(()=>{const c=new AbortController();setData(null);setError('');request('/owner-properties'+(cursor?'?cursor='+encodeURIComponent(cursor):''),'GET',undefined,c.signal).then(r=>{if(!c.signal.aborted)setData(r)}).catch(e=>{if(!c.signal.aborted)setError(e.message)});return()=>c.abort()},[cursor,revision]);
 function refresh(){setEditor(null);setCursor(null);setRevision(v=>v+1)}
 return <div className="space-y-6"><Link href="/dashboard/admin" className="text-sm underline">Back to owner dashboard</Link><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">FunFarm · Owner workspace</p><h1 className="mt-2 text-3xl font-semibold">Property drafts</h1></div>{data&&<button disabled={!!editor} className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-3 text-primary-foreground disabled:opacity-50" onClick={()=>setEditor({key:crypto.randomUUID(),property:null})}><Plus aria-hidden="true" className="h-4 w-4"/> New draft</button>}</div>
 <p className="rounded-xl border p-4 text-sm">Local sandbox only. Use fictional property details. Drafts are not public or bookable. Publishing and photo moderation are separate steps.</p>
 {error&&<p role="alert">{error}</p>}
 {editor&&<Editor key={editor.key} property={editor.property} close={()=>setEditor(null)} saved={refresh}/>}
 {!data?<p role="status">{error?'Unable to load properties.':'Loading properties…'}</p>:!data.properties.length?<div className="rounded-2xl border bg-card p-8"><Building2 aria-hidden="true" className="mb-3 h-7 w-7"/><h2 className="font-semibold">No properties on this page</h2><p className="mt-1 text-sm text-muted-foreground">Create a draft to get started.</p></div>:<div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{data.properties.map(p=><article key={p.id} className="space-y-3 rounded-2xl border bg-card p-5 shadow-sm"><div className="flex flex-wrap justify-between gap-2"><h2 className="break-all text-lg font-semibold">{p.name}</h2><span className="rounded-full border px-2 py-1 text-xs">{p.archived?'Archived':p.status}</span></div><p className="text-sm text-muted-foreground">{p.city} · {p.propertyType}</p><p className="font-medium">{currency(p.hourlyRatePaise)} / hour</p><p className="text-sm">Capacity: {p.maxGuests} guests</p><div className="flex flex-wrap gap-1">{p.amenities.map(a=><span key={a} className="rounded-full bg-muted px-2 py-1 text-xs">{amenityLabel(a)}</span>)}</div>{p.status==='draft'&&!p.archived&&Number.isSafeInteger(p.revision)?<button disabled={!!editor} onClick={()=>setEditor({key:p.id+':'+p.revision,property:p})} className="rounded-lg border px-3 py-2 text-sm disabled:opacity-50">Edit draft</button>:<p className="text-xs text-muted-foreground">Read-only in this editor</p>}{p.status==='draft'&&!p.archived&&Number.isSafeInteger(p.revision)&&<Link className="block underline text-sm" href={'/dashboard/admin/properties/'+p.id+'/media'}>Manage photos</Link>}{!p.archived&&Number.isSafeInteger(p.revision)&&<Link className="block underline text-sm" href={'/dashboard/admin/properties/'+p.id+'/publication'}>Publication status</Link>}</article>)}</div>}
 <div className="flex flex-wrap gap-3"><button disabled={!!editor} className="rounded-lg border px-4 py-2 disabled:opacity-50" onClick={refresh}>Refresh list</button>{data?.nextCursor&&<button disabled={!!editor} className="rounded-lg border px-4 py-2 disabled:opacity-50" onClick={()=>setCursor(data.nextCursor)}>Next page</button>}{cursor&&<button disabled={!!editor} className="rounded-lg border px-4 py-2 disabled:opacity-50" onClick={()=>setCursor(null)}>First page</button>}</div></div>
}
function Editor({property,close,saved}){
 const [form,setForm]=useState(()=>property?{name:property.name,city:property.city,description:property.description,propertyType:property.propertyType,price:(property.hourlyRatePaise/100).toFixed(2),maxGuests:String(property.maxGuests),amenities:property.amenities}:blank());
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[conflict,setConflict]=useState(false);
 const working=useRef(false),attempt=useRef(null),active=useRef(false);
 useEffect(()=>{active.current=true;return()=>{active.current=false}},[]);
 const set=(key,value)=>setForm(f=>({...f,[key]:value}));
 async function save(e){
  e.preventDefault();if(working.current||conflict)return;
  const hourlyRatePaise=rupeesToPaise(form.price),maxGuests=Number(form.maxGuests);
  if(hourlyRatePaise===null||!Number.isSafeInteger(maxGuests)||maxGuests<1||maxGuests>1000){setError('Enter a valid price (up to two decimal places) and guest capacity.');return}
  const body={name:form.name,city:form.city,description:form.description,propertyType:form.propertyType,hourlyRatePaise,maxGuests,amenities:form.amenities};
  const signature=JSON.stringify(body);
  if(!attempt.current||attempt.current.signature!==signature)attempt.current={signature,id:crypto.randomUUID()};
  working.current=true;setBusy(true);setError('');
  try{if(property)await request('/owner-properties/'+property.id,'PATCH',{...body,revision:property.revision});else await request('/owner-properties','POST',{...body,requestId:attempt.current.id});if(active.current)saved()}
  catch(e){if(active.current){setError(e.message);if(property&&e.status===409)setConflict(true)}}finally{working.current=false;if(active.current)setBusy(false)}
 }
 async function archive(){
  if(!property||working.current||conflict||!window.confirm('Archive this draft? Its audit history will be retained.'))return;
  working.current=true;setBusy(true);setError('');
  try{await request('/owner-properties/'+property.id,'DELETE',{revision:property.revision});if(active.current)saved()}
  catch(e){if(active.current){setError(e.message);if(e.status===409)setConflict(true)}}finally{working.current=false;if(active.current)setBusy(false)}
 }
 return <form onSubmit={save} className="space-y-5 rounded-2xl border bg-card p-5 sm:p-7"><h2 className="text-xl font-semibold">{property?'Edit draft · Revision '+property.revision:'Create property draft'}</h2>
 <fieldset disabled={busy||conflict} className="space-y-4"><div className="grid gap-4 sm:grid-cols-2"><label className="text-sm">Property name<input required minLength={2} maxLength={100} value={form.name} onChange={e=>set('name',e.target.value)} className={field}/></label><label className="text-sm">City<input required minLength={2} maxLength={80} value={form.city} onChange={e=>set('city',e.target.value)} className={field}/></label><label className="text-sm">Property type<select className={field} value={form.propertyType} onChange={e=>set('propertyType',e.target.value)}>{PROPERTY_TYPES.map(t=><option key={t} value={t}>{amenityLabel(t)}</option>)}</select></label><label className="text-sm">Hourly price (₹)<input required inputMode="decimal" value={form.price} onChange={e=>set('price',e.target.value)} className={field}/></label><label className="text-sm">Maximum guests<input type="number" min={1} max={1000} step={1} required value={form.maxGuests} onChange={e=>set('maxGuests',e.target.value)} className={field}/></label></div><label className="block text-sm">Description<textarea rows={4} maxLength={2000} className={field} value={form.description} onChange={e=>set('description',e.target.value)}/></label><fieldset><legend className="mb-2 text-sm font-medium">Amenities</legend><div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{AMENITIES.map(a=><label key={a} className="flex items-center gap-2 rounded-lg border p-2.5 text-sm"><input type="checkbox" checked={form.amenities.includes(a)} onChange={e=>set('amenities',e.target.checked?[...form.amenities,a]:form.amenities.filter(x=>x!==a))}/>{amenityLabel(a)}</label>)}</div></fieldset></fieldset>
 {error&&<p role="alert" className="text-sm text-destructive">{error}</p>}{conflict&&<p className="text-sm">Refresh the list before attempting another edit.</p>}
 <div className="flex flex-wrap gap-3"><button disabled={busy||conflict} className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-3 text-primary-foreground disabled:opacity-50">{busy&&<Loader2 aria-hidden="true" className="h-4 w-4 motion-safe:animate-spin"/>}{property?'Save changes':'Create draft'}</button><button type="button" disabled={busy} onClick={close} className="rounded-xl border px-4 py-3">Close editor</button>{property&&<button type="button" disabled={busy||conflict} onClick={archive} className="rounded-xl border px-4 py-3 text-destructive disabled:opacity-50">Archive draft</button>}{conflict&&<button type="button" onClick={saved} className="rounded-xl border px-4 py-3">Reload drafts</button>}</div></form>
}
