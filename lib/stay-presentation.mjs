export const DURATIONS=Object.freeze([4,6,8,12,24]);
export function indiaDate(offset=0,now=Date.now()){return new Date(now+19800000+offset*86400000).toISOString().slice(0,10)}
export function validDay(value){if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;const d=new Date(value+'T00:00:00Z');return Number.isFinite(+d)&&d.toISOString().slice(0,10)===value}
export function slotQuery({date,hours,guests},maxGuests=1000,now=Date.now()){if(!validDay(date)||date<indiaDate(0,now)||date>indiaDate(365,now)||!DURATIONS.includes(Number(hours))||!/^\d{1,4}$/.test(String(guests))||Number(guests)<1||Number(guests)>maxGuests)return null;return {date,hours:String(Number(hours)),guests:String(Number(guests))}}
export const matchesSlot=(data,q)=>!!data&&!!q&&data.date===q.date&&String(data.hours)===q.hours&&String(data.guests)===q.guests;
export function safePhotos(photos){return Array.isArray(photos)?photos.filter(p=>p&&typeof p.id==='string'&&/^[a-f0-9]{24}$/i.test(p.id)).slice(0,12):[]}
export function photoPath(id,variant='image'){if(!/^[a-f0-9]{24}$/i.test(id)||!['image','thumbnail'].includes(variant))throw Error('Invalid approved photo');return '/api/funfarm/public-property-photos/'+id+'/'+variant}
export const wrapIndex=(index,delta,length)=>length>0?((index+delta)%length+length)%length:0;
export const money=paise=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR'}).format(paise/100);
