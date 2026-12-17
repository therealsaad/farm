// Explicit, non-personal signals; no inferred demographics or purchase propensity.
export const fixtureInventory = Object.freeze({showcaseFixture:true,publicationMode:'test',status:'published',archivedAt:{$exists:false}});
export function leadSignal(count){
 if(!Number.isSafeInteger(count)||count<0||count>101)throw Error('Invalid inventory count');
 return {matchCount:Math.min(count,100),capped:count>100,nextAction:count?'review_inventory':'wait_for_inventory'};
}
export function priceSuggestion(rate,confirmedCount){
 if(!Number.isSafeInteger(rate)||rate<1||rate>100000000||!Number.isSafeInteger(confirmedCount)||confirmedCount<0)throw Error('Invalid pricing signals');
 // A conservative sandbox hypothesis, not a live valuation or an automatic price change.
 const changePercent=confirmedCount>=5?5:0;
 return {currentPaise:rate,suggestedPaise:Math.min(100000000,Math.round(rate*(100+changePercent)/100)),changePercent,confirmedCount,source:'rule_based',requiresReview:true};
}
export function ratingSummary(ratings){
 const result={positive:0,neutral:0,negative:0,sample:0,source:'rating_only'};
 for(const r of ratings){if(!Number.isInteger(r)||r<1||r>5)continue;result.sample++;result[r>=4?'positive':r===3?'neutral':'negative']++}
 return result;
}
export function supportQueue(category){
 const routes={booking_question:'booking_team',test_payment_question:'payment_review',property_question:'inventory_team',technical_issue:'technical_team'};
 return Object.hasOwn(routes,category)?routes[category]:'human_review';
}
