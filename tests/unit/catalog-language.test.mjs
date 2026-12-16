
import test from 'node:test';
import assert from 'node:assert/strict';
import {canonicalCatalogCity,normalizeCatalogLanguage} from '../../lib/catalog-language.mjs';
test('catalog vocabulary preserves quantities and hourly budget',()=>{
 assert.equal(normalizeCatalogLanguage('पुणे में ८ मेहमानों के लिए बगीचा वाला विला, अधिकतम १५०० रुपये प्रति घंटा।'),'Pune in 8 guests for garden with villa, maximum 1500 rupees per hour.');
 assert.equal(normalizeCatalogLanguage('इगतपुरीमध्ये ६ पाहुण्यांसाठी पार्किंग असलेला व्हिला, ताशी १२५० रुपये.'),'in Igatpuri 6 guests parking with villa, per hour 1250 rupees.');
});
test('unknown and negative wording is retained and total budget is not converted to hourly',()=>{
 assert.equal(normalizeCatalogLanguage('पूल नहीं चाहिए'),'pool नहीं wanted');
 assert.equal(normalizeCatalogLanguage('सातारा जवळ एकूण बजेट ५००० रुपये'),'सातारा जवळ total budget 5000 rupees');
 assert.equal(normalizeCatalogLanguage('Find a farmhouse in Pune for 8 guests'),'Find a farmhouse in Pune for 8 guests');
 assert.equal(canonicalCatalogCity('  नासिक  '),'Nashik');
 assert.equal(canonicalCatalogCity('New Delhi'),'New Delhi');
 assert.equal(normalizeCatalogLanguage('पुणेरी'),'पुणेरी');
});
