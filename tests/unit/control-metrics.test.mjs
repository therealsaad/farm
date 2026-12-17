import test from 'node:test';
import assert from 'node:assert/strict';
import {forecastWindow,controlMetrics,crmByCity} from '../../backend/services/business-automation/control-metrics.mjs';
const range=forecastWindow(new Date('2026-12-17T10:00:00Z'));const p={_id:'p',name:'Fictional',city:'Nashik'};
const booking=(offset,hours,quotedPaise=10000)=>({propertyId:'p',startsAt:new Date(+range.start+offset*3600000),endsAt:new Date(+range.start+(offset+hours)*3600000),quotedPaise});
test('forecast uses complete IST days and merges overlapping booked hours',()=>{
 assert.equal(range.end.toISOString(),'2026-12-16T18:30:00.000Z');
 const m=controlMetrics([p],[booking(-1,3),booking(1,3),booking(4,2),{...booking(5,2),propertyId:'foreign'}],range);
 assert.equal(m.bookedHours,6);assert.equal(m.completed,3);assert.equal(m.quotedPaise,30000);assert.equal(m.forecast,null);
});
test('forecast requires sufficient complete bounded data and stays within capacity',()=>{
 const b=Array.from({length:5},(_,i)=>booking(i*24,4));
 const m=controlMetrics([p],b,range);assert.equal(m.forecast.quotedPaise,12500);assert.ok(m.forecast.bookedHourSharePercent<=100);
 assert.equal(controlMetrics([p],b,range,true).reason,'sample_capped');
 assert.equal(controlMetrics([],b,range).forecast,null);
});
test('CRM counts explicitly consented drafts and excludes revoked records',()=>{
 const r=crmByCity([{city:'Nashik',followUp:true,followUpDraft:{}},{city:'Nashik',marketing:true,marketingDraft:{source:'model_selected'}},{city:'Nashik',marketing:false,marketingDraft:{source:'model_selected'}},{city:'Other',followUp:true}],['Nashik','Pune']);
 assert.deepEqual(r,[{city:'Nashik',followUp:1,marketing:1,drafts:1,aiDrafts:1}]);
});
