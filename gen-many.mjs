import { ProxyAgent, fetch as undiciFetch } from "undici";
const proxyUrl = "http://34F0U1duq790_custom_zone_SG_st__city_sid_65229887_time_0:2633659@change5.owlproxy.com:7778";
const agent = new ProxyAgent(proxyUrl);

for(let i=0;i<10;i++){
  let r = await undiciFetch("https://tempgbox.net/api/proxy?route=generate", {
    dispatcher:agent,
    method:"POST",
    headers:{"Content-Type":"application/json"},
    body: JSON.stringify({variant:"random"})
  });
  let txt = await r.text();
  const m = txt.match(/data-x="([^"]+)"/);
  if(m){
    const json = Buffer.from(m[1], 'base64').toString();
    const j = JSON.parse(json);
    console.log(`${j.alias.alias} | base ${j.alias.base_email} | tag ${j.alias.alias_tag}`);
  }else{
    console.log(txt.slice(0,500));
  }
}
