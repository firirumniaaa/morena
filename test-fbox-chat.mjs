import { ProxyAgent, fetch as undiciFetch } from "undici";
import puppeteer from "puppeteer-extra";
import StealthPlugin from "puppeteer-extra-plugin-stealth";
puppeteer.use(StealthPlugin());
import fs from "fs";

const OWL_HOST = "http://change5.owlproxy.com:7778";
const OWL_USER = "34F0U1duq790_custom_zone_ID_st__city_sid_65229887_time_0";
const OWL_PASS = "2633659";

const data = JSON.parse(fs.readFileSync("fbox-final.json","utf8"));
const cookie = data.cookie;
console.log(`Testing chat for ${data.email} cookie len ${cookie.length}`);

async function chat(){
  const browser = await puppeteer.launch({headless:true, args:[`--proxy-server=${OWL_HOST}`,"--no-sandbox"]});
  try{
    const page = await browser.newPage();
    await page.authenticate({username:OWL_USER, password:OWL_PASS});
    const cookies = cookie.split(";").map(s=>{
      const idx=s.indexOf("="); if(idx<=0) return null;
      return {name:s.slice(0,idx).trim(), value:s.slice(idx+1).trim(), domain:".arena.ai", path:"/"};
    }).filter(Boolean);
    await page.setCookie(...cookies);
    await page.goto("https://arena.ai/agent", {waitUntil:"networkidle2", timeout:60000});
    console.log(` loaded ${page.url()}`);
    await new Promise(r=>setTimeout(r,5000));
    const result = await page.evaluate(async ()=>{
      try{
        const key="6LeTGMcsAAAAALuIlkVwIxaAuZA8VledA6d3Nnb0";
        const action="agentic_chat_submit";
        const token = await new Promise((res, rej)=>{
          if(!window.grecaptcha || !window.grecaptcha.enterprise) return rej("no grecaptcha");
          window.grecaptcha.enterprise.ready(async()=>{
            try{ res(await window.grecaptcha.enterprise.execute(key,{action})); }catch(e){ rej(e.message); }
          });
        });
        const r = await fetch("https://arena.ai/nextjs-api/stream/create-chat", {
          method:"POST",
          headers:{"Content-Type":"application/json"},
          body: JSON.stringify({
            message:{id:crypto.randomUUID(), role:"user", parts:[{type:"text", text:"halo, buat pantun kopi"}]},
            timezone:"Asia/Jakarta",
            recaptchaV2Token:null,
            recaptchaV3Token: token
          })
        });
        const txt=await r.text();
        return {status:r.status, body:txt};
      }catch(e){ return {status:0, body:"ERR "+e.message}; }
    });
    console.log(`chat status ${result.status} body ${result.body.slice(0,1000)}`);
    if(result.status===200){
      console.log("\n🎉 SUKSES CHAT DENGAN FBOXMAIL BARU!");
    }else{
      console.log("\n❌ masih 403, butuh token manual dari browser asli");
    }
  }finally{ await browser.close(); }
}

await chat();
