'use client';
import {useEffect,useRef} from 'react';
import {usePathname} from 'next/navigation';
import {playEntrance} from '@/lib/motion-primitives.mjs';
// Animate main content on pathname changes; do not remount layout, auth or checkout state.
export default function RouteEntrance(){
 const pathname=usePathname(),previous=useRef(null);
 useEffect(()=>{
  if(previous.current===null){previous.current=pathname;return}
  if(previous.current===pathname)return;previous.current=pathname;
  const media=window.matchMedia('(prefers-reduced-motion: reduce)');
  let animation=null,node=null;
  const frame=requestAnimationFrame(()=>{node=document.querySelector('main');if(node&&!media.matches&&!node.contains(document.activeElement))animation=playEntrance(node,{kind:'page'})});
  const cancel=()=>animation?.cancel(),change=()=>{if(media.matches)cancel()};
  media.addEventListener('change',change);document.addEventListener('focusin',cancel);
  return()=>{cancelAnimationFrame(frame);cancel();media.removeEventListener('change',change);document.removeEventListener('focusin',cancel)}
 },[pathname]);
 return null
}
