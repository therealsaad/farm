'use client';
import {useEffect,useState,useRef} from 'react';
import Link from 'next/link';
import {CheckCircle2,Clock,Loader2,ShieldCheck,AlertCircle,ReceiptText} from 'lucide-react';
import {request} from '@/lib/api';
const money=n=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR'}).format(n/100);
const time=v=>new Date(v).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'})+' IST';
const button='inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 py-3 font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 disabled:opacity-50';
function Spinner(){return <Loader2 aria-hidden="true" className="h-4 w-4 motion-safe:animate-spin"/>}
function label(data){
 const {reservation:r,order:o}=data;
 if(o?.status==='refunded')return ['Test payment refunded','Refund state recorded. No money moved.','warning'];
 if(o?.resolution==='review_required')return ['Reconciliation required','The simulated capture did not confirm a booking.','warning'];
 if(data.receipt)return ['Test booking confirmed','The backend committed the simulated payment and reservation.','success'];
 if(o?.status==='failed')return ['Test payment failed','No booking was confirmed. Start a new reservation for another attempt.','warning'];
 if(r.status==='expired'||r.status==='cancelled')return ['Reservation '+r.status,'This hold is no longer active.','warning'];
 if(o?.status==='captured'||r.status==='confirmed')return ['Status needs review','No confirmed test receipt is available for this combination.','warning'];
 if(o?.status==='authorized')return ['Test payment authorized','Waiting for the simulated capture.','pending'];
 return [o?'Test order ready':'Reservation held',o?'Choose a simulated outcome. No real money will move.':'Create a test order using the stored server quote.','pending'];
}
function downloadReceipt(receipt){
 const content=[receipt.label,'Receipt: '+receipt.receiptId,'Order: '+receipt.orderId,'Reservation: '+receipt.reservationId,'Amount: '+money(receipt.amountPaise),'Confirmed: '+time(receipt.confirmedAt),'TEST MODE — No real money transferred. Not a tax invoice or travel confirmation.'].join('\n');
 const url=URL.createObjectURL(new Blob([content],{type:'text/plain;charset=utf-8'})),a=document.createElement('a');
 a.href=url;a.download=receipt.receiptId+'.txt';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
export default function TestCheckout({reservationId}){
 const [data,setData]=useState(null),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState(''),[refresh,setRefresh]=useState(0),[clock,setClock]=useState(Date.now());
 const [received,setReceived]=useState(0),[operations,setOperations]=useState(false);
 const active=useRef(false),generation=useRef(0),working=useRef(false),requestId=useRef(null);
 const path='/test/payments/checkout/'+encodeURIComponent(reservationId);
 useEffect(()=>{active.current=true;return()=>{active.current=false;generation.current++}},[]);
 useEffect(()=>{
  if(busy)return;
  let cancelled=false,timer;const controller=new AbortController(),version=++generation.current;
  async function poll(){
   try{
    const cap=await request('/payment-capabilities','GET',undefined,controller.signal);
    if(!cap.testCheckout)throw Object.assign(Error('Test checkout is disabled in this environment.'),{status:404});
    const response=await request(path,'GET',undefined,controller.signal);
    if(cancelled||version!==generation.current)return;
    const next=response.checkout;if(next.mode!=='test')throw Error('Unexpected checkout mode');
    setOperations(cap.testOperations===true);setData(next);setReceived(Date.now());setError('');setLoading(false);
    if(next.reservation.status==='held'&&(!next.order||['created','authorized'].includes(next.order.status)))timer=setTimeout(poll,4000);
   }catch(e){
    if(cancelled||version!==generation.current||e.name==='AbortError')return;
    setError(e.message);setLoading(false);
    if(![401,403,404,429].includes(e.status))timer=setTimeout(poll,8000);
    else if([401,403,404].includes(e.status))setData(null);
   }
  }
  poll();return()=>{cancelled=true;controller.abort();clearTimeout(timer)};
 },[path,busy,refresh]);
 useEffect(()=>{const interval=setInterval(()=>setClock(Date.now()),1000);return()=>clearInterval(interval)},[]);
 async function act(action){
  if(working.current||!data)return;
  working.current=true;generation.current++;setBusy(true);setError('');
  try{
   if(action==='create'){
    if(!requestId.current)requestId.current=crypto.randomUUID();
    await request('/test/payments/orders','POST',{reservationId,requestId:requestId.current});
   }else if(action==='cancel'){
    await request('/test/payments/cancellations/'+encodeURIComponent(reservationId),'POST',{});
   }else{
    await request('/test/payments/orders/'+encodeURIComponent(data.order.id)+'/simulate','POST',{outcome:action});
   }
  }catch(e){if(active.current)setError(e.message)}
  finally{working.current=false;if(active.current){setBusy(false);setRefresh(v=>v+1)}}
 }
 const remaining=data?Math.max(0,Math.ceil((+new Date(data.reservation.holdExpiresAt)-(+new Date(data.serverTime)+Math.max(0,clock-received)))/1000)):0;
 const expired=remaining===0;
 const [heading,detail,tone]=data?label(data):['','','pending'];
 return <div className="space-y-6">
  <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-[.2em] text-muted-foreground">FunFarm · Sandbox</p><h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">Test checkout</h1></div><span className="rounded-full border px-3 py-1 text-xs font-semibold">TEST ONLY · ₹0 charged</span></div>
  <div className="rounded-xl border bg-secondary/50 p-4 text-sm"><ShieldCheck aria-hidden="true" className="mr-2 inline h-4 w-4"/>No card details, UPI information or real payments. Only synthetic local bookings.</div>
  {error&&<p role="alert" className="rounded-xl border border-destructive/40 p-3 text-sm">{error}</p>}
  {loading?<div role="status" className="rounded-2xl border bg-card p-8"><Spinner/> Loading secure checkout…</div>:!data?<div className="rounded-2xl border p-6"><p>Checkout unavailable.</p><button className={button+' mt-4 border'} onClick={()=>setRefresh(v=>v+1)}>Retry connection</button></div>:<div className="grid gap-5 lg:grid-cols-[1fr_340px]">
   <section className="space-y-5 rounded-2xl border bg-card p-5 shadow-sm sm:p-7">
    <ol aria-label="Checkout progress" className="grid grid-cols-3 gap-2 text-xs font-medium sm:text-sm">{['Hold','Test order','Confirmation'].map((step,i)=><li key={step} className={'rounded-lg border p-2 text-center '+((i===0||i===1&&data.order||i===2&&data.receipt)?'bg-primary/10 text-primary':'text-muted-foreground')}>{i+1}. {step}</li>)}</ol>
    <div role="status" aria-live="polite" className="rounded-xl border p-5"><div className="flex items-center gap-3">{tone==='success'?<CheckCircle2 className="h-7 w-7 text-primary motion-safe:animate-in motion-safe:zoom-in-95" aria-hidden="true"/>:tone==='warning'?<AlertCircle className="h-7 w-7" aria-hidden="true"/>:<Clock className="h-7 w-7 text-primary" aria-hidden="true"/>}<h2 className="text-xl font-semibold">{heading}</h2></div><p className="mt-3 text-sm text-muted-foreground">{detail}</p></div>
    {data.reservation.status==='held'&&(!data.order||['created','authorized'].includes(data.order.status))&&<p className="text-sm font-medium">Hold remaining: <span className="tabular-nums">{Math.floor(remaining/60)}:{String(remaining%60).padStart(2,'0')}</span>{expired?' · expired':''}</p>}
    {busy&&<div role="status" className="flex items-center gap-2 text-sm"><Spinner/> Updating server state…</div>}
    <div className="grid gap-3 sm:grid-cols-2">
     {data.canCreate&&<button disabled={busy||expired} className={button+' bg-primary text-primary-foreground sm:col-span-2'} onClick={()=>act('create')}>{busy?<Spinner/>:null} Create test order</button>}
     {data.canSimulate&&<><button disabled={busy||expired} className={button+' bg-primary text-primary-foreground'} onClick={()=>act('success')}>Simulate success</button><button disabled={busy||expired} className={button+' border'} onClick={()=>act('failure')}>Simulate failure</button></>}
     <button disabled={busy} className={button+' border sm:col-span-2'} onClick={()=>setRefresh(v=>v+1)}>Refresh server status</button>
    </div>
    {operations&&<div className="rounded-xl border p-4 space-y-3"><h3 className="font-semibold">Sandbox cancellation policy</h3><p className="text-sm text-muted-foreground">Unpaid holds may be cancelled before arrival. Confirmed test bookings can request a full simulated refund at least 24 hours before arrival, subject to superadmin review. No real money moves.</p>{data.cancellation?.status&&<p role="status" className="text-sm">Case: {data.cancellation.status.replaceAll('_',' ')}</p>}{['cancel_unpaid','request_full_refund'].includes(data.cancellation?.action)&&<button disabled={busy} className={button+' border'} onClick={()=>{if(window.confirm('Submit this test cancellation or refund request?'))act('cancel')}}>{data.cancellation.action==='cancel_unpaid'?'Cancel test hold':'Request full test refund'}</button>}</div>}
    {data.receipt&&<div className="rounded-xl border border-dashed p-5"><div className="flex items-center gap-2"><ReceiptText aria-hidden="true" className="h-5 w-5"/><h3 className="font-semibold">Test receipt</h3></div><p className="mt-2 break-all text-xs">{data.receipt.receiptId}</p><p className="mt-2 text-sm">{time(data.receipt.confirmedAt)}</p><p className="mt-2 text-xs text-muted-foreground">Not proof of real payment, not a tax invoice or travel confirmation.</p><button className={button+' mt-4 border'} onClick={()=>downloadReceipt(data.receipt)}>Download test receipt</button></div>}
   </section>
   <aside className="h-fit space-y-4 rounded-2xl border bg-card p-5 shadow-sm sm:p-6"><p className="text-sm text-muted-foreground">Reservation summary</p><h2 className="text-xl font-semibold">{data.reservation.propertyName}</h2><p className="text-sm">{data.reservation.city} · {data.reservation.guests} guests</p><div className="space-y-2 border-t pt-4 text-sm"><p>Arrival: {time(data.reservation.startsAt)}</p><p>Departure: {time(data.reservation.endsAt)}</p><p className="break-all text-xs text-muted-foreground">Reservation {data.reservation.id}</p></div><div className="border-t pt-4"><p className="text-xs text-muted-foreground">Stored server quote</p><p className="mt-1 text-3xl font-semibold tabular-nums">{money(data.order?.amountPaise??data.reservation.quotedPaise)}</p><p className="mt-2 text-xs text-muted-foreground">Simulated amount only</p></div></aside>
  </div>}
  <div className="flex flex-wrap gap-5 text-sm"><Link href="/dashboard/user" className="underline">My reservations</Link><Link href="/search" className="underline">Explore properties</Link></div>
 </div>;
}
