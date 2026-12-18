export function configureHttpServer(server){server.headersTimeout=15000;server.requestTimeout=120000;server.keepAliveTimeout=5000;server.maxRequestsPerSocket=1000;return server}
export function createShutdown({server,client,runtime,graceMs=15000}){
 let pending=null;
 return function shutdown(){if(pending)return pending;runtime.beginDrain();pending=(async()=>{let timer,forced=false;try{await new Promise(resolve=>{let settled=false;const finish=()=>{if(!settled){settled=true;resolve()}};timer=setTimeout(()=>{forced=true;server.closeAllConnections?.();finish()},graceMs);server.close(finish);server.closeIdleConnections?.()})}finally{clearTimeout(timer);await client.close()}return {forced}})();return pending};
}
