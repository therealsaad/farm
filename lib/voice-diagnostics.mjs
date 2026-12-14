export const SPEECH_SAMPLES=Object.freeze({
 en:'Find a farmhouse in Nashik for twelve guests with a pool.',
 hi:'नाशिक में बारह लोगों के लिए पूल वाला फार्महाउस चाहिए।',
 mr:'नाशिकमध्ये बारा पाहुण्यांसाठी पूल असलेले फार्महाऊस पाहिजे.',
 hinglish:'Nashik mein baarah logon ke liye pool wala farmhouse chahiye.'
});
export const elapsed=(start,end)=>Number.isFinite(start)&&Number.isFinite(end)&&end>=start?Math.round(end-start):null;
const words=text=>String(text??'').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu,' ').trim().split(/\s+/).filter(Boolean).slice(0,250);
export function compareTranscript(reference,actual){
 const a=words(reference),b=words(actual);if(!a.length)return null;
 let prev=Array.from({length:b.length+1},(_,i)=>i);
 for(let i=1;i<=a.length;i++){const next=[i];for(let j=1;j<=b.length;j++)next[j]=Math.min(prev[j]+1,next[j-1]+1,prev[j-1]+(a[i-1]===b[j-1]?0:1));prev=next}
 const errors=prev[b.length];return {referenceWords:a.length,recognizedWords:b.length,errors,werPercent:Math.round(errors/a.length*1000)/10};
}
export function speechCapabilities({Recognition,synthesis,Utterance,secure=true},language){
 let recognition=false,localOption=false,localVoice=false;
 if(secure&&typeof Recognition==='function'){try{const r=new Recognition();recognition=true;localOption='processLocally' in r}catch{}}
 try{const target=({en:'en',hi:'hi',mr:'mr',hinglish:'hi'})[language]??'en';localVoice=!!Utterance&&Array.from(synthesis?.getVoices()??[]).some(v=>v.localService===true&&typeof v.lang==='string'&&v.lang.toLowerCase().split('-')[0]===target)}catch{}
 return {secure:!!secure,recognition,localOption,localVoice};
}
export const METRICS=Object.freeze(['micStart','firstTranscript','finalTranscript','firstAnswer','responseComplete','speechStart','speechComplete']);
export function recordMetric(previous,name,ms){return METRICS.includes(name)&&Number.isFinite(ms)&&ms>=0&&ms<=120000?{...previous,[name]:Math.round(ms)}:previous}
export function summarizeDurations(values){const sorted=values.filter(v=>Number.isFinite(v)&&v>=0).sort((a,b)=>a-b);if(!sorted.length)return null;const quantile=p=>sorted[Math.ceil(p*sorted.length)-1];return {count:sorted.length,p50:quantile(.5),p95:quantile(.95)}}
