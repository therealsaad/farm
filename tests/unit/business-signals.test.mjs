import test from 'node:test';
import assert from 'node:assert/strict';
import {leadSignal,priceSuggestion,ratingSummary,supportQueue} from '../../backend/services/business-automation/signals.mjs';
test('lead signal uses explicit inventory and bounds counts',()=>{
 assert.deepEqual(leadSignal(0),{matchCount:0,capped:false,nextAction:'wait_for_inventory'});
 assert.deepEqual(leadSignal(101),{matchCount:100,capped:true,nextAction:'review_inventory'});
 assert.throws(()=>leadSignal(-1));
});
test('price suggestions are bounded and require review',()=>{
 assert.equal(priceSuggestion(10000,4).suggestedPaise,10000);
 assert.equal(priceSuggestion(10000,5).suggestedPaise,10500);
 assert.equal(priceSuggestion(100000000,5).suggestedPaise,100000000);
 assert.equal(priceSuggestion(10000,20).requiresReview,true);
 assert.throws(()=>priceSuggestion(0,5));
});
test('rating classification and safe human routing',()=>{
 assert.deepEqual(ratingSummary([1,2,3,4,5,0,6,'5']),{positive:2,neutral:1,negative:2,sample:5,source:'rating_only'});
 assert.equal(supportQueue('technical_issue'),'technical_team');
 assert.equal(supportQueue('__proto__'),'human_review');
});
