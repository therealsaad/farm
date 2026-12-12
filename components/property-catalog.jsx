'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import {request} from '@/lib/api';
export default function PropertyCatalog({compact=false}){
 const [properties,setProperties]=useState([]),[status,setStatus]=useState('loading'),[query,setQuery]=useState('');
 useEffect(()=>{let active=true;request('/properties').then(r=>{if(active){setProperties(r.properties);setStatus('ready')}}).catch(()=>{if(active)setStatus('error')});return()=>{active=false}},[]);
 const filtered=properties.filter(p=>(p.name+' '+p.city).toLowerCase().includes(query.trim().toLowerCase()));
 return <section className="mx-auto max-w-7xl px-5 py-16"><h2 className="text-3xl font-semibold">Explore our properties</h2>
 {!compact&&<input aria-label="Search properties" placeholder="Search by name or city" value={query} onChange={e=>setQuery(e.target.value)} className="my-5 w-full max-w-md rounded-lg border bg-background p-3"/>}
 {status==='loading'?<p role="status" className="mt-6">Loading properties…</p>:status==='error'?<p role="alert" className="mt-6">Property service unavailable. Please try again later.</p>:filtered.length===0?<p className="mt-6 text-muted-foreground">No published properties match your search.</p>:<div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{filtered.slice(0,compact?6:100).map(p=><Link key={p._id} href={'/farmhouse/'+encodeURIComponent(p.slug)} className="rounded-xl border bg-card p-5 hover:border-primary transition-colors"><h3 className="text-xl font-semibold">{p.name}</h3><p>{p.city} · up to {p.maxGuests} guests</p><p className="mt-3 font-medium">₹{(p.hourlyRatePaise/100).toLocaleString('en-IN')} / hour</p></Link>)}</div>}
 {compact&&<Link href="/search" className="mt-6 inline-block underline">View all properties</Link>}</section>;
}
