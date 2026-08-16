import { ProxyAgent, fetch as undiciFetch } from "undici";
const proxyUrl = "http://34F0U1duq790_custom_zone_SG_st__city_sid_65229887_time_0:2633659@change5.owlproxy.com:7778";
const agent = new ProxyAgent(proxyUrl);

let r = await undiciFetch("https://www.gmailnator.com/", {
  dispatcher:agent,
  headers:{"User-Agent":"Mozilla/5.0"}
});
let txt = await r.text();
console.log(`gmailnator.com ${r.status} len ${txt.length}`);
console.log(txt.slice(0,2000));

// try to find generate endpoint
let m = txt.match(/\/[^"']*generate[^"']*/gi);
console.log("gen matches", m?.slice(0,10));

let n = txt.match(/api[^"']*/gi);
console.log("api matches", [...new Set(n||[])].slice(0,20));
