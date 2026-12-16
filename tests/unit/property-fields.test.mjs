import test from 'node:test';
import assert from 'node:assert/strict';
import {rupeesToPaise,AMENITIES,PROPERTY_TYPES} from '../../lib/property-fields.mjs';
test('INR price conversion uses integer paise without floating point rounding',()=>{
 for(const [value,expected] of [['0.01',1],['1.1',110],['1500.01',150001],['1000000',100000000]])assert.equal(rupeesToPaise(value),expected);
});
test('invalid, zero, over-limit and imprecise price strings rejected',()=>{
 for(const value of [null,1,'','0','0.00','-1','1.001','1e2','1,000','1000000.01','NaN',' 1','1.'])assert.equal(rupeesToPaise(value),null);
});
test('shared catalog is fixed and has unique values',()=>{
 assert.equal(new Set(AMENITIES).size,AMENITIES.length);assert.equal(AMENITIES.length,12);assert.deepEqual(PROPERTY_TYPES,['farmhouse','villa','cottage']);assert.ok(Object.isFrozen(AMENITIES));
});
