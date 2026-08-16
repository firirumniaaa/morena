import { ProxyAgent, fetch as undiciFetch } from "undici";

const proxies = [
  "http://8.219.97.248:80",
  "http://8.213.151.128:3129",
  "http://8.221.126.184:80",
  "http://47.236.38.47:8080",
  "http://47.128.19.82:10000",
  "http://8.219.88.62:8080",
];

async function testWithUndici(proxyUrl){
  console.log(`\n--- Testing ${proxyUrl} with undici ProxyAgent ---`);
  try{
    const agent = new ProxyAgent(proxyUrl);
    const res = await undiciFetch("https://api.ipify.org?format=json", {dispatcher: agent, headers:{"User-Agent":"Mozilla/5.0"}});
    const txt = await res.text();
    console.log(` ipify status ${res.status} body ${txt.slice(0,200)}`);
    const res2 = await undiciFetch("https://arena.ai/cdn-cgi/trace", {dispatcher: agent, headers:{"User-Agent":"Mozilla/5.0"}});
    const txt2 = await res2.text();
    console.log(` trace status ${res2.status} snippet ${txt2.slice(0,500)}`);
  }catch(e){
    console.log(` fail ${e.message} ${e.stack?.slice(0,300)}`);
  }
}

// test more proxies from different source
// get fresh SG proxies
let fresh = [];
try{
  const r = await fetch("https://api.proxyscrape.com/v4/free-proxy-list/get?request=display_proxies&proxy_format=protocolipport&format=text&anonymity=Elite,Anonymous&protocol=http&country=SG&timeout=2000");
  const t = await r.text();
  console.log("fresh raw", t.slice(0,500));
  fresh = t.split("\n").filter(l=>l.trim()).slice(0,10).map(l=>l.trim().startsWith("http")?l.trim():`http://${l.trim()}`);
}catch(e){ console.log("fresh fetch fail", e.message); }

const all = [...new Set([...proxies, ...fresh])];
console.log("all proxies", all);

for(const p of all.slice(0,8)){
  await testWithUndici(p);
}
