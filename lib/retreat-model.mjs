// Small original orthographic 3D scene. No real-property dimensions or imagery.
const faces=[];
function face(points,color){faces.push({points,color})}
function box(x,y,z,w,h,d,colors){
 const a=[x,y,z],b=[x+w,y,z],c=[x+w,y,z+d],e=[x,y,z+d],A=[x,y+h,z],B=[x+w,y+h,z],C=[x+w,y+h,z+d],E=[x,y+h,z+d];
 face([a,b,c,e],colors[0]);face([A,E,C,B],colors[1]);face([a,A,B,b],colors[2]);face([b,B,C,c],colors[3]);face([c,C,E,e],colors[2]);face([e,E,A,a],colors[3]);
}
box(-5,-.24,-4,10,.24,8,['#355946','#78936b','#355946','#42694f']);
box(-3.4,.02,-2.7,6.8,.12,5.4,['#ac9b7c','#d9c8a8','#ac9b7c','#c0ac8a']);
box(-2.8,.14,-2.2,5.6,1.8,2.7,['#b39b79','#e1d3b5','#d3b895','#ac9171']);
box(-3,1.94,-2.4,6,.25,3.1,['#254a3c','#355c4b','#1c3c30','#294b3d']);
for(let i=0;i<3;i++)box(-2.35+i*1.65,.25,.51,1.25,1.35,.035,['#355d58','#648b80','#345a54','#50776b']);
box(-2.4,.15,1.04,4.8,.08,1.2,['#3a716b','#92c7bc','#4b837b','#66a398']);
for(const [x,z] of [[-4,-2.8],[4,-2.8],[-4,2.8],[4,2.8],[-4,.2],[4,.2]]){
 box(x-.1,0,z-.1,.2,.85,.2,['#765b40','#92714d','#765b40','#654b36']);
 const y=.65,t=[x,2.1,z],a=[x-.55,y,z-.55],b=[x+.55,y,z-.55],c=[x+.55,y,z+.55],d=[x-.55,y,z+.55];face([a,b,c,d],'#294f39');face([a,t,b],'#507d51');face([b,t,c],'#365f42');face([c,t,d],'#426e48');face([d,t,a],'#628e59');
}
export const MODEL_FACES=Object.freeze(faces.map(f=>Object.freeze({color:f.color,points:Object.freeze(f.points.map(p=>Object.freeze(p)))})));
const clamp=(v,a,b,fallback)=>Number.isFinite(v)?Math.max(a,Math.min(b,v)):fallback;
export function camera(yaw=35,pitch=38,zoom=1){return {yaw:clamp(yaw,-180,180,35),pitch:clamp(pitch,20,65,38),zoom:clamp(zoom,.65,1.35,1)}}
export function projectScene(yaw,pitch,zoom){
 const c=camera(yaw,pitch,zoom),a=c.yaw*Math.PI/180,b=c.pitch*Math.PI/180,ca=Math.cos(a),sa=Math.sin(a),cb=Math.cos(b),sb=Math.sin(b),scale=35*c.zoom;
 function project([x,y,z]){const X=ca*x-sa*z,Z=sa*x+ca*z;return {x:320+X*scale,y:208+(Z*sb-y*cb)*scale,depth:Z*cb+y*sb}}
 return MODEL_FACES.map((f,i)=>{const p=f.points.map(project);return {id:i,color:f.color,depth:p.reduce((s,v)=>s+v.depth,0)/p.length,points:p.map(v=>v.x.toFixed(2)+','+v.y.toFixed(2)).join(' ')}}).sort((a,b)=>a.depth-b.depth||a.id-b.id);
}
