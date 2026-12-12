'use client';
import {use,useEffect,useState,useRef} from 'react';
import Link from 'next/link';
import Navbar from '@/components/navbar';
import {useAuth} from '@/lib/authContext';
import {request} from '@/lib/api';
import {UploadCloud,Loader2} from 'lucide-react';
const api='/api/funfarm/property-media';
export default function Page({params}){
 const {propertyId}=use(params),{user,loading}=useAuth();
 return <main><Navbar/><section className="mx-auto max-w-5xl px-5 pt-28 pb-16">{loading?<p role="status">Checking session…</p>:user?.role!=='admin'?<p>Approved owner access required.</p>:<Gallery key={user.id+':'+propertyId} propertyId={propertyId}/>}</section></main>;
}
function Gallery({propertyId}){
 const [photos,setPhotos]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[progress,setProgress]=useState(''),[revision,setRevision]=useState(0),[drag,setDrag]=useState(false);
 const active=useRef(false),working=useRef(false),input=useRef(null);
 const endpoint='/property-media/properties/'+encodeURIComponent(propertyId);
 useEffect(()=>{active.current=true;return()=>{active.current=false}},[]);
 useEffect(()=>{const c=new AbortController();setPhotos(null);request(endpoint,'GET',undefined,c.signal).then(r=>{if(!c.signal.aborted)setPhotos(r.media)}).catch(e=>{if(!c.signal.aborted)setError(e.message)});return()=>c.abort()},[endpoint,revision]);
 async function upload(list){
  if(working.current||!photos)return;
  const files=Array.from(list).slice(0,12);
  if(!files.length)return;
  working.current=true;setBusy(true);setError('');
  const failures=[];
  try{
   for(let i=0;i<files.length;i++){
    if(!active.current)break;
    const f=files[i];setProgress('Uploading '+(i+1)+' of '+files.length);
    try{
     if(!['image/jpeg','image/png','image/webp'].includes(f.type)||f.size>5*1024*1024)throw Error('Choose JPEG, PNG or WebP up to 5 MiB.');
     const r=await fetch('/api/funfarm'+endpoint,{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':f.type},body:f});
     const result=await r.json();if(!r.ok||!result.success)throw Error(result.message||'Upload failed');
    }catch(e){failures.push('Image '+(i+1)+': '+e.message)}
   }
  }finally{working.current=false;if(active.current){setBusy(false);setProgress('');setError(failures.join(' '));setRevision(v=>v+1);if(input.current)input.current.value=''}}
 }
 return <div className="space-y-5"><Link href="/dashboard/admin/properties" className="text-sm underline">Back to property drafts</Link><h1 className="text-3xl font-semibold">Property photo gallery</h1><p className="rounded-xl border p-4 text-sm">Local sandbox only. Upload synthetic property images without people, personal details or identity documents. Photos remain private until a separate publishing step. Maximum 12 uploads per property, including rejected images.</p>{error&&<p role="alert">{error}</p>}
 <div className={'rounded-2xl border-2 border-dashed p-8 text-center '+(drag?'border-primary bg-primary/5':'border-border')} onDragOver={e=>{e.preventDefault();setDrag(true)}} onDragLeave={()=>setDrag(false)} onDrop={e=>{e.preventDefault();setDrag(false);upload(e.dataTransfer.files)}}>
 <UploadCloud aria-hidden="true" className="mx-auto mb-3 h-8 w-8"/><h2 className="font-semibold">Drag photos here or choose files</h2><p className="mt-2 text-sm text-muted-foreground">JPEG, PNG or WebP · 5 MiB per file</p>
 <input ref={input} type="file" multiple accept="image/jpeg,image/png,image/webp" className="sr-only" aria-label="Choose property images" onChange={e=>upload(e.target.files)} disabled={busy||!photos||photos.length>=12}/>
 <button disabled={busy||!photos||photos.length>=12} onClick={()=>input.current?.click()} className="mt-4 rounded-xl bg-primary px-4 py-2 text-primary-foreground disabled:opacity-50">Choose images</button>{busy&&<p role="status" className="mt-3 flex justify-center gap-2 text-sm"><Loader2 className="h-4 w-4 motion-safe:animate-spin" aria-hidden="true"/>{progress}</p>}</div>
 <div className="flex items-center justify-between"><h2 className="text-xl font-semibold">Uploaded images {photos?'('+photos.length+'/12)':''}</h2><button disabled={busy} className="rounded-lg border px-3 py-2 text-sm" onClick={()=>setRevision(v=>v+1)}>Refresh status</button></div>
 {!photos?<p role="status">{error?'Gallery unavailable.':'Loading gallery…'}</p>:!photos.length?<p>No photos yet.</p>:<div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{photos.map(p=><article key={p.id} className="overflow-hidden rounded-xl border bg-card"><a href={api+'/images/'+p.id+'/image'} target="_blank" rel="noreferrer"><img className="aspect-[4/3] w-full object-cover" src={api+'/images/'+p.id+'/thumbnail'} alt="Uploaded test property photo" loading="lazy"/></a><div className="space-y-1 p-3"><p className="font-medium capitalize">{p.status}</p><p className="text-xs text-muted-foreground">{p.width} × {p.height} · {Math.ceil(p.bytes/1024)} KiB WebP</p>{p.reason&&<p className="text-xs">Review: {p.reason.replaceAll('_',' ')}</p>}</div></article>)}</div>}</div>
}
