'use client';
import {useEffect,useRef,useState} from 'react';
import Link from 'next/link';
import Navbar from '@/components/navbar';
import {useAuth} from '@/lib/authContext';
import {request} from '@/lib/api';
const reasons={authority_not_verified:'Authority to manage the property could not be verified.',adult_representative_not_verified:'Adult representative eligibility could not be verified.',property_details_incomplete:'Property details are incomplete.',other:'Additional manual review is needed.'};
export default function Page(){const {user,loading}=useAuth();return <main><Navbar/><section className="mx-auto max-w-3xl px-5 pt-28 pb-16">{loading?<p role="status">Checking session…</p>:!user?<Link href="/auth/login" className="underline">Sign in to view owner onboarding</Link>:<Application key={user.id}/>}</section></main>;}
function Application(){
 const [data,setData]=useState(null),[enabled,setEnabled]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[refresh,setRefresh]=useState(0);
 const [propertyName,setPropertyName]=useState(''),[city,setCity]=useState(''),[relationship,setRelationship]=useState('owner'),[attestation,setAttestation]=useState(false),working=useRef(false),active=useRef(false);
 useEffect(()=>{active.current=true;return()=>{active.current=false}},[]);
 useEffect(()=>{const c=new AbortController();setError('');setEnabled(null);setData(null);(async()=>{try{
  const cap=await request('/owner-onboarding/capabilities','GET',undefined,c.signal);
  if(c.signal.aborted)return;setEnabled(cap.enabled===true);if(!cap.enabled)return;
  const result=await request('/owner-onboarding/application','GET',undefined,c.signal);if(!c.signal.aborted)setData(result);
 }catch(e){if(!c.signal.aborted){setEnabled(false);setError(e.message)}}})();return()=>c.abort()},[refresh]);
 async function submit(e){
  e.preventDefault();if(working.current||!attestation)return;working.current=true;setBusy(true);setError('');
  try{const result=await request('/owner-onboarding/application','POST',{propertyName,city,relationship,authorizedAdultRepresentative:attestation});if(active.current){setData({application:result.application,role:'user'});setAttestation(false);}}
  catch(e){if(active.current)setError(e.message)}finally{working.current=false;if(active.current)setBusy(false)}
 }
 const a=data?.application,canApply=data?.role==='user'&&(!a||a.status==='rejected'&&Number.isSafeInteger(a.revision));
 const input='block w-full rounded-xl border bg-background p-3 mt-1';
 return <div className="space-y-5"><Link href="/dashboard/user" className="text-sm underline">Back to your account</Link><h1 className="text-3xl font-semibold">Owner onboarding</h1><p className="text-sm text-muted-foreground">Apply, complete manual review, and receive owner permissions after approval. This does not publish a property.</p><div className="rounded-xl border p-4 text-sm">Local sandbox only. Use fictional property details. Do not upload identity documents, proof of ownership, financial information or personal contact details. Commercial owner onboarding requires an authorized adult representative.</div>
 {error&&<p role="alert">{error}</p>}
 {enabled===null||enabled&&!data?<p role="status">Loading application…</p>:!enabled?<p>Owner onboarding is unavailable in this environment.</p>:<>
 <div className="space-y-2 rounded-xl border bg-card p-5"><p className="text-sm text-muted-foreground">Application status</p><h2 className="text-xl font-semibold capitalize">{a?.status??(data.role==='admin'?'Existing owner':'Not submitted')}</h2>{a&&<><p>{a.propertyName||'Legacy application'} · {a.city||''}</p>{a.revision&&<p className="text-sm">Revision {a.revision}</p>}</>}{a?.status==='pending'&&<p className="text-sm">Your application is awaiting manual superadmin review. No owner permissions have been granted.</p>}{a?.status==='rejected'&&<p className="text-sm">{reasons[a.reason]||'Contact the administrator for review.'}</p>}{a?.status==='approved'&&data.role==='admin'&&<button className="rounded-lg bg-primary px-4 py-2 text-primary-foreground" onClick={()=>window.location.assign('/dashboard/admin')}>Open owner dashboard</button>}</div>
 {canApply&&<form onSubmit={submit} className="space-y-4 rounded-xl border bg-card p-5"><h2 className="text-xl font-semibold">{a?'Submit revised application':'New application'}</h2><label className="block text-sm">Proposed property name<input className={input} required minLength={2} maxLength={100} value={propertyName} onChange={e=>setPropertyName(e.target.value)}/></label><label className="block text-sm">Property city<input className={input} required minLength={2} maxLength={80} value={city} onChange={e=>setCity(e.target.value)}/></label><label className="block text-sm">Relationship to property<select className={input} value={relationship} onChange={e=>setRelationship(e.target.value)}><option value="owner">Owner</option><option value="authorized_representative">Authorized representative</option></select></label><label className="flex gap-2 text-sm"><input type="checkbox" required checked={attestation} onChange={e=>setAttestation(e.target.checked)}/>For this synthetic test application, the applicant represents an authorized adult property owner or representative.</label><button disabled={busy||!attestation} className="rounded-xl bg-primary px-4 py-3 text-primary-foreground disabled:opacity-50">{busy?'Submitting…':'Submit for review'}</button></form>}</>}
 <button disabled={busy} onClick={()=>setRefresh(v=>v+1)} className="rounded-lg border px-4 py-2">Refresh application status</button></div>;
}
