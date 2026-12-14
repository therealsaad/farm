export const STORY_SCENES=Object.freeze([
 Object.freeze({id:'escape',label:'Leave the ordinary',title:'The city fades.',description:'Find a little space between your plans and the everyday.',href:'/search',action:'Browse managed stays'}),
 Object.freeze({id:'explore',label:'Follow the landscape',title:'Go where the hills lead.',description:'Discover real places and explore their photos and available map views.',href:'/explore-live?area=Igatpuri',action:'Explore live places'}),
 Object.freeze({id:'conversation',label:'Make it yours',title:'Just say where.',description:'Tell the concierge your destination, budget and guest count in your preferred language.',href:'/ai-assistant',action:'Open the concierge'})
]);
export const STORY_MOTION=Object.freeze({sky:12,mountains:32,foreground:58,scrub:.6});
export const STORY_QUERY='(min-width: 1024px) and (prefers-reduced-motion: no-preference)';
export function storyProgress(value){return Number.isFinite(value)?Math.max(0,Math.min(1,value)):0}
export function storyIndex(value){return Math.min(STORY_SCENES.length-1,Math.floor(storyProgress(value)*STORY_SCENES.length))}
