import Link from 'next/link';
export default function ReservationList({reservations=[],testCheckout=false}){
 return reservations.length===0?<p>No reservations yet.</p>:<div className="grid gap-3">{reservations.map(r=><article key={r._id} className="rounded-2xl border bg-card p-5"><p className="text-lg font-semibold capitalize">{r.confirmationMode==='test'?'Test ':''}{r.status} · ₹{(r.quotedPaise/100).toLocaleString('en-IN')}</p><p>{new Date(r.startsAt).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'})} IST · {r.guests} guests</p><p className="mt-2 break-all text-xs text-muted-foreground">Reservation {r._id}</p>{testCheckout&&<Link className="ff-button ff-button-outline mt-4" href={'/checkout/'+r._id}>View test checkout / receipt</Link>}</article>)}</div>
}
