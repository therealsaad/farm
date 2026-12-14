const fail=(status,message)=>Object.assign(Error(message),{status});
const areas=Object.freeze({Nashik:'Nashik, Maharashtra, India',Igatpuri:'Igatpuri, Maharashtra, India',Trimbakeshwar:'Trimbakeshwar, Maharashtra, India'});
const categories=Object.freeze({farmhouse:'farmhouse rentals',villa:'holiday villas',resort:'farmstay resorts'});
const safeUrl=value=>{try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password?u.href:null}catch{return null}};
const googleUrl=value=>{const u=safeUrl(value);if(!u)return null;const h=new URL(u).hostname;return ['google.com','www.google.com','maps.google.com','maps.app.goo.gl'].includes(h)?u:null};
const photoName=/^places\/[A-Za-z0-9_-]{1,256}\/photos\/[A-Za-z0-9_-]{1,2048}$/;
const placeFields='places.id,places.displayName,places.formattedAddress,places.location,places.googleMapsUri,places.websiteUri,places.rating,places.userRatingCount,places.priceLevel,places.priceRange,places.photos,places.attributions,places.businessStatus';
const name=v=>typeof v==='string'?v.slice(0,300):'';
const coords=p=>Number.isFinite(p?.latitude)&&Math.abs(p.latitude)<=90&&Number.isFinite(p.longitude)&&Math.abs(p.longitude)<=180?{lat:p.latitude,lng:p.longitude}:null;
function money(v){if(v?.currencyCode!=='INR')return null;const units=Number(v.units??0),nanos=Number(v.nanos??0);return Number.isSafeInteger(units)&&units>=0&&units<=100000000&&Number.isInteger(nanos)&&nanos>=0&&nanos<1e9?units+nanos/1e9:null}
function attrs(rows){return Array.isArray(rows)?rows.slice(0,20).map(a=>({name:name(a.displayName??a.provider),url:safeUrl(a.uri??a.providerUri)})).filter(a=>a.name):[]}
export function normalizePlace(p){
 if(typeof p.id!=='string'||!/^[A-Za-z0-9_-]{1,256}$/.test(p.id)||!p.displayName?.text||p.businessStatus==='CLOSED_PERMANENTLY')return null;
 const photos=(Array.isArray(p.photos)?p.photos:[]).slice(0,8).filter(x=>typeof x.name==='string'&&photoName.test(x.name)&&x.name.startsWith('places/'+p.id+'/photos/')).map(x=>({name:x.name,authors:attrs(x.authorAttributions),source:googleUrl(x.googleMapsUri)}));
 const low=money(p.priceRange?.startPrice),high=money(p.priceRange?.endPrice);
 return {id:p.id,name:name(p.displayName.text),address:name(p.formattedAddress),location:coords(p.location),mapsUrl:googleUrl(p.googleMapsUri)||'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(p.displayName.text)+'&query_place_id='+encodeURIComponent(p.id),website:safeUrl(p.websiteUri),rating:Number.isFinite(p.rating)&&p.rating>=0&&p.rating<=5?p.rating:null,ratingCount:Number.isSafeInteger(p.userRatingCount)&&p.userRatingCount>=0?p.userRatingCount:null,priceLevel:['PRICE_LEVEL_FREE','PRICE_LEVEL_INEXPENSIVE','PRICE_LEVEL_MODERATE','PRICE_LEVEL_EXPENSIVE','PRICE_LEVEL_VERY_EXPENSIVE'].includes(p.priceLevel)?p.priceLevel:null,priceRange:low!==null||high!==null?{currency:'INR',low,high}:null,photos,attributions:attrs(p.attributions),source:'Google Maps',bookable:false};
}
export function createGooglePlaces({key,fetchImpl=fetch}={}){
 if(typeof key!=='string'||!key.trim())throw Error('Google Places key required');
 async function json(url,options={}){
  const r=await fetchImpl(url,{...options,redirect:'error',signal:AbortSignal.timeout(10000),headers:{'X-Goog-Api-Key':key,...options.headers}});
  if(!r.ok)throw fail(r.status===429?429:503,'Google Maps discovery temporarily unavailable');
  return r.json();
 }
 return Object.freeze({
  async search(input){
   if(!input||Array.isArray(input)||Object.keys(input).some(k=>!['area','category'].includes(k))||!Object.hasOwn(areas,input.area)||!Object.hasOwn(categories,input.category))throw fail(400,'Choose a supported area and property type');
   const data=await json('https://places.googleapis.com/v1/places:searchText',{method:'POST',headers:{'Content-Type':'application/json','X-Goog-FieldMask':placeFields},body:JSON.stringify({textQuery:categories[input.category]+' in '+areas[input.area],languageCode:'en',regionCode:'IN',pageSize:12})});
   return (data.places??[]).map(normalizePlace).filter(Boolean).slice(0,12);
  },
  async photo(input){
   if(!input||Array.isArray(input)||Object.keys(input).some(k=>!['name','size'].includes(k))||typeof input.name!=='string'||!photoName.test(input.name)||![600,1600].includes(input.size))throw fail(400,'Invalid photo request');
   const data=await json('https://places.googleapis.com/v1/'+input.name+'/media?maxWidthPx='+input.size+'&skipHttpRedirect=true');
   const uri=safeUrl(data.photoUri);if(!uri||!/(^|\.)googleusercontent\.com$/.test(new URL(uri).hostname))throw fail(503,'Photo unavailable');
   return uri;
  }
 });
}
