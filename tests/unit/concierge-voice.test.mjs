import test from 'node:test';
import assert from 'node:assert/strict';
import {createVoiceController,speechLocale,selectSpeechVoice} from '../../lib/concierge-voice.mjs';
import {spokenReply} from '../../lib/concierge-voice-labels.mjs';
function harness(){
 const instances=[],spoken=[],timers=new Map();let next=0,cancels=0;
 class Recognition{constructor(){this.processLocally=false;instances.push(this)}start(){this.onstart?.()}stop(){this.onend?.()}abort(){this.aborted=true}}
 class Utterance{constructor(text){this.text=text}}
 const synthesis={getVoices:()=>[{lang:'en-IN',localService:true},{lang:'hi-IN',localService:false},{lang:'mr-IN',localService:true}],speak:u=>{spoken.push(u);u.onstart?.()},cancel:()=>{cancels++}};
 const controller=createVoiceController({Recognition,synthesis,Utterance,setTimer:fn=>{timers.set(++next,fn);return next},clearTimer:id=>timers.delete(id)});
 return {controller,instances,spoken,timers,cancels:()=>cancels};
}
const result=(transcript,isFinal)=>Object.assign([{transcript}],{isFinal});
test('locale and local voice preference never silently choose a remote or wrong-language voice',()=>{
 assert.equal(speechLocale('hinglish'),'hi-IN');assert.equal(speechLocale('mr'),'mr-IN');
 const voices=[{lang:'hi-IN',localService:false},{lang:'hi',localService:true},{lang:'en-IN',localService:true}];
 assert.equal(selectSpeechVoice(voices,'hi').lang,'hi');assert.equal(selectSpeechVoice(voices,'mr'),null);assert.equal(selectSpeechVoice(voices,'hi',true).lang,'hi-IN');
});
test('interim transcript is not submitted, final speech and manual finish are bounded',()=>{
 const h=harness(),final=[],preview=[],states=[];
 h.controller.listen({lang:'mr',onTranscript:x=>preview.push(x),onFinal:x=>final.push(x),onState:x=>states.push(x)});
 const r=h.instances[0];assert.equal(r.lang,'mr-IN');assert.equal(r.processLocally,true);
 r.onresult({results:[result('मला',false)]});assert.deepEqual(final,[]);
 r.onresult({results:[result('मला व्हिला पाहिजे',true)]});h.controller.finishListening();
 assert.deepEqual(final,['मला व्हिला पाहिजे']);assert.equal(preview[0],'मला');assert.deepEqual(states,['starting','listening','idle']);assert.equal(h.timers.size,0);
});
test('interruption cancels synthesis and ignores stale recognition callbacks',()=>{
 const h=harness(),final=[],states=[];
 h.controller.speak({text:'Hello',lang:'en',onState:x=>states.push(x)});const stale=h.spoken[0].onend;
 h.controller.listen({lang:'hi',allowOnline:true,onFinal:x=>final.push(x)});assert.equal(h.cancels(),1);assert.equal(h.instances[0].processLocally,false);stale();assert.equal(states.at(-1),'speaking');
 const r=h.instances[0],oldResult=r.onresult,oldEnd=r.onend;h.controller.cancel();oldResult({results:[result('old',true)]});oldEnd();assert.deepEqual(final,[]);assert.equal(r.aborted,true);assert.equal(h.timers.size,0);
});
test('missing local recognition and missing voice fail closed; online must be explicit',()=>{
 class Legacy{start(){throw Error('must not start')}}
 let errors=[];const c=createVoiceController({Recognition:Legacy});assert.equal(c.listen({lang:'en',onError:x=>errors.push(x)}),false);assert.deepEqual(errors,['localUnavailable']);
 const h=harness();assert.equal(h.controller.speak({text:'test',lang:'hi',onError:x=>errors.push(x)}),false);assert.equal(errors.at(-1),'voiceUnavailable');assert.equal(h.spoken.length,0);
});
test('capture timeout releases mic and never submits partial results',()=>{
 const h=harness(),final=[],errors=[];h.controller.listen({lang:'en',onFinal:x=>final.push(x),onError:x=>errors.push(x)});h.instances[0].onresult({results:[result('partial',false)]});[...h.timers.values()][0]();assert.deepEqual(final,[]);assert.deepEqual(errors,['timeout']);assert.equal(h.instances[0].aborted,true);
});
test('spoken summaries preserve stored prices, mark synthetic listings and limit cards',()=>{
 const p={name:'Test villa',city:'Nashik',maxGuests:8,hourlyRatePaise:150001,mode:'test'};
 const output=spokenReply({text:'Matches.',language:'en',properties:[p,p,{...p,name:'Third property'}]});assert.match(output,/1500\.01 rupees per hour/);assert.match(output,/Fictional test listing/);assert.ok(!output.includes('Third property'));
});
