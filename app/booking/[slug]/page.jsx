'use client';
import {use,useState,useRef,useEffect} from 'react';
import Link from 'next/link';
import Navbar from '@/components/navbar';
import {useProperty} from '@/lib/useProperty';
import {useAuth} from '@/lib/authContext';
import {bookingsDB} from '@/lib/bookingsDB';
import {request} from '@/lib/api';
export default function Booking({params,searchParams}){const {slug}=use(params),query=use(searchParams),{user,loading}=useAuth();return <BookingBody key={slug+':'+(user?.id||'anonymous')} slug={slug} query={query} user={user} authLoading={loading}/>;}
function BookingBody({slug,user,authLoading,query}){
 const {property:p,error,loading}=useProperty(slug);
 const [checkoutEnabled,setCheckoutEnabled]=useState(false);
 useEffect(()=>{if(!user)return;const abort=new AbortController();request('/payment-capabilities','GET',undefined,abort.signal).then(r=>setCheckoutEnabled(r.testCheckout===true)).catch(()=>{});return()=>abort.abort()},[user?.id]);
 const [date,setDate]=useState(()=>typeof query.date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(query.date)?query.date:''),[time,setTime]=useState(()=>typeof query.time==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(query.time)?query.time:'10:00'),[hours,setHours]=useState(()=>[4,6,8,12,24].includes(Number(query.hours))?Number(query.hours):4),[guests,setGuests]=useState(()=>Number.isSafeInteger(Number(query.guests))&&Number(query.guests)>0&&Number(query.guests)<=1000?Number(query.guests):1),[busy,setBusy]=useState(false),[result,setResult]=useState(null),[message,setMessage]=useState('');
 const attempt=useRef(null),inFlight=useRef(false);
 async function submit(e){
  e.preventDefault();if(inFlight.current||!user||!p)return;
  const start=new Date(date+'T'+time+':00+05:30');if(!Number.isFinite(+start)||start<=new Date()){setMessage('Choose a future time.');return}
  const end=new Date(+start+hours*3600000),key=[p._id,+start,+end,guests].join(':');
  if(attempt.current?.key!==key)attempt.current={key,id:crypto.randomUUID()};
  inFlight.current=true;setBusy(true);setMessage('');setResult(null);
  try{const r=await bookingsDB.createBooking(user.id,p._id,{startsAt:start.toISOString(),endsAt:end.toISOString(),guests,requestId:attempt.current.id});if(!r.success)throw Error(r.error);setResult(r.reservation)}catch(e){setMessage(e.message)}finally{inFlight.current=false;setBusy(false)}
 }
 return <main><Navbar/><section className="mx-auto max-w-xl px-5 pt-28 pb-16"><h1 className="text-3xl font-semibold">Reserve a time slot</h1>{loading?<p>Loading…</p>:error?<p role="alert">{error}</p>:<><p className="my-4">{p.name} · {p.city}</p>{authLoading?<p>Checking session…</p>:!user?<Link href="/auth/login" className="underline">Sign in to reserve</Link>:<form onSubmit={submit} className="grid gap-4">
 <label>Arrival date (India time)<input className="block w-full rounded border bg-background p-2" required type="date" value={date} onChange={e=>setDate(e.target.value)}/></label>
 <label>Arrival time (IST)<input className="block w-full rounded border bg-background p-2" required type="time" value={time} onChange={e=>setTime(e.target.value)}/></label>
 <label>Duration<select className="block w-full rounded border bg-background p-2" value={hours} onChange={e=>setHours(Number(e.target.value))}>{[4,6,8,12,24].map(h=><option key={h} value={h}>{h} hours</option>)}</select></label>
 <label>Guests<input className="block w-full rounded border bg-background p-2" type="number" required min={1} max={p.maxGuests} value={guests} onChange={e=>setGuests(Number(e.target.value))}/></label>
 <p>Estimated price: ₹{(p.hourlyRatePaise*hours/100).toLocaleString('en-IN')}. Final quote calculated by server.</p>
 <button disabled={busy||result?.status==='held'} className="rounded-lg bg-primary p-3 text-primary-foreground disabled:opacity-50">{busy?'Checking availability…':'Request temporary hold'}</button></form>}{message&&<p role="alert" className="my-4">{message}</p>}{result&&<div role="status" className="mt-5 rounded border p-4"><strong>{result.status==='held'?'Unpaid reservation hold':'Reservation '+result.status}</strong><p>Server quote: ₹{(result.quotedPaise/100).toLocaleString('en-IN')}</p><p>Expires: {new Date(result.holdExpiresAt).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'})} IST</p><p>This is not a confirmed booking.</p>{checkoutEnabled&&result.status==='held'?<Link className="my-3 block rounded-lg bg-primary p-3 text-center text-primary-foreground" href={'/checkout/'+result._id}>Continue to test checkout</Link>:<p>Live payment is unavailable.</p>}<Link href="/dashboard/user" className="underline">My reservations</Link>{result.status!=='held'&&<button className="block underline" onClick={()=>{attempt.current=null;setResult(null)}}>Start a new request</button>}</div>}</>}<Link href="/search" className="mt-8 block underline">Browse properties</Link></section></main>;
}
