import { ProxyAgent, fetch as undiciFetch } from "undici";

const proxyUrl = "http://34F0U1duq790_custom_zone_SG_st__city_sid_65229887_time_0:2633659@change5.owlproxy.com:7778";
console.log(`Testing owlproxy ${proxyUrl.slice(0,50)}...`);

const agent = new ProxyAgent(proxyUrl);

try{
  let r = await undiciFetch("https://api.ipify.org?format=json", {dispatcher:agent, signal:AbortSignal.timeout(15000)});
  console.log(`ipify ${r.status} ${await r.text()}`);
}catch(e){ console.log(`ipify fail ${e.message}`); }

try{
  let r = await undiciFetch("https://arena.ai/cdn-cgi/trace", {dispatcher:agent, headers:{"User-Agent":"Mozilla/5.0"}, signal:AbortSignal.timeout(15000)});
  console.log(`trace ${r.status} ${await r.text().then(t=>t.slice(0,800))}`);
}catch(e){ console.log(`trace fail ${e.message}`); }

try{
  let r = await undiciFetch("https://arena.ai/api/me", {dispatcher:agent, headers:{"User-Agent":"Mozilla/5.0"}, signal:AbortSignal.timeout(15000)});
  console.log(`me ${r.status} ${await r.text().then(t=>t.slice(0,400))}`);
}catch(e){ console.log(`me fail ${e.message}`); }

try{
  let r = await undiciFetch("https://tempgbox.net/api/proxy?route=generate", {
    dispatcher:agent,
    method:"POST",
    headers:{"Content-Type":"application/json","User-Agent":"Mozilla/5.0"},
    body: JSON.stringify({variant:"random"}),
    signal:AbortSignal.timeout(15000)
  });
  console.log(`tempgbox generate ${r.status} ${await r.text().then(t=>t.slice(0,1000))}`);
}catch(e){ console.log(`tempgbox fail ${e.message}`); }
