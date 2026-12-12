export default function ReservationList({reservations=[]}){
 return reservations.length===0?<p>No reservations yet.</p>:<div className="grid gap-3">{reservations.map(r=><article key={r._id} className="rounded border p-4"><p className="font-semibold">{r.status} · ₹{(r.quotedPaise/100).toLocaleString('en-IN')}</p><p>{new Date(r.startsAt).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'})} IST · {r.guests} guests</p><p className="text-sm text-muted-foreground">Reservation {r._id}</p></article>)}</div>
}
