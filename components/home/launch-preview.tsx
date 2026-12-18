export default function LaunchPreview(){
 return <main className="min-h-screen bg-[#102d24] text-[#f7f4eb]">
   <div className="relative isolate flex min-h-[75vh] items-center overflow-hidden">
     <img src="/showcase/nashik-vineyards.svg" alt="" className="absolute inset-0 -z-20 h-full w-full object-cover opacity-45"/>
     <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#102d24] via-[#102d24]/80 to-transparent"/>
     <div className="mx-auto w-full max-w-6xl px-6 py-24 sm:px-12">
       <p className="text-xl font-semibold tracking-widest">FUNFARM</p>
       <p className="mt-14 text-sm font-semibold uppercase tracking-[0.24em] text-[#d0e6c8]">Launch preview</p>
       <h1 className="ff-display mt-4 max-w-3xl text-5xl leading-tight sm:text-7xl">A little closer to nature.</h1>
       <p className="mt-6 max-w-xl text-lg leading-relaxed text-[#e1eadc]">A new way to discover countryside retreats is in development. FunFarm is preparing its marketplace for verified properties, safe bookings and multilingual assistance.</p>
       <p className="mt-8 max-w-xl rounded-xl border border-white/25 bg-[#102d24]/70 p-4 text-sm">This public preview is informational only. Sign-ups, bookings, payments and AI messaging are not available yet. No reservations are being accepted.</p>
     </div>
   </div>
   <section className="mx-auto max-w-6xl px-6 py-12 sm:px-12"><h2 className="ff-display text-3xl">Explore the idea</h2><p className="mt-3 text-[#d0e6c8]">Original concept artwork, not photographs of bookable properties.</p><div className="mt-6 grid gap-4 sm:grid-cols-3">{[['Nashik','nashik-vineyards.svg'],['Igatpuri','igatpuri-mist.svg'],['Trimbakeshwar','trimbak-hills.svg']].map(([name,art])=><article key={name} className="overflow-hidden rounded-xl border border-white/15"><img className="aspect-[16/10] w-full object-cover" src={'/showcase/'+art} alt=""/><h3 className="p-4 text-xl">{name}</h3></article>)}</div></section>
 </main>
}
