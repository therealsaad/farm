'use client';
import {useEffect,useRef} from 'react';
import Link from 'next/link';
import {ArrowDown,ArrowUpRight,AudioLines,Search} from 'lucide-react';
import {DESTINATIONS} from '@/lib/home-discovery.mjs';
export default function CinematicHero({preview=false}){
 const hero=useRef(null),art=useRef(null);
 useEffect(()=>{
  const media=window.matchMedia('(prefers-reduced-motion: reduce)'),node=hero.current,layer=art.current;
  if(!node||!layer)return;
  let frame=0,visible=true;
  function update(){frame=0;if(!visible||media.matches){layer.style.transform='';return}const y=Math.max(0,Math.min(64,-node.getBoundingClientRect().top*.12));layer.style.transform='translate3d(0,'+y+'px,0)'}
  function schedule(){if(!frame)frame=requestAnimationFrame(update)}
  const observer=typeof IntersectionObserver==='function'?new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;schedule()}):null;
  observer?.observe(node);window.addEventListener('scroll',schedule,{passive:true});media.addEventListener('change',schedule);schedule();
  return()=>{observer?.disconnect();window.removeEventListener('scroll',schedule);media.removeEventListener('change',schedule);cancelAnimationFrame(frame);layer.style.transform=''}
 },[]);
 return <section ref={hero} className="ff-cinema relative isolate overflow-hidden bg-[#102d24] text-[#f7f4eb]">
 <div ref={art} aria-hidden="true" className="ff-cinema-art absolute inset-x-0 -top-16 bottom-0 -z-20"><img src="/showcase/sahyadri-dusk.svg" alt="" width="1600" height="1000" fetchPriority="high" className="h-full w-full object-cover"/></div><div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-r from-[#10251e]/95 via-[#10251e]/75 to-[#10251e]/15"/>
 <div className="ff-shell flex min-h-[660px] flex-col justify-center py-14 sm:py-20"><div className="ff-entrance max-w-3xl"><p className="ff-kicker text-[#d6dfbb]">FunFarm / A different kind of escape</p><h1 className="ff-display mt-6 text-[clamp(3.5rem,8vw,8rem)]">Out of office.<br/><em className="font-normal text-[#c4d8b4]">Into nature.</em></h1><p className="mt-6 max-w-lg text-lg leading-relaxed text-[#e6eee0]">{preview?'Discover countryside stays and get a glimpse of the FunFarm experience.':'Discover countryside stays, explore real places and find the right retreat through conversation.'}</p><div className="mt-7 flex flex-wrap gap-3"><Link href={preview?'#concierge':'/ai-assistant'} className="ff-button bg-[#f7f4eb] text-[#102d24]"><AudioLines size={20}/> {preview?'Meet Fern':'Talk to FunFarm'} <ArrowUpRight size={17}/></Link><a href="#destinations" className="ff-button border-white/50 text-white"><ArrowDown size={17}/> Explore destinations</a></div></div>
 <form action="/search" method="get" aria-label="Search FunFarm inventory" className="relative mt-12 grid min-w-0 gap-3 rounded-2xl bg-[#f7f4eb] p-4 text-[#182d25] shadow-2xl sm:grid-cols-2 lg:grid-cols-[1.1fr_.65fr_.85fr_auto]"><label className="min-w-0 text-sm font-semibold">Where to?<select className="ff-search-control" name="city" defaultValue=""><option value="">All destinations</option>{DESTINATIONS.map(d=><option key={d}>{d}</option>)}</select></label><label className="min-w-0 text-sm font-semibold">Guests<input name="guests" type="number" min="1" max="1000" placeholder="Any" className="ff-search-control"/></label><label className="min-w-0 text-sm font-semibold">Max ₹ / hour<input name="price" inputMode="decimal" pattern="[0-9]{1,7}(\.[0-9]{1,2})?" placeholder="Any budget" className="ff-search-control"/></label><button className="ff-button self-end bg-[#214c3b] text-white"><Search size={19}/> Find a stay</button></form><p className="mt-3 text-xs text-[#e6eee0]">{preview?'FunFarm-managed inventory · Read-only browsing; bookings are unavailable.':'FunFarm-managed inventory · Availability checked on the property page.'}</p><p className="mt-4 text-xs text-[#e6eee0]">Original concept illustration, not a photograph of a listing.</p></div>
 </section>
}
