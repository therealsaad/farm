export function fernState(phase,busy,error){if(['starting','listening','speaking'].includes(phase))return phase;if(busy)return 'thinking';return error?'error':'idle'}
export const FERN_STATES=Object.freeze(['idle','starting','listening','thinking','speaking','error']);
