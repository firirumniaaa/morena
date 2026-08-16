import { ProxyAgent, fetch as undiciFetch } from "undici";

const proxyUrl = "http://34F0U1duq790_custom_zone_SG_st__city_sid_65229887_time_0:2633659@change5.owlproxy.com:7778";
const agent = new ProxyAgent(proxyUrl);

// Try to fetch Indonesia page and see API calls
let r = await undiciFetch("https://tempgbox.net/temp-gmail-indonesia", {dispatcher:agent, headers:{"User-Agent":"Mozilla/5.0"}});
let txt = await r.text();
console.log(`indonesia page ${r.status} len ${txt.length}`);
console.log(txt.slice(0,2000));

// Try generate with variant indonesia
let gen = await undiciFetch("https://tempgbox.net/api/proxy?route=generate", {
  dispatcher:agent,
  method:"POST",
  headers:{"Content-Type":"application/json","User-Agent":"Mozilla/5.0"},
  body: JSON.stringify({variant:"indonesia"})
});
console.log(`\ngenerate indonesia ${gen.status} ${await gen.text().then(t=>t.slice(0,1500))}`);

// Try generate with custom base_email param
gen = await undiciFetch("https://tempgbox.net/api/proxy?route=generate", {
  dispatcher:agent,
  method:"POST",
  headers:{"Content-Type":"application/json","User-Agent":"Mozilla/5.0"},
  body: JSON.stringify({variant:"custom", base_email:"budisantoso"})
});
console.log(`\ngenerate custom ${gen.status} ${await gen.text().then(t=>t.slice(0,1500))}`);

// Try get list of available API routes via OPTIONS?
let opt = await undiciFetch("https://tempgbox.net/api/proxy?route=generate", {
  dispatcher:agent,
  method:"GET",
  headers:{"User-Agent":"Mozilla/5.0"}
});
console.log(`\nGET generate ${opt.status} ${await opt.text().then(t=>t.slice(0,1500))}`);
