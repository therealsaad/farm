'use client';
import {useEffect,useRef,useState} from 'react';
import Link from 'next/link';
import {ArrowUpRight} from 'lucide-react';
import {STORY_SCENES,STORY_MOTION,STORY_QUERY,storyIndex} from '@/lib/scroll-story.mjs';
export default function ScrollStory({preview=false}){
 const root=useRef(null),art=useRef(null),sky=useRef(null),mountains=useRef(null),foreground=useRef(null),progress=useRef(null);
 const [chapter,setChapter]=useState(0);
 useEffect(()=>{
  const node=root.current,media=window.matchMedia(STORY_QUERY);
  let disposed=false,near=false,loading=false,observer=null,context=null,generation=0;
  function reset(){generation++;context?.revert();context=null;loading=false;if(!disposed)setChapter(0)}
  async function enable(){
   if(disposed||!near||!media.matches||loading||context)return;
   loading=true;const version=++generation;
   try{
    const [{gsap},{ScrollTrigger}]=await Promise.all([import('gsap'),import('gsap/ScrollTrigger')]);
    if(disposed||version!==generation||!media.matches||!node?.isConnected)return;
    gsap.registerPlugin(ScrollTrigger);
    context=gsap.context(()=>{
     const sequence=gsap.timeline({defaults:{ease:'none'},scrollTrigger:{trigger:node,start:'top 85%',end:'bottom 25%',scrub:STORY_MOTION.scrub,invalidateOnRefresh:true,onUpdate:self=>setChapter(storyIndex(self.progress))}});
     sequence.fromTo(sky.current,{y:0},{y:STORY_MOTION.sky},0)
       .fromTo(mountains.current,{y:0},{y:STORY_MOTION.mountains},0)
       .fromTo(foreground.current,{y:0},{y:STORY_MOTION.foreground},0)
       .fromTo(progress.current,{scaleX:0},{scaleX:1},0);
    },node);
   }catch{if(version===generation){context?.revert();context=null;setChapter(0)}}
   finally{if(version===generation)loading=false}
  }
  function change(){if(!media.matches)reset();else void enable()}
  if(node&&'IntersectionObserver' in window){observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){near=true;observer.disconnect();void enable()}},{rootMargin:'320px 0px'});observer.observe(node)}
  media.addEventListener('change',change);
  return()=>{disposed=true;observer?.disconnect();media.removeEventListener('change',change);reset()}
 },[]);
 return <section ref={root} aria-labelledby="story-title" className="ff-story-section bg-[#102d24] text-[#f7f4eb]"><div className="ff-shell py-16 sm:py-24"><div className="max-w-3xl"><p className="ff-kicker text-[#b4d6b5]">The FunFarm journey</p><h2 id="story-title" className="ff-display mt-4 text-[clamp(2.8rem,6vw,5.4rem)]">From the everyday<br/>to the extraordinary.</h2><p className="mt-5 max-w-xl text-[#d7e4d7]">Three moments, one escape. Scroll at your own pace or jump directly to the experience you want.</p></div><div className="mt-10 grid gap-10 lg:grid-cols-[1.25fr_.75fr] lg:items-start"><figure ref={art} className="ff-story-art relative isolate overflow-hidden rounded-[2rem] lg:sticky lg:top-28"><div ref={sky} className="ff-story-layer"><img src="/showcase/story-sky.svg" alt="" width="1200" height="800" loading="lazy" decoding="async"/></div><div ref={mountains} className="ff-story-layer"><img src="/showcase/story-mountains.svg" alt="" width="1200" height="800" loading="lazy" decoding="async"/></div><div ref={foreground} className="ff-story-layer"><img src="/showcase/story-foreground.svg" alt="" width="1200" height="800" loading="lazy" decoding="async"/></div><div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-[#10251e]/75 via-transparent to-transparent"/><figcaption className="absolute inset-x-0 bottom-0 p-5 sm:p-7"><p className="text-xs text-white/80">Original Sahyadri-inspired concept artwork · not a real listing</p><div aria-hidden="true" className="ff-story-progress mt-4 h-1 overflow-hidden rounded-full bg-white/25"><div ref={progress} className="h-full origin-left bg-[#c4d8b4]"/></div></figcaption></figure><div className="grid gap-4">{STORY_SCENES.map((s,i)=><article key={s.id} className={'ff-story-chapter rounded-2xl border p-6 sm:p-8 '+(chapter===i?'border-[#b4d6b5]':'border-white/20')}><p className="ff-kicker text-[#b4d6b5]">0{i+1} / {s.label}</p><h3 className="ff-display mt-4 text-3xl sm:text-4xl">{s.title}</h3><p className="mt-4 text-sm leading-relaxed text-[#d7e4d7]">{preview&&s.id==='explore'?'Explore our destination illustrations while live maps are unavailable.':preview&&s.id==='conversation'?'Meet the multilingual concierge; voice and chat are not available yet.':s.description}</p><Link href={preview&&s.id==='explore'?'#destinations':preview&&s.id==='conversation'?'#concierge':s.href} className="ff-button mt-6 bg-[#f7f4eb] text-[#102d24]">{preview&&s.id==='explore'?'Explore destinations':preview&&s.id==='conversation'?'Meet Fern':s.action} <ArrowUpRight size={17}/></Link></article>)}</div></div></div></section>
}
