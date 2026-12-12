'use client';
import {use} from 'react';
import Link from 'next/link';
import Navbar from '@/components/navbar';
import {useProperty} from '@/lib/useProperty';
export default function Detail({params}){
 const {slug}=use(params),{property:p,error,loading}=useProperty(slug);
 return <main><Navbar/><section className="mx-auto max-w-4xl px-5 pt-28 pb-16">{loading?<p>Loading property…</p>:error?<p role="alert">{error}</p>:<><h1 className="text-4xl font-semibold">{p.name}</h1><p className="mt-3">{p.city} · up to {p.maxGuests} guests</p>{p.description&&<p className="my-5">{p.description}</p>}<p className="my-5">₹{(p.hourlyRatePaise/100).toLocaleString('en-IN')} per hour</p><Link className="inline-block rounded-lg bg-primary px-5 py-3 text-primary-foreground" href={'/booking/'+encodeURIComponent(slug)}>Check reservation slot</Link></>}<Link href="/search" className="mt-8 block underline">Back to properties</Link></section></main>;
}
