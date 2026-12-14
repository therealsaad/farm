import test from 'node:test';
import assert from 'node:assert/strict';
import {detectLanguage,tr,LANGUAGES,languageTag} from '../../lib/concierge-language.mjs';
import {validateChat,runConciergeChat} from '../../backend/services/concierge-chat.mjs';
async function collect(iter){const out=[];for await(const e of iter)out.push(e);return out}
test('automatic detection for English, Hindi, Marathi, Hinglish and Roman Marathi',()=>{
 for(const [text,lang] of [['Find a villa in Nashik','en'],['मुझे नाशिक में विला चाहिए','hi'],['मला नाशिकमध्ये व्हिला पाहिजे','mr'],['Nashik mein pool wala villa dikhao','hinglish'],['Mala Nashik madhe villa pahije','mr']])assert.equal(detectLanguage([text]),lang);
});
test('ambiguous short follow-up inherits prior language; explicit switching and override',()=>{
 assert.equal(detectLanguage(['मला व्हिला पाहिजे','8']),'mr');
 assert.equal(detectLanguage(['मुझे विला चाहिए','Find another villa']),'en');
 assert.equal(detectLanguage(['Find a villa','pool wala dikhao']),'hinglish');
 assert.equal(detectLanguage(['Find a villa'],'mr'),'mr');
 assert.equal(detectLanguage([]),'en');assert.equal(languageTag('hinglish'),'hi-Latn-IN');
 for(const language of ['fr',{},'__proto__',null])assert.throws(()=>validateChat({messages:['Find villa'],language}),e=>e.status===400);
});
test('localized chat preserves exact inventory and availability caveats in all languages',async()=>{
 const property={slug:'real',name:'Stored name',hourlyRatePaise:150001,availability:{quotedPaise:600004,availableTimes:['10:00']}};
 for(const language of LANGUAGES){
  const messages=validateChat({messages:['Nashik','8 guests'],language});
  const events=await collect(runConciergeChat({provider:{chooseTool:async({messages})=>{assert.match(messages[0].content,/Response language preference is /);return {name:'search_inventory',arguments:{city:'Nashik',guests:8}}}},tools:{search_inventory:async()=>({properties:[property],complete:false,availabilityChecked:true})},messages,language}));
  assert.ok(events.every(e=>e.language===language));assert.deepEqual(events.find(e=>e.type==='cards').properties,[property]);
  assert.ok(events.some(e=>e.text===tr(language,'matches',{n:1})));assert.ok(events.some(e=>e.text===tr(language,'checked')));assert.ok(events.some(e=>e.text===tr(language,'more')));assert.equal(events.at(-1).type,'done');
 }
});
test('localized clarification, missing listing, disabled availability and empty results',async()=>{
 const language='mr',messages=validateChat({messages:['मला व्हिला पाहिजे']});
 const run=(call,tools={})=>collect(runConciergeChat({provider:{chooseTool:async()=>call},tools,messages}));
 const noCall=await run(null);assert.ok(noCall.some(e=>e.text===tr(language,'clarify')));
 for(const [status,key] of [[400,'unclear'],[404,'missing'],[409,'disabled']]){
  const out=await run({name:'get_property',arguments:{slug:'x'}},{get_property:async()=>{throw Object.assign(Error('private error'),{status})}});
  assert.ok(out.some(e=>e.text===tr(language,key)));assert.ok(!out.some(e=>e.text?.includes('private error')));
 }
 const empty=await run({name:'search_inventory',arguments:{}},{search_inventory:async()=>({properties:[],complete:true,availabilityChecked:false})});
 assert.ok(empty.some(e=>e.text===tr(language,'noMatches')));
});
