import {createOllamaProvider} from '../backend/providers/ai/ollama.mjs';
import {CHAT_TOOLS,runConciergeChat,validateChat} from '../backend/services/concierge-chat.mjs';
import {createConciergeTools} from '../backend/services/concierge-tools.mjs';
import {connectMongo} from '../backend/db/mongo-foundation.mjs';
import {assertTestOrderMode} from '../backend/services/test-payment-orders.mjs';
assertTestOrderMode();
const {client,db}=await connectMongo();
try{
 const tools=createConciergeTools(db,{availabilityEnabled:true}),provider=createOllamaProvider({model:process.env.FUNFARM_OLLAMA_MODEL||'qwen2.5:1.5b'});
 const prompts=[['en','Find a farmhouse in Nashik with a pool for 12 guests, maximum 2000 rupees per hour.'],['hi','नाशिक में 12 लोगों के लिए पूल वाला फार्महाउस, अधिकतम 2000 रुपये प्रति घंटा।'],['mr','नाशिकमध्ये 12 लोकांसाठी पूल असलेले फार्महाऊस, तासाला जास्तीत जास्त 2000 रुपये.'],['hinglish','Nashik mein 12 logon ke liye pool wala farmhouse, max 2000 rupaye per hour.']];
 let failures=0;
 for(const [language,prompt] of prompts){try{const started=Date.now(),events=[];for await(const event of runConciergeChat({provider,tools,messages:validateChat({messages:[prompt],language}),language,availabilityEnabled:true}))events.push(event);const cards=events.find(e=>e.type==='cards')?.properties??[];const pass=events.at(-1)?.type==='done'&&events.every(e=>e.language===language)&&cards.length===1&&cards[0].slug==='demo-sage-retreat';console.log(language+': '+(pass?'PASS':'FAIL')+' ('+(Date.now()-started)+' ms)');if(!pass)failures++}catch{console.log(language+': FAIL (local model unavailable or invalid response)');failures++}}
 if(failures)process.exitCode=1;
}finally{await client.close()}
