// No customer review bodies or support messages are sent to the model.
// These labeled synthetic examples are separate from real operational data.
const reviews=Object.freeze({
 positive:'The fictional garden was clean and the host was helpful. We enjoyed the stay.',
 mixed:'The garden was lovely, but the fictional room could have been cleaner.',
 negative:'The fictional listing was untidy and the host did not respond.'
});
const support=Object.freeze({
 booking:'I cannot find the date of my fictional reservation.',
 property:'Does the fictional property have parking?',
 payment:'My sandbox payment receipt has the wrong amount.',
 technical:'The demo availability page will not load.'
});
export const reviewChoices=Object.freeze(['positive','mixed','negative','unclear']);
export const supportChoices=Object.freeze(['booking_team','inventory_team','payment_review','technical_team','human_review']);
export function scenario(task,id){
 const source=task==='review'?reviews:task==='support'?support:null;
 if(!source||!Object.hasOwn(source,id))return null;
 return {task,id,text:source[id],choices:task==='review'?reviewChoices:supportChoices,instruction:task==='review'?'Classify the sentiment expressed in the fictional review: positive, mixed, negative, or unclear. Both praise and criticism means mixed.':'Classify the fictional support issue: booking_team for booking, inventory_team for property questions, payment_review for payment, technical_team for an app issue, human_review for ambiguous cases.'};
}
export const campaignChoices=Object.freeze(['explore','compare','wait']);
export function campaignCopy(choice,city,count){
 if(!campaignChoices.includes(choice)||typeof city!=='string'||!Number.isInteger(count)||count<0)throw Error('Invalid campaign decision');
 if(count===0&&choice!=='wait'||count>0&&choice==='wait')throw Error('Decision contradicts available inventory');
 const text=choice==='explore'?'Explore fictional retreat listings near '+city+' in the FunFarm sandbox.':choice==='compare'?'Compare fictional stays near '+city+' in the FunFarm sandbox.':'Check back later for fictional listings near '+city+' in the FunFarm sandbox.';
 return text+' No real offer, discount or availability is implied.';
}
