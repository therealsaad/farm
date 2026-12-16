'use client';
import {useMemo,useState} from 'react';
import {RotateCcw} from 'lucide-react';
import {camera,projectScene} from '@/lib/retreat-model.mjs';
export default function RetreatViewer(){
 const [yaw,setYaw]=useState(35),[pitch,setPitch]=useState(38),[zoom,setZoom]=useState(1);
 const faces=useMemo(()=>projectScene(yaw,pitch,zoom),[yaw,pitch,zoom]);
 function reset(){setYaw(35);setPitch(38);setZoom(1)}
 return <div className="space-y-4"><svg viewBox="0 0 640 420" role="img" aria-label="Rotatable conceptual three-dimensional retreat with house, pool and trees" className="w-full rounded-xl bg-[#dfe7d7]"><ellipse cx="320" cy="290" rx="233" ry="72" fill="#627c65" opacity=".12"/>{faces.map(f=><polygon key={f.id} points={f.points} fill={f.color} stroke={f.color} strokeWidth=".35" strokeLinejoin="round"/>)}</svg><div className="grid gap-4 sm:grid-cols-3"><label className="text-sm">Rotation · {yaw}°<input type="range" className="mt-2 block w-full accent-primary" min="-180" max="180" step="5" value={yaw} onChange={e=>setYaw(camera(Number(e.target.value),pitch,zoom).yaw)}/></label><label className="text-sm">Elevation · {pitch}°<input type="range" className="mt-2 block w-full accent-primary" min="20" max="65" value={pitch} onChange={e=>setPitch(camera(yaw,Number(e.target.value),zoom).pitch)}/></label><label className="text-sm">Zoom · {Math.round(zoom*100)}%<input type="range" className="mt-2 block w-full accent-primary" min=".65" max="1.35" step=".05" value={zoom} onChange={e=>setZoom(camera(yaw,pitch,Number(e.target.value)).zoom)}/></label></div><button type="button" onClick={reset} className="ff-button ff-button-outline"><RotateCcw size={16}/> Reset view</button></div>
}
