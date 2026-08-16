import { ProxyAgent, fetch as undiciFetch } from "undici";
const proxyUrl = "http://34F0U1duq790_custom_zone_SG_st__city_sid_65229887_time_0:2633659@change5.owlproxy.com:7778";
const agent = new ProxyAgent(proxyUrl);

async function getChunk(url){
  let r = await undiciFetch(url, {dispatcher:agent, headers:{"User-Agent":"Mozilla/5.0"}});
  return await r.text();
}

let main = await undiciFetch("https://arena.ai/agent", {dispatcher:agent, headers:{"User-Agent":"Mozilla/5.0"}});
let html = await main.text();
let chunks = [...html.matchAll(/_next\/static\/chunks\/[^"']*\.js/g)].map(m=>m[0]).slice(0,15);
console.log("chunks", chunks.slice(0,10));

for(const c of chunks.slice(0,5)){
  let url = `https://arena.ai/${c}`;
  let txt = await getChunk(url);
  let apis = txt.match(/\/nextjs-api\/[a-zA-Z0-9\/_-]*/g);
  if(apis) console.log(`\n${c} ->`, [...new Set(apis)].slice(0,20));
}
