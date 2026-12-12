'use client';
import {use} from 'react';
import Link from 'next/link';
import Navbar from '@/components/navbar';
import {useProperty} from '@/lib/useProperty';
import {amenityLabel} from '@/lib/property-fields.mjs';
import PropertyAvailability from '@/components/property-availability';
export default function Detail({params}){
 const {slug}=use(params),{property:p,error,loading}=useProperty(slug);
 return <main><Navbar/><section className="mx-auto max-w-5xl px-5 pt-28 pb-16">{loading?<p>Loading property…</p>:error?<p role="alert">{error}</p>:<>{p.publicationMode==='test'&&<p className="mb-3 text-sm font-medium uppercase tracking-widest">Sandbox property · not a real listing</p>}<h1 className="text-4xl font-semibold">{p.name}</h1><p className="mt-3">{p.city} · up to {p.maxGuests} guests · {p.propertyType||'property'}</p>{p.photos?.length>0&&<div className="my-6 grid gap-3 sm:grid-cols-2">{p.photos.map((photo,i)=><a key={photo.id} className={'overflow-hidden rounded-xl border '+(i===0?'sm:col-span-2':'')} href={'/api/funfarm/public-property-photos/'+photo.id+'/image'} target="_blank" rel="noreferrer"><img alt={p.name+' approved photo '+(i+1)} loading={i?'lazy':'eager'} className="max-h-[480px] w-full object-cover" src={'/api/funfarm/public-property-photos/'+photo.id+'/image'}/></a>)}</div>}{p.description&&<p className="my-5 whitespace-pre-wrap">{p.description}</p>}{p.amenities?.length>0&&<div className="flex flex-wrap gap-2">{p.amenities.map(a=><span key={a} className="rounded-full border px-3 py-1 text-sm">{amenityLabel(a)}</span>)}</div>}<p className="my-5 font-semibold">₹{(p.hourlyRatePaise/100).toLocaleString('en-IN')} per hour</p>{p.publicationMode==='test'&&<PropertyAvailability key={slug} slug={slug} maxGuests={p.maxGuests}/>}<Link className="inline-block rounded-lg bg-primary px-5 py-3 text-primary-foreground" href={'/booking/'+encodeURIComponent(slug)}>Request reservation slot</Link></>}<Link href="/search" className="mt-8 block underline">Back to properties</Link></section></main>;
}
