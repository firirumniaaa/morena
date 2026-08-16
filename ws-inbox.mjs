import WebSocket from "ws";
import { ProxyAgent } from "undici";
import { HttpsProxyAgent } from "https-proxy-agent";

const proxyUrl = "http://34F0U1duq790_custom_zone_ID_st__city_sid_65229887_time_0:2633659@change5.owlproxy.com:7778";

// test with known email that should have no messages now
const email = "jokowidodo45969@fboxmail.com";

const wsUrl = `wss://generator.email/notificon/ws?email=${encodeURIComponent(email)}`;
console.log(`Connecting to ${wsUrl} via proxy ${proxyUrl.slice(0,40)}...`);

// ws library with proxy agent
const agent = new HttpsProxyAgent(proxyUrl);

const ws = new WebSocket(wsUrl, {agent});

ws.on('open', ()=> console.log("WS open"));
ws.on('message', (data)=>{
  console.log("WS message", data.toString().slice(0,2000));
});
ws.on('error', (e)=> console.log("WS error", e.message));
ws.on('close', (c,r)=> console.log(`WS close ${c} ${r}`));

setTimeout(()=>{ console.log("closing after 30s"); ws.close(); }, 30000);
