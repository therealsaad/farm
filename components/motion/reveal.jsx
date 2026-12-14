'use client';
import {useEffect,useRef} from 'react';
import {playEntrance} from '@/lib/motion-primitives.mjs';
// Never hide server-rendered content: animate once only on viewport entry.
export default function Reveal({children,className='',index=0,as:Tag='div'}){
 const ref=useRef(null);
 useEffect(()=>{
  const node=ref.current,media=window.matchMedia('(prefers-reduced-motion: reduce)');
  if(!node||media.matches||!('IntersectionObserver' in window))return;
  let animation=null,finished=false;
  const observer=new IntersectionObserver(entries=>{if(finished||!entries.some(e=>e.isIntersecting))return;finished=true;observer.disconnect();if(!media.matches)animation=playEntrance(node,{index})},{threshold:0,rootMargin:'0px 0px -32px 0px'});
  function cancel(){if(media.matches){finished=true;observer.disconnect();animation?.cancel()}}
  function focus(){finished=true;observer.disconnect();animation?.cancel()}
  media.addEventListener('change',cancel);node.addEventListener('focusin',focus);observer.observe(node);
  return()=>{observer.disconnect();animation?.cancel();media.removeEventListener('change',cancel);node.removeEventListener('focusin',focus)}
 },[index]);
 return <Tag ref={ref} className={className}>{children}</Tag>
}
