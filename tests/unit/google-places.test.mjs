import test from 'node:test';
import assert from 'node:assert/strict';
import {createGooglePlaces,normalizePlace} from '../../backend/providers/google-places.mjs';
const place={id:'place_1',displayName:{text:'Sample villa'},formattedAddress:'Synthetic address',location:{latitude:19,longitude:73},rating:4.5,userRatingCount:20,priceRange:{startPrice:{currencyCode:'INR',units:'500'},endPrice:{currencyCode:'INR',units:'1000'}},photos:[{name:'places/place_1/photos/photo_1',authorAttributions:[{displayName:'Photographer',uri:'https://maps.google.com/author'}],googleMapsUri:'https://maps.google.com/photo'}],websiteUri:'https://example.invalid',googleMapsUri:'https://maps.google.com/place',businessStatus:'OPERATIONAL'};
test('provider normalizes attributed discovery data without creating a rental quote',()=>{
 const p=normalizePlace(place);assert.equal(p.bookable,false);assert.equal(p.priceRange.low,500);assert.equal(p.hourlyRatePaise,undefined);assert.equal(p.photos[0].authors[0].name,'Photographer');assert.equal(p.photos[0].source,'https://maps.google.com/photo');assert.equal(normalizePlace({...place,businessStatus:'CLOSED_PERMANENTLY'}),null);
 assert.equal(normalizePlace({...place,websiteUri:'javascript:alert(1)'}).website,null);
 assert.equal(normalizePlace({...place,photos:[{name:'places/other/photos/p'}]}).photos.length,0);
});
test('fixed endpoint, explicit field mask, strict query and no credential in response',async()=>{
 const api=createGooglePlaces({key:'test-key',fetchImpl:async(url,options)=>{assert.equal(url,'https://places.googleapis.com/v1/places:searchText');assert.equal(options.headers['X-Goog-Api-Key'],'test-key');assert.ok(options.headers['X-Goog-FieldMask'].includes('places.photos'));assert.equal(options.redirect,'error');assert.match(JSON.parse(options.body).textQuery,/Igatpuri/);return Response.json({places:[place]})}});
 const result=await api.search({area:'Igatpuri',category:'villa'});assert.equal(result.length,1);assert.ok(!JSON.stringify(result).includes('test-key'));
 for(const bad of [{area:'unknown',category:'villa'},{area:'Nashik',category:'constructor'},{area:'Nashik',category:'villa',url:'x'}])await assert.rejects(api.search(bad),e=>e.status===400);
});
test('photo lookup validates resource, fixed size, URL host and does not follow redirects',async()=>{
 const api=createGooglePlaces({key:'test-key',fetchImpl:async(url,options)=>{assert.equal(url,'https://places.googleapis.com/v1/places/place_1/photos/photo_1/media?maxWidthPx=1600&skipHttpRedirect=true');assert.equal(options.redirect,'error');return Response.json({photoUri:'https://lh3.googleusercontent.com/photo'})}});
 assert.equal(await api.photo({name:place.photos[0].name,size:1600}),'https://lh3.googleusercontent.com/photo');
 await assert.rejects(api.photo({name:'https://evil.invalid',size:1600}),e=>e.status===400);
 await assert.rejects(api.photo({name:place.photos[0].name,size:9999}),e=>e.status===400);
 const bad=createGooglePlaces({key:'test-key',fetchImpl:async()=>Response.json({photoUri:'https://evil.invalid/photo'})});await assert.rejects(bad.photo({name:place.photos[0].name,size:1600}),e=>e.status===503);
});
