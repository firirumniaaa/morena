import puppeteer from "puppeteer";
import { ProxyAgent, fetch as undiciFetch } from "undici";
import fs from "fs";

const SG_PROXY = "http://8.219.97.248:80";
const BASE="https://arena.ai";

// load cookie
const data = JSON.parse(fs.readFileSync("auto-temp-final.json","utf8"));
const cookieStr = data.cookie;
console.log(`cookie len ${cookieStr.length}`);

async function chatViaSGProxyBrowser(){
  console.log(`\n=== Chat via SG proxy browser ${SG_PROXY} ===`);
  const browser = await puppeteer.launch({
    headless:true,
    args:[`--proxy-server=${SG_PROXY}`,"--no-sandbox","--disable-setuid-sandbox"]
  });
  try{
    const page = await browser.newPage();
    // set cookies
    const cookies = cookieStr.split(";").map(s=>{
      const idx=s.indexOf("=");
      if(idx<=0) return null;
      const n=s.slice(0,idx).trim();
      const v=s.slice(idx+1).trim();
      if(!n||!v) return null;
      return {name:n, value:v, domain:".arena.ai", path:"/"};
    }).filter(Boolean);
    await page.setCookie(...cookies);
    console.log(` set ${cookies.length} cookies`);
    // also test ip inside browser via api.ipify
    await page.goto("https://api.ipify.org?format=json", {waitUntil:"networkidle2", timeout:30000});
    const ip = await page.evaluate(()=>document.body.innerText);
    console.log(` IP inside browser: ${ip}`);

    await page.goto("https://arena.ai/agent", {waitUntil:"networkidle2", timeout:60000});
    console.log(` loaded ${page.url()}`);
    await new Promise(r=>setTimeout(r,3000));

    const result = await page.evaluate(async (base, msg)=>{
      try{
        const key="6LeTGMcsAAAAALuIlkVwIxaAuZA8VledA6d3Nnb0";
        const action="agentic_chat_submit";
        const token = await new Promise((resolve, reject)=>{
          if(!window.grecaptcha || !window.grecaptcha.enterprise){
            return reject("no grecaptcha");
          }
          window.grecaptcha.enterprise.ready(async ()=>{
            try{
              const t=await window.grecaptcha.enterprise.execute(key,{action});
              resolve(t);
            }catch(e){ reject(e.message); }
          });
        });
        // do chat
        const res = await fetch(`${base}/nextjs-api/stream/create-chat`, {
          method:"POST",
          headers:{"Content-Type":"application/json"},
          body: JSON.stringify({
            message:{id:crypto.randomUUID(), role:"user", parts:[{type:"text", text:msg}]},
            timezone:"Asia/Jakarta",
            recaptchaV2Token:null,
            recaptchaV3Token: token
          })
        });
        const txt=await res.text();
        return {status:res.status, body:txt, token};
      }catch(e){
        return {status:0, body:"ERR "+e.message, token:null};
      }
    }, BASE, "halo, buat pantun singkat tentang kopi dan koding");

    console.log(` chat status ${result.status}`);
    console.log(` body ${result.body.slice(0,1000)}`);
    console.log(` token ${result.token?.slice(0,30)}... len ${result.token?.length}`);
    return result;
  }finally{
    await browser.close();
  }
}

async function chatViaSGProxyFetch(){
  console.log(`\n=== Chat via SG proxy fetch (undici) ===`);
  const agent = new ProxyAgent(SG_PROXY);
  // need fresh recaptcha token via server-side mint but via SG proxy
  // mint via proxy
  // reuse our recaptcha.mjs but with proxy
  // for simplicity, get token via browser first then use fetch via proxy
  // we'll get token via direct mint for now
  const { mintArenaRecaptchaToken } = await import("./recaptcha.mjs");
  const token = await mintArenaRecaptchaToken();
  console.log(` server token ${token?.slice(0,20)}...`);

  const res = await undiciFetch(`${BASE}/nextjs-api/stream/create-chat`, {
    dispatcher: agent,
    method:"POST",
    headers:{
      "User-Agent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126.0.0.0 Safari/537.36",
      Accept:"application/json",
      Origin:BASE,
      Referer:BASE+"/agent",
      "Content-Type":"application/json",
      Cookie: cookieStr
    },
    body: JSON.stringify({
      message:{id:crypto.randomUUID(), role:"user", parts:[{type:"text", text:"halo tes SG proxy"}]},
      timezone:"Asia/Jakarta",
      recaptchaV2Token:null,
      recaptchaV3Token: token
    })
  });
  const txt = await res.text();
  console.log(` fetch status ${res.status} body ${txt.slice(0,1000)}`);
}

await chatViaSGProxyFetch();
const r = await chatViaSGProxyBrowser();
if(r.status===200){
  console.log("\n🎉 SG PROXY CHAT SUKSES!");
  fs.writeFileSync("SG-SUKSES.json", JSON.stringify({id: JSON.parse(r.body).id, url:`${BASE}/agent/${JSON.parse(r.body).id}`}, null,2));
}else{
  console.log("\n❌ SG proxy masih 403, berarti bukan masalah IP");
}
