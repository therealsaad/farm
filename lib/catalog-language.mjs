// Bounded catalog glossary; unknown text and negations are retained.
const cities={Nashik:['नाशिक','नासिक','Nasik'],Igatpuri:['इगतपुरी','इगतपुर'],Trimbakeshwar:['त्र्यंबकेश्वर','त्र्यंबक','Trimbak'],Pune:['पुणे','पूना'],Mumbai:['मुंबई','मुम्बई','Bombay'],Lonavala:['लोणावळा','लोनावला'],Shirdi:['शिर्डी']};
const glossary=new Map();
for(const [city,aliases] of Object.entries(cities))for(const alias of aliases){
 glossary.set(alias,city);
 if(/\p{Script=Devanagari}/u.test(alias)){glossary.set(alias+'मध्ये','in '+city);glossary.set(alias+'मधील','in '+city);glossary.set(alias+'जवळ','near '+city)}
}
for(const [terms,english] of [
 [['फार्महाऊस','फार्महाउस','फार्म हाऊस','फार्म हाउस'],'farmhouse'],
 [['व्हिला','विला','विल्ला'],'villa'],[['कॉटेज'],'cottage'],
 [['स्विमिंग पूल','तरण तलाव','स्विमिंगपूल','पूल'],'pool'],
 [['बगीचा','बाग','गार्डन'],'garden'],[['पार्किंग','वाहनतळ'],'parking'],
 [['वाईफाई','वायफाय','वाय-फाय'],'wifi'],[['स्वयंपाकघर','रसोई','किचन'],'kitchen'],
 [['एसी','वातानुकूलन'],'air conditioning'],
 [['जास्तीत जास्त','अधिकतम','ज्यादा से ज्यादा','ज़्यादा से ज़्यादा','कमाल'],'maximum'],
 [['पेक्षा कमी','से कम'],'less than'],
 [['प्रति घंटा','प्रति घंटे','हर घंटे','प्रति तास','तासाला','ताशी'],'per hour'],
 [['एकूण बजेट','कुल बजट'],'total budget'],
 [['रुपये','रुपए','रूपये','रूपए'],'rupees'],
 [['लोकांसाठी','पाहुण्यांसाठी'],'guests'],
 [['पाहुणे','पाहुण्यांना','मेहमान','मेहमानों','लोगों','लोक'],'guests'],
 [['के लिए'],'for'],[['असलेले','असलेला','असलेली','वाला','वाली','वाले'],'with'],
 [['में','मधील'],'in'],[['चाहिए','चाहिये','पाहिजे','हवे','हवी'],'wanted'],
 [['ढूंढो','ढूँढो','शोधा','दाखवा','दिखाओ','दिखाएं'],'find']
])for(const term of terms)glossary.set(term,english);
// All glossary keys are fixed literal words; reject any regex metacharacters.
const keys=[...glossary.keys()].sort((a,b)=>b.length-a.length);
if(keys.some(k=>!/^([\p{L}\p{M} -]+)$/u.test(k)))throw Error('Invalid glossary key');
const pattern=new RegExp('(?<![\\p{L}\\p{M}\\p{N}])(?:'+keys.join('|')+')(?![\\p{L}\\p{M}\\p{N}])','gu');
const cityMap=new Map(Object.entries(cities).flatMap(([name,aliases])=>[name,...aliases].map(a=>[a.normalize('NFKC').toLowerCase(),name])));
export function canonicalCatalogCity(value){
 if(typeof value!=='string')return value;
 const cleaned=value.normalize('NFKC').trim();return cityMap.get(cleaned.toLowerCase())??cleaned;
}
export function normalizeCatalogLanguage(value){
 if(typeof value!=='string')throw Error('Invalid catalog text');
 return value.normalize('NFKC').replace(/[०-९]/g,d=>String(d.charCodeAt(0)-0x966)).replace(pattern,m=>glossary.get(m)).replace(/।/g,'.');
}
