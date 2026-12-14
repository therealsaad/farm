import test from 'node:test';
import assert from 'node:assert/strict';
import {initialCatalog,catalogFilters,initialDestination,initialLanguage} from '../../lib/home-discovery.mjs';
test('homepage filters map to exact existing inventory fields',()=>{const f=initialCatalog({city:' Nashik ',guests:'08',price:'2500.01',type:'villa',amenity:'pool'});assert.deepEqual(catalogFilters(f),{city:'Nashik',guests:'8',maxPricePaise:'250001',type:'villa',amenities:'pool'});});
test('malformed and repeated URL params cannot become database operators',()=>{assert.deepEqual(catalogFilters({city:['Nashik','Igatpuri'],q:'x'.repeat(81),guests:'1001',price:'1e6',type:'constructor',amenity:{$ne:null}}),{});assert.deepEqual(catalogFilters({guests:'0',price:'0'}),{});});
test('destination and language links only select permitted values',()=>{assert.equal(initialDestination('Igatpuri'),'Igatpuri');assert.equal(initialDestination(['Nashik']),'Nashik');assert.equal(initialLanguage('mr'),'mr');assert.equal(initialLanguage('hinglish'),'hinglish');assert.equal(initialLanguage('constructor'),'auto');});
