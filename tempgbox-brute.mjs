import { ProxyAgent, fetch as undiciFetch } from "undici";
const proxyUrl = "http://34F0U1duq790_custom_zone_SG_st__city_sid_65229887_time_0:2633659@change5.owlproxy.com:7778";
const agent = new ProxyAgent(proxyUrl);

const routes = ["domains","custom_domains","list_domains","available_domains","get_domains","domain_list","domains_list","list","all_domains","gmail_domains"];

for(const route of routes){
  let r = await undiciFetch(`https://tempgbox.net/api/proxy?route=${route}`, {
    dispatcher:agent,
    method:"POST",
    headers:{"Content-Type":"application/json"},
    body: JSON.stringify({device_id: "test123"})
  });
  let txt = await r.text();
  console.log(`\n${route} POST ${r.status} ${txt.slice(0,1500)}`);
}

for(const route of routes){
  let r = await undiciFetch(`https://tempgbox.net/api/proxy?route=${route}`, {
    dispatcher:agent,
    method:"GET",
    headers:{"User-Agent":"Mozilla/5.0"}
  });
  let txt = await r.text();
  console.log(`\n${route} GET ${r.status} ${txt.slice(0,1500)}`);
}
