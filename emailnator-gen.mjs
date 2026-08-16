import { ProxyAgent, fetch as undiciFetch } from "undici";
const proxyUrl = "http://34F0U1duq790_custom_zone_SG_st__city_sid_65229887_time_0:2633659@change5.owlproxy.com:7778";
const agent = new ProxyAgent(proxyUrl);

async function gen(types){
  let r = await undiciFetch("https://www.emailnator.com/generate-email", {
    dispatcher:agent,
    method:"POST",
    headers:{"Content-Type":"application/json","User-Agent":"Mozilla/5.0", "X-Requested-With":"XMLHttpRequest"},
    body: JSON.stringify({email: types})
  });
  let txt = await r.text();
  console.log(`\nTypes ${types} => status ${r.status}`);
  console.log(txt.slice(0,2000));
}

await gen(["domain"]);
await gen(["plusGmail"]);
await gen(["dotGmail"]);
await gen(["googleMail"]);
await gen(["plusGmail","dotGmail"]);
await gen(["domain","plusGmail","dotGmail","googleMail"]);
