import { ProxyAgent, fetch as undiciFetch } from "undici";
import fs from "fs";

const proxies = [
  "http://38.180.9.158:4422",
  "http://152.42.167.241:3128",
  "http://43.160.242.118:3128",
  "http://8.219.97.248:80",
];

let cookie="";
try{
  const j=JSON.parse(fs.readFileSync("auto-temp-final.json","utf8"));
  cookie=j.cookie;
  console.log(`cookie len ${cookie.length}`);
}catch(e){ console.log("no cookie", e.message); }

for(const proxy of proxies){
  console.log(`\n\n=== Proxy ${proxy} ===`);
  // test me
  try{
    const agent = new ProxyAgent(proxy);
    let r = await undiciFetch("https://arena.ai/api/me", {
      dispatcher:agent,
      headers:{
        "User-Agent":"Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15",
        Accept:"application/json",
        Origin:"https://arena.ai",
        Referer:"https://arena.ai/agent",
        Cookie: cookie
      },
      signal:AbortSignal.timeout(15000)
    });
    console.log(` /api/me ${r.status} ${await r.text().then(t=>t.slice(0,400))}`);
  }catch(e){ console.log(` me fail ${e.message.slice(0,300)}`); }

  // test create-chat null
  try{
    const agent = new ProxyAgent(proxy);
    let r = await undiciFetch("https://arena.ai/nextjs-api/stream/create-chat", {
      dispatcher:agent,
      method:"POST",
      headers:{
        "User-Agent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126.0.0.0 Safari/537.36",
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
      signal:AbortSignal.timeout(20000)
    });
    console.log(` create-chat null ${r.status} ${await r.text().then(t=>t.slice(0,500))}`);
  }catch(e){ console.log(` chat null fail ${e.message.slice(0,400)}`); }

  // test with server minted token
  try{
    const { mintArenaRecaptchaToken } = await import("./recaptcha.mjs");
    const token = await mintArenaRecaptchaToken();
    console.log(` token ${token?.slice(0,20)}...`);
    const agent = new ProxyAgent(proxy);
    let r = await undiciFetch("https://arena.ai/nextjs-api/stream/create-chat", {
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
        message:{id:crypto.randomUUID(), role:"user", parts:[{type:"text", text:"halo SG"}]},
        timezone:"Asia/Jakarta",
        recaptchaV2Token:null,
        recaptchaV3Token: token
      }),
      signal:AbortSignal.timeout(20000)
    });
    console.log(` create-chat with token ${r.status} ${await r.text().then(t=>t.slice(0,600))}`);
  }catch(e){ console.log(` chat token fail ${e.message.slice(0,400)}`); }
}
