import { ProxyAgent, fetch as undiciFetch } from "undici";
import { CookieJar, fetchWithJar } from "./cookieJar.mjs";

const SG_PROXY = "http://8.219.97.248:80";
const agent = new ProxyAgent(SG_PROXY);

async function testArenaWithSGProxy(){
  console.log(`Testing arena via SG proxy ${SG_PROXY}...`);
  // test trace
  let r = await undiciFetch("https://arena.ai/cdn-cgi/trace", {dispatcher: agent, headers:{"User-Agent":"Mozilla/5.0"}});
  console.log("trace", await r.text().then(t=>t.slice(0,800)));

  // test /agent with SG proxy
  // need to provide headers
  r = await undiciFetch("https://arena.ai/agent", {
    dispatcher: agent,
    headers:{
      "User-Agent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126.0.0.0 Safari/537.36",
      Accept:"text/html"
    }
  });
  const txt = await r.text();
  console.log(`\n/agent status ${r.status} len ${txt.length}`);
  console.log(` challenge? ${txt.includes("challenge-platform")} 404? ${txt.includes("cannot find")} has agent? ${txt.toLowerCase().includes("agent mode")}`);
  console.log(txt.slice(0,1000));

  // also test API /api/me with SG proxy using cookie from previous auto-temp
  // load cookie
  try{
    const fs = await import("fs");
    const data = JSON.parse(fs.readFileSync("auto-temp-final.json","utf8"));
    const cookie = data.cookie;
    console.log("\nTesting /api/me with SG proxy + cookie...");
    const r2 = await undiciFetch("https://arena.ai/api/me", {
      dispatcher: agent,
      headers:{
        "User-Agent":"Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15",
        Accept:"application/json",
        Origin:"https://arena.ai",
        Referer:"https://arena.ai/agent",
        Cookie: cookie
      }
    });
    console.log(` /api/me status ${r2.status}`);
    console.log(await r2.text().then(t=>t.slice(0,800)));
  }catch(e){ console.log("cookie test err", e.message); }
}

await testArenaWithSGProxy();
