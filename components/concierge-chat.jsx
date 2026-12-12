'use client';
import {useEffect,useRef,useState} from 'react';
import Link from 'next/link';
import {Send,Loader2} from 'lucide-react';
import {readNdjson} from '@/lib/ndjson.mjs';
const money=n=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR'}).format(n/100);
export default function ConciergeChat(){
 const [input,setInput]=useState(''),[turns,setTurns]=useState([]),[busy,setBusy]=useState(false),[status,setStatus]=useState('');
 const active=useRef(false),working=useRef(false),abort=useRef(null),history=useRef([]);
 useEffect(()=>{active.current=true;return()=>{active.current=false;abort.current?.abort()}},[]);
 async function send(e){
  e.preventDefault();const message=input.trim();if(!message||working.current)return;
  const messages=[...history.current,message].slice(-6);history.current=messages;
  const id=crypto.randomUUID(),c=new AbortController();abort.current=c;working.current=true;setBusy(true);setInput('');setStatus('Connecting…');
  setTurns(old=>[...old.slice(-11),{id,message,text:'',properties:[],availability:null}]);
  const patch=fn=>{if(active.current)setTurns(old=>old.map(t=>t.id===id?fn(t):t))};
  try{
   const res=await fetch('/api/funfarm/concierge/chat',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({messages}),signal:c.signal,cache:'no-store'});
   if(!res.ok){let body;try{body=await res.json()}catch{}throw Error(body?.message||'Concierge unavailable')}
   let done=false;
   for await(const event of readNdjson(res.body,{signal:c.signal})){
    if(c.signal.aborted||!active.current)break;
    if(event.type==='status')setStatus(event.text);
    else if(event.type==='text')patch(t=>({...t,text:t.text+event.text}));
    else if(event.type==='cards')patch(t=>({...t,properties:event.properties}));
    else if(event.type==='availability')patch(t=>({...t,availability:event.availability}));
    else if(event.type==='error')throw Error(event.text);
    else if(event.type==='done')done=true;
   }
   if(!done&&!c.signal.aborted)throw Error('Incomplete response. Try again.');
  }catch(e){patch(t=>({...t,error:c.signal.aborted?'Search stopped.':e.message}))}
  finally{working.current=false;if(active.current){setBusy(false);setStatus('')}}
 }
 return <section className="space-y-4 rounded-2xl border bg-card p-5"><div className="flex flex-wrap items-center justify-between gap-2"><div><h2 className="text-xl font-semibold">Chat with the concierge</h2><p className="text-xs text-muted-foreground">Local model · read-only inventory · English preview</p></div><button disabled={busy} className="rounded-lg border px-3 py-2 text-sm" onClick={()=>{history.current=[];setTurns([]);setInput('')}}>New conversation</button></div><p className="text-sm text-muted-foreground">Describe a city, guest count, amenities and budget. For availability, include a date and duration. Use fictional details; do not enter personal or payment information.</p>
 {turns.length===0&&<div className="flex flex-wrap gap-2">{['Find villas in Nashik with a pool for 8 guests','Find a farmhouse under ₹2,000 per hour'].map(p=><button key={p} className="rounded-lg border px-3 py-2 text-sm" onClick={()=>setInput(p)}>{p}</button>)}</div>}
 <div className="max-h-[620px] space-y-5 overflow-y-auto" aria-label="Conversation">{turns.map(t=><article key={t.id} className="space-y-3"><p className="ml-auto max-w-[90%] whitespace-pre-wrap break-words rounded-xl bg-primary/10 p-3 text-sm">{t.message}</p>{t.text&&<p className="whitespace-pre-wrap text-sm">{t.text}</p>}{t.error&&<p role="alert" className="text-sm text-destructive">{t.error}</p>}{t.properties.length>0&&<div className="grid gap-3 sm:grid-cols-2">{t.properties.map(p=><div key={p.slug} className="space-y-2 rounded-xl border p-4"><h3 className="font-semibold">{p.name}</h3><p className="text-sm">{p.city} · {p.maxGuests} guests</p><p className="font-medium">{money(p.hourlyRatePaise)} / hour</p>{p.mode==='test'&&<p className="text-xs">Synthetic sandbox listing</p>}{p.availability&&<div className="text-sm"><p>{p.availability.date} · {p.availability.hours}h · {money(p.availability.quotedPaise)}</p><p>Available starts (IST): {p.availability.availableTimes.join(', ')}</p></div>}<div className="flex flex-wrap gap-3 text-sm"><Link href={p.detailPath} className="underline">View property</Link><button disabled={busy} className="underline" onClick={()=>setInput('Check availability for property slug '+p.slug+' on ')}>Check availability</button></div></div>)}</div>}{t.availability&&<div className="rounded-xl border p-3 text-sm"><p>{t.availability.date} · {t.availability.hours}h · {money(t.availability.quotedPaise)}</p><p>Available starts (IST): {t.availability.availableTimes.join(', ')||'None'}</p><Link href={'/farmhouse/'+encodeURIComponent(t.availability.slug)} className="underline">View property</Link></div>}</article>)}</div>
 {busy&&<p role="status" className="flex items-center gap-2 text-sm"><Loader2 aria-hidden="true" className="h-4 w-4 motion-safe:animate-spin"/>{status}</p>}
 <form onSubmit={send} className="flex flex-wrap gap-2"><textarea aria-label="Your message" className="min-w-0 flex-1 rounded-xl border bg-background p-3" rows={2} maxLength={1000} value={input} onChange={e=>setInput(e.target.value)} placeholder="Describe your ideal getaway…" disabled={busy}/><button disabled={busy||!input.trim()} className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 text-primary-foreground disabled:opacity-50"><Send aria-hidden="true" className="h-4 w-4"/> Send</button>{busy&&<button type="button" className="rounded-xl border px-4" onClick={()=>abort.current?.abort()}>Stop</button>}</form>
 </section>
}
