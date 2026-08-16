import { ProxyAgent, fetch as undiciFetch } from "undici";
const proxyUrl = "http://34F0U1duq790_custom_zone_SG_st__city_sid_65229887_time_0:2633659@change5.owlproxy.com:7778";
const agent = new ProxyAgent(proxyUrl);

let r = await undiciFetch("https://tempgbox.net/api/proxy?route=domains", {
  dispatcher:agent,
  method:"GET",
  headers:{"User-Agent":"Mozilla/5.0"}
});
console.log(`domains GET ${r.status}`);
console.log(await r.text().then(t=>t.slice(0,5000)));

r = await undiciFetch("https://tempgbox.net/api/proxy?route=domains", {
  dispatcher:agent,
  method:"POST",
  headers:{"Content-Type":"application/json"},
  body: JSON.stringify({})
});
console.log(`\ndomains POST ${r.status}`);
console.log(await r.text().then(t=>t.slice(0,5000)));

// try api.tempgbox.net directly
r = await undiciFetch("https://api.tempgbox.net/api/v1/domains", {
  dispatcher:agent,
  headers:{"User-Agent":"Mozilla/5.0"}
});
console.log(`\napi domains ${r.status} ${await r.text().then(t=>t.slice(0,5000))}`);
