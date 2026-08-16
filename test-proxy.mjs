import { HttpsProxyAgent } from "https-proxy-agent";
import { ProxyAgent } from "undici";

const proxies = [
  "http://8.219.97.248:80",
  "http://8.213.151.128:3129",
  "http://8.221.126.184:80",
  "http://8.213.222.247:5060",
  "http://8.213.128.6:5566",
  "http://8.215.12.103:8448",
];

async function test(proxyUrl){
  console.log(`\nTesting ${proxyUrl}...`);
  try{
    const agent = new HttpsProxyAgent(proxyUrl);
    const ctrl = new AbortController();
    const timeout = setTimeout(()=>ctrl.abort(), 15000);
    // fetch ip via proxy
    const res = await fetch("https://api.ipify.org", {agent, signal:ctrl.signal});
    const ip = await res.text();
    clearTimeout(timeout);
    console.log(`  IP via proxy: ${ip} status ${res.status}`);

    // now test arena.ai
    const res2 = await fetch("https://arena.ai/agent", {
      headers: {"User-Agent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126.0.0.0 Safari/537.36"},
      agent,
      signal:AbortSignal.timeout(20000)
    });
    const txt = await res2.text();
    console.log(`  arena status ${res2.status} len ${txt.length} hasChallenge ${txt.includes("challenge-platform")} has404 ${txt.includes("cannot find")}`);
    return {proxyUrl, ip, ok: res2.status===200 && !txt.includes("challenge-platform")};
  }catch(e){
    console.log(`  fail ${e.message}`);
    return {proxyUrl, ok:false, err:e.message};
  }
}

for(const p of proxies){
  await test(p);
}

// also try without proxy for comparison
console.log("\n--- Direct (no proxy) ---");
try{
  const res = await fetch("https://arena.ai/agent", {headers:{"User-Agent":"Mozilla/5.0"}});
  const txt = await res.text();
  console.log(`direct status ${res.status} challenge ${txt.includes("challenge-platform")}`);
}catch(e){ console.log(e.message); }
