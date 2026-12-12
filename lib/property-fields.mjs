export const AMENITIES=Object.freeze(['pool','garden','parking','wifi','air_conditioning','kitchen','barbecue','indoor_games','outdoor_games','accessible_entry','power_backup','pet_friendly']);
export const PROPERTY_TYPES=Object.freeze(['farmhouse','villa','cottage']);
export const amenityLabel=value=>value.replaceAll('_',' ').replace(/^./,c=>c.toUpperCase());
export function rupeesToPaise(value){
 if(typeof value!=='string'||!/^\d{1,7}(?:\.\d{1,2})?$/.test(value))return null;
 const [whole,fraction='']=value.split('.');
 const n=Number(whole)*100+Number(fraction.padEnd(2,'0'));
 return n>=1&&n<=100000000?n:null;
}
