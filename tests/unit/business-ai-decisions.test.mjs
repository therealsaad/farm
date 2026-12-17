import test from 'node:test';
import assert from 'node:assert/strict';
import {createBusinessDecisionProvider} from '../../backend/providers/ai/business-decisions.mjs';
import {scenario,campaignCopy} from '../../backend/services/business-automation/ai-scenarios.mjs';
const response=choice=>new Response(JSON.stringify({done:true,message:{content:JSON.stringify(choice)}}));
test('local structured decision uses fixed URL and rejects extra fields',async()=>{
 const args={instruction:'Classify',input:'fictional',choices:['positive','mixed']};
 const provider=createBusinessDecisionProvider({fetchImpl:async(url,options)=>{assert.equal(url,'http://127.0.0.1:11434/api/chat');assert.equal(options.redirect,'error');assert.deepEqual(JSON.parse(options.body).format.properties.choice.enum,args.choices);return response({choice:'mixed'})}});
 assert.equal(await provider.select(args),'mixed');
 for(const value of [{choice:'other'},{choice:'mixed',action:'send'},null])await assert.rejects(createBusinessDecisionProvider({fetchImpl:async()=>response(value)}).select(args),/Invalid model decision/);
});
test('fictional samples are allowlisted and campaign copy cannot imply inventory',()=>{
 assert.equal(scenario('review','mixed').choices.includes('mixed'),true);
 assert.equal(scenario('support','__proto__'),null);
 assert.equal(scenario('arbitrary','positive'),null);
 assert.throws(()=>campaignCopy('explore','Nashik',0));
 assert.throws(()=>campaignCopy('wait','Nashik',1));
 assert.match(campaignCopy('compare','Nashik',2),/No real offer/);
});
