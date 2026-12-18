import assert from 'node:assert/strict';
const base='http://127.0.0.1:3000';
const home=await fetch(base);assert.equal(home.status,200);const html=await home.text();
assert.match(html,/Your Perfect Farmhouse Getaway Awaits/);assert.match(html,/Featured Farmhouses/);assert.match(html,/Browse by Category/);assert.match(html,/Explore Destinations/);assert.doesNotMatch(html,/Launch 3D model/);assert.doesNotMatch(html,/Out of office\./);assert.match(html,/Read-only marketplace preview/);assert.doesNotMatch(html,/A new way to discover countryside retreats is in development/);assert.match(html,/No reservations are being accepted/);assert.equal(home.headers.get('x-robots-tag'),'noindex, nofollow');
for(const p of ['/auth/register','/auth/login','/booking/demo','/checkout/demo','/dashboard/user','/owner/apply','/ai-assistant','/explore-live','/contact','/farmhouse/demo']){
 const r=await fetch(base+p,{redirect:'manual'});assert.equal(r.status,307);assert.equal(new URL(r.headers.get('location'),base).pathname,'/');
}
for(const url of ['/auth/','/booking/','/checkout/','/dashboard/','/owner/','/ai-assistant','/explore-live','/contact','/farmhouse/'])assert.ok(!html.includes('href="'+url),'Restricted destination linked: '+url);
const search=await fetch(base+'/search?city=Nashik');assert.equal(search.status,200);assert.match(await search.text(),/No reservations are being accepted/);assert.equal(search.headers.get('x-robots-tag'),'noindex, nofollow');
for(const path of ['/images/hero-farmhouse.jpg','/images/farmhouse-1.jpg','/images/farmhouse-6.jpg'])assert.equal((await fetch(base+path)).status,200);
console.log('Public preview: original photographic homepage, artwork, read-only catalog, noindex and 10 restricted route redirects verified');
