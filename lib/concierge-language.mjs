export const LANGUAGES=Object.freeze(['en','hi','mr','hinglish']);
export const LANGUAGE_OPTIONS=Object.freeze([{id:'auto',label:'Auto / स्वतः'},{id:'en',label:'English'},{id:'hi',label:'हिन्दी'},{id:'mr',label:'मराठी'},{id:'hinglish',label:'Hinglish'}]);
export const languageTag=lang=>({en:'en-IN',hi:'hi-IN',mr:'mr-IN',hinglish:'hi-Latn-IN'}[lang]??'en-IN');
const devanagari=/\p{Script=Devanagari}/u;
const marathi=/मला|आम्हाला|पाहिजे|हवे|हवी|आहे|आहेत|मध्ये|साठी|शोधा|दाखवा|किती|उद्या|जवळ|मिळेल|रुपये|नाशिकमध्ये|तासांसाठी/u;
const hindi=/मुझे|हमें|चाहिए|चाहिये|लिए|दिखाओ|बताओ|कितने|कितना|रुपए|रुपये|खोजो|ढूंढ|ढूँढ|मिलेगा|कहाँ|वाला|वाली|घंटे|के पास|के अंदर/u;
const romanMr=/\b(mala|aamhala|amhala|pahije|madhe|madhye|sathi|aahe|ahet|havi|hava|dakhva|shodha|udya|javal|miltil)\b/i;
const romanHi=/\b(mujhe|mujhko|chahiye|chahie|chahiy[ea]|dikhao|dikhana|batao|batana|dhundo|dhoondo|wala|wali|wale|kitna|kitne|kaise|kahan|kahaan|kya|hai|hain|nahi|nahin|mein|ke liye|karna|karo|ghante|logon|accha|achha|kal|aaj|mere|hamare|chahte|mil[ea]ga)\b/i;
const english=/\b(find|show|search|need|want|looking|please|available|availability|with|without|under|near|for|check|how|where|which|what|instead|change|book|another|any|only|prefer|make|in)\b/i;
export function detectLanguage(messages,preference='auto'){
 if(LANGUAGES.includes(preference))return preference;
 let fallback='en';
 for(const value of messages){
  const text=(typeof value==='string'?value:value?.content??'').normalize('NFKC');
  if(devanagari.test(text)){
   const mr=marathi.test(text),hi=hindi.test(text);
   if(mr&&!hi)fallback='mr';else if(hi&&!mr)fallback='hi';
   else if(mr&&hi)fallback=/मला|पाहिजे|आहे|मध्ये|दाखवा/u.test(text)?'mr':'hi';
   else if(fallback!=='mr'&&fallback!=='hi')fallback='hi';
  }else if(romanMr.test(text))fallback='mr';
  else if(romanHi.test(text))fallback='hinglish';
  else if(english.test(text))fallback='en';
 }
 return fallback;
}
// All customer-facing strings are deterministic, not model-generated. Keep facts as structured values.
const rows={
 understand:['Understanding your preferences…','आपकी पसंद समझ रहे हैं…','तुमच्या पसंती समजून घेत आहोत…','Aapki preferences samajh rahe hain…'],
 checking:['Checking current inventory…','उपलब्ध प्रॉपर्टी की जानकारी जाँच रहे हैं…','सध्याच्या प्रॉपर्टीची माहिती तपासत आहोत…','Current inventory check kar rahe hain…'],
 clarify:['I can help find properties by city, budget, guest count and amenities. For an availability check, include a date, duration and number of guests.','शहर, बजट, मेहमानों की संख्या और सुविधाएँ बताएं। उपलब्धता जाँचने के लिए तारीख, अवधि और मेहमानों की संख्या भी बताएं।','शहर, बजेट, पाहुण्यांची संख्या आणि सुविधा सांगा. उपलब्धता तपासण्यासाठी तारीख, कालावधी आणि पाहुण्यांची संख्या सांगा.','City, budget, guests aur amenities bataiye. Availability check ke liye date, duration aur guests ki sankhya bhi bataiye.'],
 missing:['That listing is no longer available. Try searching by city.','यह लिस्टिंग अब उपलब्ध नहीं है। शहर के आधार पर खोजें।','ही लिस्टिंग आता उपलब्ध नाही. शहरानुसार शोधून पाहा.','Yeh listing ab available nahi hai. City se search kijiye.'],
 disabled:['Availability is unavailable in this environment. Use the structured search.','इस वातावरण में उपलब्धता की जाँच बंद है। नीचे दिए गए खोज विकल्प इस्तेमाल करें।','या वातावरणात उपलब्धता तपासणी बंद आहे. खालील शोध पर्याय वापरा.','Is environment mein availability check band hai. Structured search use kijiye.'],
 unclear:['I need clearer search details. Please specify city, budget, guests and any requested date or duration.','कृपया शहर, बजट, मेहमानों की संख्या और ज़रूरत के अनुसार तारीख व अवधि बताएं।','कृपया शहर, बजेट, पाहुण्यांची संख्या आणि आवश्यक तारीख व कालावधी सांगा.','City, budget, guests aur zarurat ke hisaab se date aur duration bataiye.'],
 matches:['I found {n} matching listing(s) on this page. ','इस पेज पर {n} मिलती-जुलती लिस्टिंग मिलीं। ','या पानावर {n} जुळणाऱ्या लिस्टिंग सापडल्या. ','Is page par {n} matching listings mili hain. '],
 noMatches:['No matching listings on this page. ','इस पेज पर कोई मिलती-जुलती लिस्टिंग नहीं मिली। ','या पानावर जुळणारी लिस्टिंग नाही. ','Is page par koi matching listing nahi mili. '],
 checked:['Availability was checked against current reservations. Recheck before booking. ','मौजूदा आरक्षणों के आधार पर उपलब्धता जाँची गई है। बुकिंग से पहले दोबारा जाँचें। ','सध्याच्या आरक्षणांनुसार उपलब्धता तपासली आहे. बुकिंगपूर्वी पुन्हा तपासा. ','Current reservations ke hisaab se availability check ki hai. Booking se pehle dobara check kijiye. '],
 unchecked:['Availability has not been checked. ','उपलब्धता की जाँच नहीं हुई है। ','उपलब्धता तपासलेली नाही. ','Availability abhi check nahi hui hai. '],
 more:['More catalog pages may contain matches; use structured search to continue.','अन्य पेज पर और विकल्प मिल सकते हैं; आगे खोजने के लिए खोज फ़ॉर्म इस्तेमाल करें।','इतर पानांवर आणखी पर्याय असू शकतात; पुढील शोधासाठी शोध फॉर्म वापरा.','Aur pages par matches ho sakte hain; aage search karne ke liye structured search use kijiye.'],
 listing:['Here is the published listing. Availability has not been checked.','यह प्रकाशित लिस्टिंग है। उपलब्धता की जाँच नहीं हुई है।','ही प्रकाशित लिस्टिंग आहे. उपलब्धता तपासलेली नाही.','Yeh published listing hai. Availability abhi check nahi hui hai.'],
 slots:['Matching arrival times are shown below. This is a snapshot, not a booking guarantee.','मिलते-जुलते आगमन समय नीचे हैं। यह मौजूदा जानकारी है, बुकिंग की गारंटी नहीं।','जुळणाऱ्या आगमन वेळा खाली आहेत. ही सध्याची माहिती आहे, बुकिंगची हमी नाही.','Matching arrival times neeche hain. Yeh current snapshot hai, booking guarantee nahi.'],
 noSlots:['No matching arrival times for this request.','इस अनुरोध के लिए कोई मिलते-जुलते आगमन समय नहीं हैं।','या विनंतीसाठी जुळणारी आगमन वेळ नाही.','Is request ke liye koi matching arrival time nahi hai.'],
 error:['Concierge could not complete this search. Try again or use structured search.','खोज पूरी नहीं हो सकी। दोबारा कोशिश करें या खोज फ़ॉर्म इस्तेमाल करें।','शोध पूर्ण झाला नाही. पुन्हा प्रयत्न करा किंवा शोध फॉर्म वापरा.','Search complete nahi hui. Dobara try kijiye ya structured search use kijiye.'],
 title:['Chat with the concierge','कंसीयर्ज से बात करें','कन्सिअर्जशी संवाद साधा','Concierge se chat kijiye'],
 subtitle:['Local model · read-only inventory','स्थानीय मॉडल · केवल जानकारी','स्थानिक मॉडेल · फक्त माहिती','Local model · sirf inventory ki jaankari'],
 reset:['New conversation','नई बातचीत','नवीन संवाद','Nayi chat'],
 language:['Language','भाषा','भाषा','Language'],
 instructions:['Describe a city, guest count, amenities and budget. For availability, include a date and duration. Use fictional details; do not enter personal or payment information.','शहर, मेहमानों की संख्या, सुविधाएँ और बजट बताएं। उपलब्धता के लिए तारीख व अवधि बताएं। केवल काल्पनिक जानकारी दें, निजी या भुगतान संबंधी जानकारी नहीं।','शहर, पाहुण्यांची संख्या, सुविधा आणि बजेट सांगा. उपलब्धतेसाठी तारीख व कालावधी सांगा. फक्त काल्पनिक माहिती वापरा; वैयक्तिक किंवा पेमेंट माहिती देऊ नका.','City, guests, amenities aur budget bataiye. Availability ke liye date aur duration dijiye. Fictional details use kijiye; personal ya payment details mat dijiye.'],
 example1:['Find villas in Nashik with a pool for 8 guests','नाशिक में 8 मेहमानों के लिए पूल वाला विला दिखाएं','नाशिकमध्ये 8 पाहुण्यांसाठी पूल असलेला व्हिला दाखवा','Nashik mein 8 guests ke liye pool wala villa dikhao'],
 example2:['Find a farmhouse under ₹2,000 per hour','₹2,000 प्रति घंटे से कम का फार्महाउस दिखाएं','ताशी ₹2,000 पेक्षा कमी दराचा फार्महाऊस दाखवा','₹2,000 per hour se kam ka farmhouse dikhao'],
 guests:['guests','मेहमान','पाहुणे','guests'],
 hour:['/ hour','/ घंटा','/ तास','/ hour'],
 test:['Synthetic sandbox listing','काल्पनिक टेस्ट लिस्टिंग','काल्पनिक चाचणी लिस्टिंग','Fictional test listing'],
 starts:['Available starts (IST)','उपलब्ध आगमन समय (IST)','उपलब्ध आगमन वेळा (IST)','Available arrival times (IST)'],
 view:['View property','प्रॉपर्टी देखें','प्रॉपर्टी पहा','Property dekhiye'],
 check:['Check availability','उपलब्धता जाँचें','उपलब्धता तपासा','Availability check karein'],
 prompt:['Check availability for property slug {slug} on ','प्रॉपर्टी slug {slug} की उपलब्धता इस तारीख को जाँचें: ','प्रॉपर्टी slug {slug} ची उपलब्धता या तारखेला तपासा: ','Property slug {slug} ki availability is date par check karo: '],
 none:['None','कोई नहीं','काही नाही','Koi nahi'],
 duration:['h','घंटे','तास','h'],
 connecting:['Connecting…','कनेक्ट हो रहा है…','जोडणी होत आहे…','Connect ho raha hai…'],
 stopped:['Search stopped.','खोज रोक दी गई।','शोध थांबवला.','Search rok di gayi.'],
 message:['Your message','आपका संदेश','तुमचा संदेश','Aapka message'],
 placeholder:['Describe your ideal getaway…','अपनी पसंद की जगह बताएं…','तुमच्या आवडीचे ठिकाण सांगा…','Apni pasand ki jagah bataiye…'],
 send:['Send','भेजें','पाठवा','Bhejein'],
 stop:['Stop','रोकें','थांबवा','Rokein'],
 conversation:['Conversation','बातचीत','संवाद','Chat'],
 autoHint:['Automatic detection is approximate; select a language if needed.','भाषा की स्वतः पहचान अनुमान पर आधारित है; ज़रूरत पर भाषा चुनें।','भाषेची स्वयंचलित ओळख अंदाजावर आधारित आहे; गरज असल्यास भाषा निवडा.','Auto detection approximate hai; zarurat par language select kijiye.']
};
export function tr(lang,key,values={}){
 const row=rows[key];if(!row)throw Error('Unknown concierge translation key');
 const index=Math.max(0,LANGUAGES.indexOf(lang));
 return row[index].replace(/\{(\w+)\}/g,(_,k)=>String(values[k]??''));
}
