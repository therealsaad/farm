export const MOTION=Object.freeze({fast:180,normal:360,reveal:560,counter:650,ease:'cubic-bezier(.2,.75,.25,1)'});
export function boundedDelay(index=0){return Math.max(0,Math.min(240,Number.isFinite(index)?Math.floor(index)*60:0))}
export function countAt(from,to,progress){if(!Number.isSafeInteger(from)||!Number.isSafeInteger(to))return to;const t=Math.min(1,Math.max(0,Number.isFinite(progress)?progress:1));return Math.round(from+(to-from)*(1-(1-t)**3))}
export function revealFrames(kind='rise'){return kind==='page'?[{opacity:.7,transform:'translateY(6px)'},{opacity:1,transform:'none'}]:[{opacity:.55,transform:'translateY(14px)'},{opacity:1,transform:'none'}]}
export function playEntrance(node,{kind='rise',index=0,reduced=false}={}){if(reduced||typeof node?.animate!=='function')return null;return node.animate(revealFrames(kind),{duration:kind==='page'?MOTION.normal:MOTION.reveal,delay:boundedDelay(index),easing:MOTION.ease,fill:'none'})}
