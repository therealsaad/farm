import test from 'node:test';import assert from 'node:assert/strict';
import {filterReview,reviewToForm} from '../../lib/concierge-filter-review.mjs';
test('exact search handoff preserves numeric budget and all simple filters',()=>{assert.deepEqual(reviewToForm({city:'Pune',guests:7,maxPricePaise:75025,type:'villa',amenities:['wifi','wifi'],cursor:'private'}),{q:'',city:'Pune',guests:'7',budget:'750.25',type:'villa',amenities:['wifi'],date:'',hours:'4',time:''})});
test('advanced constraints do not silently transfer or discard dates and total budget',()=>{assert.equal(reviewToForm(filterReview({city:'Pune',slot:{date:'2026-12-19',hours:4,guests:7}})),null);assert.equal(reviewToForm({city:'Pune',advanced:true}),null)});
test('unknown and invalid model fields never enter review',()=>{assert.equal(filterReview({guests:'7',ownerId:'private',amenities:['unknown'],maxPricePaise:0}),null)});

test('review round-trip keeps advanced guard and leaves unspecified guest count blank',()=>{assert.equal(reviewToForm(filterReview(filterReview({city:'Pune',slot:{date:'2026-12-19',hours:4,guests:7}}))),null);assert.equal(reviewToForm({city:'Pune'}).guests,'')});
