// Offline, deterministic test fixture. No network, real credentials or charges.
export function simulatedEvent(payment,type,id,overrides={}){
 return {id,type,provider:payment.provider,orderId:payment.providerOrderId,paymentId:'sim_payment_1',
 amountPaise:payment.amountPaise,currency:payment.currency,...overrides};
}
