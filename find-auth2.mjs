import { ProxyAgent, fetch as undiciFetch } from "undici";
const proxyUrl = "http://34F0U1duq790_custom_zone_SG_st__city_sid_65229887_time_0:2633659@change5.owlproxy.com:7778";
const agent = new ProxyAgent(proxyUrl);

async function getText(url){
  let r = await undiciFetch(url, {dispatcher:agent, headers:{"User-Agent":"Mozilla/5.0"}});
  return await r.text();
}

let html = await getText("https://arena.ai/agent");
let more = [...html.matchAll(/_next\/static\/chunks\/app[^"']*\.js/g)].map(m=>m[0]);
console.log("app chunks", more.slice(0,10));
for(const c of more.slice(0,10)){
  let txt = await getText(`https://arena.ai/${c}`);
  let apis = txt.match(/\/nextjs-api\/[a-zA-Z0-9\/_-]*/g);
  let sign = txt.match(/sign-in|sign-up|auth/g);
  if(apis) console.log(`\n${c} apis:`, [...new Set(apis)]);
  if(sign) console.log(`  sign/auth mentions: ${sign.slice(0,10)}`);
}
