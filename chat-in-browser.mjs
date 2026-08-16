import puppeteer from "puppeteer";
import fs from "fs";

const SITE_KEY="6LeTGMcsAAAAALuIlkVwIxaAuZA8VledA6d3Nnb0";
const ACTION="agentic_chat_submit";
const BASE="https://arena.ai";

async function chatViaBrowser(cookieString, message){
  console.log("launch browser...");
  const browser = await puppeteer.launch({headless:true, args:["--no-sandbox","--disable-setuid-sandbox"]});
  try{
    const page = await browser.newPage();
    const cookies = cookieString.split(";").map(s=>{
      const idx=s.indexOf("=");
      if(idx<=0) return null;
      const name=s.slice(0,idx).trim();
      const value=s.slice(idx+1).trim();
      if(!name||!value) return null;
      return {name, value, domain:".arena.ai", path:"/"};
    }).filter(Boolean);
    await page.setCookie(...cookies);
    console.log(`set ${cookies.length} cookies`);

    await page.goto("https://arena.ai/agent", {waitUntil:"networkidle2", timeout:30000});
    console.log("loaded", await page.url());

    await page.waitForFunction(()=>window.grecaptcha && window.grecaptcha.enterprise, {timeout:15000});
    
    const result = await page.evaluate(async (key, action, msg, base)=>{
      try{
        const token = await new Promise((resolve, reject)=>{
          window.grecaptcha.enterprise.ready(async ()=>{
            try{
              const t = await window.grecaptcha.enterprise.execute(key, {action});
              resolve(t);
            }catch(e){ reject(e.message); }
          });
        });

        // now fetch create-chat from inside browser context (origin arena.ai, cookies auto)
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
        const txt = await res.text();
        return {status:res.status, body:txt, token};
      }catch(e){
        return {status:0, body:"ERR "+e.message, token:null};
      }
    }, SITE_KEY, ACTION, message, BASE);

    console.log(`chat status ${result.status}`);
    console.log(`body ${result.body.slice(0,1000)}`);
    console.log(`token ${result.token?.slice(0,30)}...`);
    return result;
  }finally{
    await browser.close();
  }
}

const cookieJson = JSON.parse(fs.readFileSync("auto-temp-final.json","utf8"));
const cookie = cookieJson.cookie;
const msg = process.argv[2] || "buatkan web todo sederhana pakai html";

const r = await chatViaBrowser(cookie, msg);
if(r.status===200){
  try{
    const j=JSON.parse(r.body);
    console.log(`\n🎉 SUKSES ID ${j.id} URL https://arena.ai/agent/${j.id}`);
    fs.writeFileSync("CHAT-IN-BROWSER-SUKSES.json", JSON.stringify({msg, id:j.id, url:`https://arena.ai/agent/${j.id}`, at:new Date().toISOString()}, null,2));
  }catch{}
}
