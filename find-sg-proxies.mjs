import { ProxyAgent, fetch as undiciFetch } from "undici";

async function getProxies(){
  const sources = [
    "https://api.proxyscrape.com/v4/free-proxy-list/get?request=display_proxies&proxy_format=protocolipport&format=text&country=SG&timeout=5000&anonymity=Elite",
    "https://api.proxyscrape.com/v2/?request=displayproxies&protocol=http&timeout=10000&country=SG&ssl=all&anonymity=Elite",
    "https://www.proxy-list.download/api/v1/get?type=http&country=SG",
    "https://raw.githubusercontent.com/proxy4parsing/proxy-list/main/http.txt"
  ];
  let list=[];
  for(const url of sources){
    try{
      const r = await fetch(url);
      const t = await r.text();
      const lines = t.split("\n").map(l=>l.trim()).filter(l=>l && l.includes(":"));
      console.log(`${url} -> ${lines.length} proxies`);
      list.push(...lines.slice(0,30));
    }catch(e){ console.log(`fail ${url} ${e.message}`); }
  }
  return [...new Set(list)];
}

async function testProxy(proxy){
  const url = proxy.startsWith("http")?proxy:`http://${proxy}`;
  try{
    const agent = new ProxyAgent(url);
    const r = await undiciFetch("https://arena.ai/cdn-cgi/trace", {dispatcher:agent, headers:{"User-Agent":"Mozilla/5.0"}, signal:AbortSignal.timeout(10000)});
    const txt = await r.text();
    if(txt.includes("loc=SG") && txt.includes("colo=SIN")){
      console.log(`✅ SG OK ${url} -> ${txt.split("\n").find(l=>l.startsWith("ip="))} ${txt.split("\n").find(l=>l.startsWith("loc="))}`);
      return {url, ok:true, trace:txt};
    }else{
      // console.log(`not SG ${url} -> ${txt.slice(0,200)}`);
      return {url, ok:false};
    }
  }catch(e){
    // console.log(`fail ${url} ${e.message.slice(0,100)}`);
    return {url, ok:false};
  }
}

let proxies = await getProxies();
console.log(`\nTotal ${proxies.length} candidates`);
proxies = proxies.slice(0,50);
let good=[];
for(const p of proxies){
  const res = await testProxy(p);
  if(res.ok) good.push(res.url);
  if(good.length>=5) break;
}
console.log("\nGood SG proxies:", good);

// test chat POST with good proxies
import fs from "fs";
let cookie="";
try{
  const j=JSON.parse(fs.readFileSync("auto-temp-final.json","utf8"));
  cookie=j.cookie;
}catch{}

for(const proxy of good){
  console.log(`\n--- Testing POST /api/me via ${proxy} ---`);
  try{
    const agent = new ProxyAgent(proxy);
    const r = await undiciFetch("https://arena.ai/api/me", {
      dispatcher:agent,
      method:"GET",
      headers:{
        "User-Agent":"Mozilla/5.0",
        Accept:"application/json",
        Origin:"https://arena.ai",
        Referer:"https://arena.ai/agent",
        Cookie: cookie
      },
      signal:AbortSignal.timeout(15000)
    });
    console.log(` /api/me ${r.status} ${await r.text().then(t=>t.slice(0,300))}`);
  }catch(e){ console.log(` fail ${e.message}`); }

  console.log(`--- Testing POST create-chat via ${proxy} ---`);
  try{
    const agent = new ProxyAgent(proxy);
    const r = await undiciFetch("https://arena.ai/nextjs-api/stream/create-chat", {
      dispatcher:agent,
      method:"POST",
      headers:{
        "User-Agent":"Mozilla/5.0",
        Accept:"application/json",
        Origin:"https://arena.ai",
        Referer:"https://arena.ai/agent",
        "Content-Type":"application/json",
        Cookie: cookie
      },
      body: JSON.stringify({
        message:{id:crypto.randomUUID(), role:"user", parts:[{type:"text", text:"halo"}]},
        timezone:"Asia/Jakarta",
        recaptchaV2Token:null,
        recaptchaV3Token:null
      }),
      signal:AbortSignal.timeout(15000)
    });
    console.log(` create-chat null ${r.status} ${await r.text().then(t=>t.slice(0,400))}`);
  }catch(e){ console.log(` fail ${e.message.slice(0,200)}`); }
}
