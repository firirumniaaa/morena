import { ProxyAgent, fetch as undiciFetch } from "undici";
const proxyUrl = "http://34F0U1duq790_custom_zone_SG_st__city_sid_65229887_time_0:2633659@change5.owlproxy.com:7778";
const agent = new ProxyAgent(proxyUrl);

async function tryVariant(v){
  let r = await undiciFetch("https://tempgbox.net/api/proxy?route=generate", {
    dispatcher:agent,
    method:"POST",
    headers:{"Content-Type":"application/json"},
    body: JSON.stringify({variant:v})
  });
  let txt = await r.text();
  console.log(`\nvariant ${v} status ${r.status}`);
  const m = txt.match(/data-x="([^"]+)"/);
  let decoded = txt;
  if(m){
    try{
      decoded = Buffer.from(m[1], 'base64').toString();
    }catch{}
  }
  console.log(decoded.slice(0,1000));
}

const variants = ["", "random", "custom", "indonesia", "id", "ID", "en", "usa", "us", "uk", "in", "de", "gmail", "google", "real", "alias", "temp", "indonesian", null];

for(const v of variants){
  await tryVariant(v);
}
