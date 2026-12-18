import assert from 'node:assert/strict';
const base='http://127.0.0.1:3000';
const home=await fetch(base);assert.equal(home.status,200);const html=await home.text();
assert.match(html,/Launch preview/);assert.match(html,/No reservations are being accepted/);assert.equal(home.headers.get('x-robots-tag'),'noindex, nofollow');
for(const p of ['/auth/register','/auth/login','/booking/demo','/checkout/demo','/dashboard/user','/owner/apply','/ai-assistant','/explore-live','/contact','/farmhouse/demo','/search']){
 const r=await fetch(base+p,{redirect:'manual'});assert.equal(r.status,307);assert.equal(new URL(r.headers.get('location'),base).pathname,'/');
}
console.log('Public preview: landing, noindex and 11 restricted route redirects verified');
