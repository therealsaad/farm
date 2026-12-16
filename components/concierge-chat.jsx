'use client';
import {useEffect,useRef,useState} from 'react';
import Link from 'next/link';
import VoicePanel from './concierge-voice-panel';
import VoiceDiagnostics from './voice-diagnostics';
import {compareTranscript,SPEECH_SAMPLES,recordMetric,elapsed} from '@/lib/voice-diagnostics.mjs';
import {filterReview} from '@/lib/concierge-filter-review.mjs';
import {amenityLabel} from '@/lib/property-fields.mjs';
import {createVoiceController} from '@/lib/concierge-voice.mjs';
import {voiceText,spokenReply} from '@/lib/concierge-voice-labels.mjs';
import {Send,Loader2} from 'lucide-react';
import {readNdjson} from '@/lib/ndjson.mjs';
import {LANGUAGES,LANGUAGE_OPTIONS,languageTag,detectLanguage,tr} from '@/lib/concierge-language.mjs';
const money=n=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR'}).format(n/100);
export default function ConciergeChat({initialLang='auto',onReview,inventoryOnly=false}){
 const [input,setInput]=useState(''),[turns,setTurns]=useState([]),[busy,setBusy]=useState(false),[status,setStatus]=useState('');
 const [preference,setPreference]=useState(initialLang),[detected,setDetected]=useState('en');
 const locale=preference==='auto'?detected:preference,t=(key,values)=>tr(locale,key,values);
 const [phase,setPhase]=useState('idle'),[capture,setCapture]=useState('follow'),[autoSend,setAutoSend]=useState(false),[readAloud,setReadAloud]=useState(true),[online,setOnline]=useState(false),[voiceError,setVoiceError]=useState('');
 const [metrics,setMetrics]=useState({}),[sampleMode,setSampleMode]=useState(false),[score,setScore]=useState(null);
 const metric=(name,ms)=>setMetrics(old=>recordMetric(old,name,ms));
 const active=useRef(false),working=useRef(false),abort=useRef(null),history=useRef([]),voice=useRef(null),generation=useRef(0),speechSettings=useRef({readAloud,online});
 speechSettings.current={readAloud,online};
 useEffect(()=>{active.current=true;voice.current=createVoiceController({Recognition:window.SpeechRecognition||window.webkitSpeechRecognition,synthesis:window.speechSynthesis,Utterance:window.SpeechSynthesisUtterance});return()=>{active.current=false;generation.current++;abort.current?.abort();voice.current?.cancel();voice.current=null}},[]);
 function interrupt(){
  generation.current++;abort.current?.abort();abort.current=null;working.current=false;voice.current?.cancel();setPhase('idle');setBusy(false);setStatus('');
 }
 function replay(turn){
  if(working.current)return;voice.current?.cancel();setPhase('idle');setVoiceError('');
  voice.current?.speak({text:spokenReply(turn),lang:turn.language,allowOnline:speechSettings.current.online,onState:setPhase,onError:setVoiceError,onMetric:metric});
 }
 function startVoice(){
  interrupt();setVoiceError('');setMetrics({});setScore(null);
  const lang=capture==='follow'?locale:capture;
  voice.current?.listen({lang,allowOnline:online,onState:setPhase,onMetric:metric,onTranscript:message=>{if(!sampleMode)setInput(message)},onFinal:message=>{
   if(!active.current)return;if(sampleMode){setScore(compareTranscript(SPEECH_SAMPLES[lang],message));return}setInput(message);
   if(autoSend)void sendMessage(message);
  },onError:setVoiceError});
 }
 function reset(){interrupt();history.current=[];setTurns([]);setInput('');setDetected('en');setVoiceError('');setMetrics({});setScore(null)}
 async function send(e){e.preventDefault();await sendMessage(input)}
 async function sendMessage(raw){
  const message=raw.trim();if(!message||working.current||sampleMode)return;
  const started=performance.now();let first=false;
  setMetrics(old=>Object.fromEntries(Object.entries(old).filter(([key])=>['micStart','firstTranscript','finalTranscript'].includes(key))));
  voice.current?.cancel();setPhase('idle');setVoiceError('');
  const messages=[...history.current,message].slice(-6);history.current=messages;
  let turnLanguage=detectLanguage(messages,preference);setDetected(turnLanguage);
  const id=crypto.randomUUID(),c=new AbortController(),version=++generation.current;abort.current=c;working.current=true;setBusy(true);setInput('');setStatus(tr(turnLanguage,'connecting'));
  let reply={id,message,language:turnLanguage,text:'',properties:[],availability:null,filters:null};
  setTurns(old=>[...old.slice(-11),reply]);
  const valid=()=>active.current&&generation.current===version;
  const patch=fields=>{if(!valid())return;reply={...reply,...fields};const snapshot=reply;setTurns(old=>old.map(t=>t.id===id?snapshot:t))};
  try{
   const res=await fetch('/api/funfarm/concierge/chat',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({messages,language:preference}),signal:c.signal,cache:'no-store'});
   if(!res.ok)throw Error('Request failed');
   let done=false;
   for await(const event of readNdjson(res.body,{signal:c.signal})){
    if(c.signal.aborted||!valid())break;
    if(LANGUAGES.includes(event.language)){turnLanguage=event.language;setDetected(turnLanguage);patch({language:turnLanguage});}
    if(event.type==='status')setStatus(event.text);
    else if(event.type==='text'){if(!first&&event.text){first=true;metric('firstAnswer',elapsed(started,performance.now()))}patch({text:reply.text+event.text});}
    else if(event.type==='filters')patch({filters:filterReview(event.filters)});
    else if(event.type==='cards')patch({properties:event.properties});
    else if(event.type==='availability')patch({availability:event.availability});
    else if(event.type==='error')throw Error(event.text);
    else if(event.type==='done'){done=true;metric('responseComplete',elapsed(started,performance.now()));break}
   }
   if(!done&&!c.signal.aborted)throw Error('Incomplete response');
   if(done&&valid()&&!c.signal.aborted&&speechSettings.current.readAloud)voice.current?.speak({text:spokenReply(reply),lang:turnLanguage,allowOnline:speechSettings.current.online,onState:setPhase,onError:setVoiceError});
  }catch{patch({error:tr(turnLanguage,c.signal.aborted?'stopped':'error')})}
  finally{if(valid()){working.current=false;abort.current=null;setBusy(false);setStatus('')}}
 }
 return <section lang={languageTag(locale)} className="space-y-4 rounded-2xl border bg-card p-5"><div className="flex flex-wrap items-center justify-between gap-2"><div><h2 className="text-xl font-semibold">{t('title')}</h2><p className="text-xs text-muted-foreground">{t('subtitle')}</p></div><button className="rounded-lg border px-3 py-2 text-sm" onClick={reset}>{t('reset')}</button></div><div className="flex flex-wrap items-center gap-3"><label className="text-sm">{t('language')} <select className="rounded-lg border bg-background p-2" disabled={busy||phase==='starting'||phase==='listening'} value={preference} onChange={e=>{setPreference(e.target.value);setScore(null)}}>{LANGUAGE_OPTIONS.map(o=><option key={o.id} value={o.id}>{o.label}</option>)}</select></label><p className="text-xs text-muted-foreground">{t('autoHint')}</p></div><p className="text-sm text-muted-foreground">{inventoryOnly?'Describe a city, guest count, hourly budget and amenities. Use exact inventory search for dates, durations and total budgets.':t('instructions')}</p>
 <VoicePanel locale={locale} phase={phase} busy={busy} capture={capture} setCapture={v=>{setCapture(v);setScore(null)}} autoSend={autoSend} setAutoSend={setAutoSend} readAloud={readAloud} setReadAloud={v=>{setReadAloud(v);if(!v&&phase==='speaking'){voice.current?.cancel();setPhase('idle')}}} online={online} setOnline={setOnline} error={voiceError} start={startVoice} finish={()=>voice.current?.finishListening()} stop={interrupt}/>
 <VoiceDiagnostics language={capture==='follow'?locale:capture} metrics={metrics} sampleMode={sampleMode} setSampleMode={v=>{setSampleMode(v);setScore(null)}} score={score} disabled={busy||phase!=='idle'}/>
 {turns.length===0&&<div className="flex flex-wrap gap-2">{[t('example1'),t('example2')].map(p=><button key={p} className="rounded-lg border px-3 py-2 text-sm" onClick={()=>setInput(p)}>{p}</button>)}</div>}
 <div className="max-h-[620px] space-y-5 overflow-y-auto" aria-label={t("conversation")}>{turns.map(t=><article key={t.id} lang={languageTag(t.language)} className="space-y-3"><p className="ml-auto max-w-[90%] whitespace-pre-wrap break-words rounded-xl bg-primary/10 p-3 text-sm">{t.message}</p>{t.text&&<><p className="whitespace-pre-wrap text-sm">{t.text}</p><button type="button" disabled={busy||phase==='listening'||phase==='starting'} className="text-xs underline disabled:opacity-50" onClick={()=>replay(t)}>{voiceText(t.language,'replay')}</button></>}{t.filters&&<div className="rounded-xl border bg-muted/40 p-3 text-xs"><p className="font-medium">AI interpreted filters · review before booking</p><div className="mt-2 flex flex-wrap gap-2">{[t.filters.city,t.filters.q,t.filters.guests===undefined?null:t.filters.guests+' guests',t.filters.maxPricePaise===undefined?null:money(t.filters.maxPricePaise)+' / hour',t.filters.type,...(t.filters.amenities??[]).map(amenityLabel)].filter(Boolean).map((v,i)=><span key={i} className="rounded-full border px-2 py-1">{v}</span>)}</div>{t.filters.advanced?<p className="mt-2">This plan includes advanced constraints. Review dates and total budget in exact search.</p>:onReview&&<button type="button" className="mt-2 underline" onClick={()=>onReview(t.filters)}>Review in exact inventory search</button>}</div>}{t.error&&<p role="alert" className="text-sm text-destructive">{t.error}</p>}{t.properties.length>0&&<div className="grid gap-3 sm:grid-cols-2">{t.properties.map(p=><div key={p.slug} className="space-y-2 rounded-xl border p-4"><h3 className="font-semibold">{p.name}</h3><p className="text-sm">{p.city} · {p.maxGuests} {tr(t.language,'guests')}</p><p className="font-medium">{money(p.hourlyRatePaise)} {tr(t.language,'hour')}</p>{p.mode==='test'&&<p className="text-xs">{tr(t.language,'test')}</p>}{p.availability&&<div className="text-sm"><p>{p.availability.date} · {p.availability.hours} {tr(t.language,'duration')} · {money(p.availability.quotedPaise)}</p><p>{tr(t.language,'starts')}: {p.availability.availableTimes.join(', ')}</p></div>}<div className="flex flex-wrap gap-3 text-sm"><Link href={p.detailPath} className="underline">{tr(t.language,'view')}</Link><button disabled={busy} className="underline" onClick={()=>setInput(tr(locale,'prompt',{slug:p.slug}))}>{tr(t.language,'check')}</button></div></div>)}</div>}{t.availability&&<div className="rounded-xl border p-3 text-sm"><p>{t.availability.date} · {t.availability.hours} {tr(t.language,'duration')} · {money(t.availability.quotedPaise)}</p><p>{tr(t.language,'starts')}: {t.availability.availableTimes.join(', ')||tr(t.language,'none')}</p><Link href={'/farmhouse/'+encodeURIComponent(t.availability.slug)} className="underline">{tr(t.language,'view')}</Link></div>}</article>)}</div>
 {busy&&<p role="status" className="flex items-center gap-2 text-sm"><Loader2 aria-hidden="true" className="h-4 w-4 motion-safe:animate-spin"/>{status}</p>}
 <form onSubmit={send} className="flex flex-wrap gap-2"><textarea aria-label={t("message")} className="min-w-0 flex-1 rounded-xl border bg-background p-3" rows={2} maxLength={1000} value={input} onChange={e=>setInput(e.target.value)} placeholder={t("placeholder")} disabled={busy}/><button disabled={sampleMode||busy||phase==='listening'||phase==='starting'||!input.trim()} className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 text-primary-foreground disabled:opacity-50"><Send aria-hidden="true" className="h-4 w-4"/> {t("send")}</button>{busy&&<button type="button" className="rounded-xl border px-4" onClick={interrupt}>{t("stop")}</button>}</form>
 </section>
}
