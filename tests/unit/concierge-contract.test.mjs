import test from 'node:test';
import assert from 'node:assert/strict';
import {validateSearch,validateAvailability,validatePropertyLookup} from '../../backend/services/concierge-contract.mjs';
const now=Date.parse('2026-01-01T00:00:00Z'),slot={date:'2026-01-03',hours:4,guests:8};
test('exact paise budget, capacity and allowlisted amenities map into inventory filters',()=>{
 const r=validateSearch({city:' Pune ',slot,maxTotalPaise:600003,maxPricePaise:200000,amenities:['pool','pool','wifi']},now);
 assert.deepEqual(r.query,{city:'Pune',guests:'8',maxPricePaise:'150000',amenities:'pool,wifi'});
 assert.equal(r.slot.hours,4);assert.equal(validateSearch({slot,maxTotalPaise:1},now).impossible,true);
});
test('reject database operators, private fields, injection-shaped types and unknown fields',()=>{
 for(const input of [{city:{$ne:null}},{status:'draft'},{ownerId:'abc'},{guests:'4'},{amenities:['unknown']},{maxPricePaise:0},{maxTotalPaise:100},{slot,guests:9},{cursor:'invalid'},{q:'x'.repeat(81)},[],null])assert.throws(()=>validateSearch(input,now),e=>e.status===400);
 assert.throws(()=>validatePropertyLookup({slug:'test',includePrivate:true}),e=>e.status===400);
});
test('strict dates, duration, guest count and hourly times',()=>{
 assert.equal(validateAvailability({slug:'test',...slot,time:'10:00'},now).time,'10:00');
 for(const override of [{date:'2026-02-31'},{date:'2025-12-01'},{date:'2028-01-01'},{hours:5},{time:'25:00'},{time:'10:30'},{guests:0}])assert.throws(()=>validateAvailability({slug:'test',...slot,...override},now),e=>e.status===400);
});
