import {LANGUAGES} from './concierge-language.mjs';
const rows={
 title:['Voice concierge','वॉइस कंसीयर्ज','व्हॉइस कन्सिअर्ज','Voice concierge'],
 idle:['Ready to talk','बात करने के लिए तैयार','बोलण्यासाठी तयार','Baat karne ke liye ready'],
 starting:['Opening microphone…','माइक खोल रहे हैं…','माइक सुरू होत आहे…','Mic khol rahe hain…'],
 listening:['Listening…','सुन रहे हैं…','ऐकत आहोत…','Sun rahe hain…'],
 thinking:['Checking your request…','अनुरोध जाँच रहे हैं…','विनंती तपासत आहोत…','Request check kar rahe hain…'],
 speaking:['Speaking…','बोल रहे हैं…','बोलत आहोत…','Bol rahe hain…'],
 mic:['Start microphone','माइक शुरू करें','माइक सुरू करा','Mic start karein'],
 finish:['Finish recording','रिकॉर्डिंग पूरी करें','रेकॉर्डिंग पूर्ण करा','Recording finish karein'],
 interrupt:['Stop and speak','रोकें और बोलें','थांबवा आणि बोला','Rokein aur bolein'],
 stop:['Stop voice','आवाज़ रोकें','आवाज थांबवा','Voice rokein'],
 capture:['Speech input language','बोलने की भाषा','बोलण्याची भाषा','Bolne ki language'],
 follow:['Follow chat language','चैट की भाषा','चॅटची भाषा','Chat ki language'],
 auto:['Send final transcript automatically','अंतिम टेक्स्ट अपने आप भेजें','अंतिम मजकूर आपोआप पाठवा','Final transcript automatically bhejein'],
 aloud:['Read responses aloud','जवाब बोलकर सुनाएं','उत्तर मोठ्याने वाचा','Reply bolkar sunayein'],
 online:['Allow browser online speech services (audio or text may be sent to the browser provider)','ब्राउज़र की ऑनलाइन स्पीच सेवा की अनुमति दें (ऑडियो या टेक्स्ट सेवा प्रदाता को भेजा जा सकता है)','ब्राउझरच्या ऑनलाइन स्पीच सेवांना परवानगी द्या (ऑडिओ किंवा मजकूर सेवा प्रदात्याकडे जाऊ शकतो)','Browser online speech services allow karein (audio ya text browser provider ko ja sakta hai)'],
 privacy:['Local speech preferred. Microphone starts only on your action. Use fictional details; no audio is stored by FunFarm.','स्थानीय स्पीच प्राथमिकता है। माइक केवल आपके अनुरोध पर शुरू होता है। काल्पनिक जानकारी दें; FunFarm ऑडियो संग्रह नहीं करता।','स्थानिक स्पीचला प्राधान्य. माइक फक्त तुमच्या कृतीवर सुरू होतो. काल्पनिक माहिती वापरा; FunFarm ऑडिओ साठवत नाही.','Local speech preferred. Mic sirf aapke action par start hota hai. Fictional details use karein; FunFarm audio store nahi karta.'],
 unsupported:['Speech recognition is unavailable in this browser. Type instead.','इस ब्राउज़र में स्पीच पहचान उपलब्ध नहीं है। टाइप करें।','या ब्राउझरमध्ये स्पीच ओळख उपलब्ध नाही. टाइप करा.','Is browser mein speech recognition available nahi hai. Type karein.'],
 localUnavailable:['Local speech recognition is unavailable for this language. Use text or explicitly allow browser online speech services.','इस भाषा के लिए स्थानीय स्पीच पहचान उपलब्ध नहीं है। टेक्स्ट या ऑनलाइन सेवा की अनुमति इस्तेमाल करें।','या भाषेसाठी स्थानिक स्पीच ओळख उपलब्ध नाही. मजकूर वापरा किंवा ऑनलाइन सेवेला परवानगी द्या.','Is language ke liye local speech unavailable hai. Text use karein ya online service explicitly allow karein.'],
 permission:['Microphone access was denied. Type instead or check browser permissions.','माइक की अनुमति नहीं मिली। टाइप करें या ब्राउज़र अनुमति जाँचें।','माइकला परवानगी मिळाली नाही. टाइप करा किंवा ब्राउझर परवानगी तपासा.','Mic permission nahi mili. Type karein ya browser permission check karein.'],
 noSpeech:['No final speech was recognized. Try again or type.','स्पीच पहचान नहीं हुई। दोबारा कोशिश करें या टाइप करें।','बोलणे ओळखले गेले नाही. पुन्हा प्रयत्न करा किंवा टाइप करा.','Speech recognize nahi hui. Dobara try karein ya type karein.'],
 speechError:['Speech service could not complete. Text chat is still available.','स्पीच सेवा पूरी नहीं हुई। टेक्स्ट चैट उपलब्ध है।','स्पीच सेवा पूर्ण झाली नाही. टेक्स्ट चॅट उपलब्ध आहे.','Speech service complete nahi hui. Text chat available hai.'],
 voiceUnavailable:['No matching permitted voice is installed. Read the response on screen.','मेल खाती अनुमत आवाज़ उपलब्ध नहीं है। जवाब स्क्रीन पर पढ़ें।','जुळणारा अनुमत आवाज उपलब्ध नाही. उत्तर स्क्रीनवर वाचा.','Matching permitted voice nahi mili. Reply screen par padhein.'],
 timeout:['Voice operation timed out. Try again or type.','वॉइस का समय समाप्त हुआ। फिर कोशिश करें या टाइप करें।','व्हॉइसची वेळ संपली. पुन्हा प्रयत्न करा किंवा टाइप करा.','Voice timeout ho gaya. Dobara try karein ya type karein.'],
 replay:['Read response','जवाब सुनें','उत्तर ऐका','Reply sunein'],
 card:['{name}, {city}, up to {guests} guests, {price} rupees per hour.','{name}, {city}, अधिकतम {guests} मेहमान, प्रति घंटे {price} रुपये।','{name}, {city}, कमाल {guests} पाहुणे, ताशी {price} रुपये.','{name}, {city}, maximum {guests} guests, {price} rupees per hour.'],
 test:['Fictional test listing.','काल्पनिक टेस्ट लिस्टिंग।','काल्पनिक चाचणी लिस्टिंग.','Fictional test listing.']
};
export function voiceText(lang,key,values={}){const row=rows[key];if(!row)throw Error('Unknown voice label');return row[Math.max(0,LANGUAGES.indexOf(lang))].replace(/\{(\w+)\}/g,(_,k)=>String(values[k]??''))}
export function spokenReply({text,properties=[],language}){
 const parts=[text];
 for(const p of properties.slice(0,2)){if(!Number.isSafeInteger(p.hourlyRatePaise)||p.hourlyRatePaise<1)continue;
  if(p.mode==='test')parts.push(voiceText(language,'test'));
  parts.push(voiceText(language,'card',{name:String(p.name).slice(0,100),city:String(p.city).slice(0,80),guests:p.maxGuests,price:(p.hourlyRatePaise/100).toFixed(2)}));
 }
 return parts.filter(Boolean).join(' ').slice(0,1800);
}
