'use client';
import {useEffect,useRef,useState} from 'react';
import {countAt,MOTION} from '@/lib/motion-primitives.mjs';
const format=n=>Number.isSafeInteger(n)?n.toLocaleString('en-IN'):String(n??'—');
export default function AnimatedCounter({value}){
 const [display,setDisplay]=useState(value),shown=useRef(value),previous=useRef(value),node=useRef(null);
 useEffect(()=>{
  const media=window.matchMedia('(prefers-reduced-motion: reduce)');let frame=0,observer=null,start=null;
  const target=value,from=shown.current,changed=previous.current!==target;previous.current=target;
  const commit=n=>{shown.current=n;setDisplay(n)};
  function finish(){cancelAnimationFrame(frame);observer?.disconnect();commit(target)}
  function tick(now){if(media.matches){finish();return}start??=now;const p=(now-start)/MOTION.counter;commit(countAt(from,target,p));if(p<1)frame=requestAnimationFrame(tick)}
  function change(){if(media.matches)finish()}
  if(!changed||media.matches||!Number.isSafeInteger(target)||!Number.isSafeInteger(from)||!node.current||!('IntersectionObserver' in window)){finish();return}
  observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){observer.disconnect();frame=requestAnimationFrame(tick)}},{threshold:0});
  observer.observe(node.current);media.addEventListener('change',change);
  return()=>{cancelAnimationFrame(frame);observer?.disconnect();media.removeEventListener('change',change)}
 },[value]);
 return <span ref={node} className="inline-grid tabular-nums"><span className="invisible col-start-1 row-start-1" aria-hidden="true">{format(value)}</span><span className="col-start-1 row-start-1" aria-hidden="true">{format(display)}</span><span className="sr-only">{format(value)}</span></span>
}
