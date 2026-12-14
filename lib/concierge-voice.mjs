// Browser adapter with explicit capture, stale-event isolation and no audio storage.
export const speechLocale=lang=>({en:'en-IN',hi:'hi-IN',mr:'mr-IN',hinglish:'hi-IN'}[lang]??'en-IN');
export function selectSpeechVoice(voices,lang,allowOnline=false){
 const target=speechLocale(lang).toLowerCase(),base=target.split('-')[0];
 const eligible=Array.from(voices??[]).filter(v=>(allowOnline||v.localService===true)&&typeof v.lang==='string');
 return eligible.find(v=>v.lang.toLowerCase()===target)||eligible.find(v=>v.lang.toLowerCase().split('-')[0]===base)||null;
}
export function createVoiceController({Recognition,synthesis,Utterance,setTimer=setTimeout,clearTimer=clearTimeout}={}){
 let generation=0,recognition=null,utterance=null,timer=null;
 function clear(){if(timer!==null){clearTimer(timer);timer=null;}}
 function cancel(){
  generation++;clear();
  const r=recognition;recognition=null;
  if(r){r.onresult=r.onend=r.onerror=r.onstart=null;try{r.abort()}catch{}}
  if(utterance){utterance.onend=utterance.onerror=utterance.onstart=null;utterance=null;try{synthesis.cancel()}catch{}}
 }
 function listen({lang,allowOnline=false,onState=()=>{},onTranscript=()=>{},onFinal=()=>{},onError=()=>{}}){
  cancel();const token=generation;
  if(!Recognition){onError('unsupported');return false}
  let r;try{r=new Recognition()}catch{onError('unsupported');return false}
  if(!allowOnline&&!('processLocally' in r)){onError('localUnavailable');return false}
  try{if('processLocally' in r)r.processLocally=!allowOnline;r.lang=speechLocale(lang);r.continuous=false;r.interimResults=true;r.maxAlternatives=1;}catch{onError('localUnavailable');return false}
  recognition=r;let final='',interim='';
  const valid=()=>generation===token&&recognition===r;
  const fail=code=>{if(!valid())return;cancel();onState('idle');onError(code)};
  r.onstart=()=>{if(valid())onState('listening')};
  r.onresult=e=>{
   if(!valid())return;
   final='';interim='';
   for(let i=0;i<e.results.length;i++){const result=e.results[i],value=result[0]?.transcript??'';if(result.isFinal)final+=value+' ';else interim+=value+' ';}
   final=final.trim().slice(0,1000);interim=interim.trim().slice(0,Math.max(0,1000-final.length-1));onTranscript([final,interim].filter(Boolean).join(' '));
  };
  r.onerror=e=>fail(['not-allowed','service-not-allowed'].includes(e.error)?'permission':e.error==='language-not-supported'?'localUnavailable':e.error==='no-speech'?'noSpeech':'speechError');
  r.onend=()=>{if(!valid())return;clear();recognition=null;generation++;onState('idle');if(final)onFinal(final);else onError('noSpeech')};
  try{onState('starting');timer=setTimer(()=>fail('timeout'),25000);r.start();return true}catch{fail('speechError');return false}
 }
 function finishListening(){if(recognition){try{recognition.stop()}catch{cancel()}}}
 function speak({text,lang,allowOnline=false,onState=()=>{},onError=()=>{}}){
  cancel();if(!synthesis||!Utterance||!text?.trim()){onError('voiceUnavailable');return false}
  const voice=selectSpeechVoice(synthesis.getVoices(),lang,allowOnline);
  if(!voice){onError('voiceUnavailable');return false}
  const token=generation,u=new Utterance(text.slice(0,1800));utterance=u;u.voice=voice;u.lang=voice.lang;u.rate=0.93;u.pitch=1;
  const valid=()=>generation===token&&utterance===u;
  function end(error){if(!valid())return;clear();utterance=null;generation++;onState('idle');if(error)onError(error)}
  u.onstart=()=>{if(valid())onState('speaking')};u.onend=()=>end();u.onerror=()=>end('speechError');
  try{onState('speaking');timer=setTimer(()=>{if(valid()){cancel();onState('idle');onError('timeout')}},45000);synthesis.speak(u);return true}catch{end('speechError');return false}
 }
 return {listen,finishListening,speak,cancel};
}
