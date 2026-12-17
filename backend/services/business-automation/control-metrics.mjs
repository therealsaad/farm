const day=86400000,offset=19800000;
export function forecastWindow(now=new Date()){
 const end=new Date(Math.floor((+now+offset)/day)*day-offset);
 return {start:new Date(+end-28*day),end,days:28};
}
export function controlMetrics(properties,bookings,range,incomplete=false){
 const grouped=new Map(properties.map(p=>[String(p._id),{name:p.name,city:p.city,completed:0,quotedPaise:0,intervals:[]}]));
 for(const b of bookings){
  const row=grouped.get(String(b.propertyId)),start=+b.startsAt,end=+b.endsAt;
  if(!row||!Number.isFinite(start)||!Number.isFinite(end)||end<=start)continue;
  const a=Math.max(start,+range.start),z=Math.min(end,+range.end);
  if(z>a)row.intervals.push([a,z]);
  if(end>+range.start&&end<=+range.end&&Number.isSafeInteger(b.quotedPaise)&&b.quotedPaise>0){row.completed++;row.quotedPaise+=b.quotedPaise}
 }
 const duration=intervals=>{let total=0,lastEnd=-Infinity;for(const [a,b] of intervals.sort((x,y)=>x[0]-y[0])){total+=Math.max(0,b-Math.max(a,lastEnd));lastEnd=Math.max(lastEnd,b)}return total};
 const rows=[...grouped.values()].map(({intervals,...p})=>({...p,bookedHours:Math.round(duration(intervals)/3600000*100)/100}));
 const completed=rows.reduce((n,p)=>n+p.completed,0),quotedPaise=rows.reduce((n,p)=>n+p.quotedPaise,0),bookedHours=rows.reduce((n,p)=>n+p.bookedHours,0);
 const capacityHours=rows.length*range.days*24,occupancyProxy=capacityHours?Math.min(100,Math.round(bookedHours/capacityHours*1000)/10):null;
 const ready=!incomplete&&completed>=5&&capacityHours>0&&Number.isSafeInteger(quotedPaise);
 return {method:'28_day_run_rate',historicalDays:range.days,horizonDays:7,completed,quotedPaise,bookedHours,occupancyProxy,forecast:ready?{quotedPaise:Math.round(quotedPaise*7/range.days),bookedHourSharePercent:occupancyProxy}:null,reason:ready?null:incomplete?'sample_capped':'insufficient_history',properties:rows};
}
export function crmByCity(preferences,cities){
 return cities.map(city=>{const rows=preferences.filter(p=>p.city===city);return {city,followUp:rows.filter(p=>p.followUp===true).length,marketing:rows.filter(p=>p.marketing===true).length,drafts:rows.filter(p=>p.followUp===true&&p.followUpDraft).length,aiDrafts:rows.filter(p=>p.marketing===true&&p.marketingDraft?.source==='model_selected').length}}).filter(r=>r.followUp||r.marketing);
}
