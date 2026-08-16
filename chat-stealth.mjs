import { ProxyAgent, fetch as undiciFetch } from "undici";
import { CookieJar } from "./cookieJar.mjs";
import puppeteer from "puppeteer-extra";
import StealthPlugin from "puppeteer-extra-plugin-stealth";
import fs from "fs";

puppeteer.use(StealthPlugin());

const OWL_PROXY_HOST = "http://change5.owlproxy.com:7778";
const OWL_USER = "34F0U1duq790_custom_zone_SG_st__city_sid_65229887_time_0";
const OWL_PASS = "2633659";
const OWL_PROXY_URL = `http://${OWL_USER}:${OWL_PASS}@change5.owlproxy.com:7778`;
const agentOwl = new ProxyAgent(OWL_PROXY_URL);
const BASE="https://arena.ai";

class Jar extends CookieJar {}
async function fetchWithJar(jar, url, init={}){
  const headers = new Headers(init.headers);
  const c = jar.header();
  if(c && !headers.has("cookie")) headers.set("Cookie", c);
  const res = await undiciFetch(url, {...init, headers, dispatcher:agentOwl, redirect:"manual"});
  jar.mergeResponse(res);
  return res;
}
async function login(email,password){
  const jar = new Jar();
  const res = await fetchWithJar(jar, `${BASE}/nextjs-api/sign-in/email`, {
    method:"POST",
    headers:{"Content-Type":"application/json","User-Agent":"Mozilla/5.0", Origin:BASE, Referer:BASE+"/agent"},
    body: JSON.stringify({email,password})
  });
  const txt = await res.text();
  console.log(`login ${email} status ${res.status}`);
  return {cookie: jar.header(), ok: res.status===200};
}

async function chatStealth(cookieStr, msg){
  console.log(`\nLaunching stealth browser...`);
  const browser = await puppeteer.launch({
    headless:false,
    args:[`--proxy-server=${OWL_PROXY_HOST}`,"--no-sandbox","--disable-setuid-sandbox","--disable-blink-features=AutomationControlled"],
    defaultViewport:{width:1280,height:800}
  });
  try{
    const page = await browser.newPage();
    await page.authenticate({username:OWL_USER, password:OWL_PASS});
    const cookies = cookieStr.split(";").map(s=>{
      const idx=s.indexOf("="); if(idx<=0) return null;
      return {name:s.slice(0,idx).trim(), value:s.slice(idx+1).trim(), domain:".arena.ai", path:"/"};
    }).filter(Boolean);
    await page.setCookie(...cookies);
    await page.goto("https://arena.ai/agent", {waitUntil:"networkidle2", timeout:60000});
    console.log(` loaded ${page.url()}`);
    await new Promise(r=>setTimeout(r,5000));
    // realistic interactions
    await page.mouse.move(200,200);
    await page.mouse.move(400,300);
    await new Promise(r=>setTimeout(r,1000));

    const result = await page.evaluate(async (base, m)=>{
      try{
        const key="6LeTGMcsAAAAALuIlkVwIxaAuZA8VledA6d3Nnb0";
        const action="agentic_chat_submit";
        const token = await new Promise((resolve, reject)=>{
          let tries=0;
          const attempt=()=>{
            if(window.grecaptcha && window.grecaptcha.enterprise){
              window.grecaptcha.enterprise.ready(async()=>{
                try{ resolve(await window.grecaptcha.enterprise.execute(key,{action})); }catch(e){ reject(e.message); }
              });
            }else if(tries++<20){
              setTimeout(attempt,500);
            }else reject("no grecaptcha after wait");
          };
          attempt();
        });
        const res = await fetch(`${base}/nextjs-api/stream/create-chat`, {
          method:"POST",
          headers:{"Content-Type":"application/json"},
          body: JSON.stringify({
            message:{id:crypto.randomUUID(), role:"user", parts:[{type:"text", text:m}]},
            timezone:"Asia/Jakarta",
            recaptchaV2Token:null,
            recaptchaV3Token: token
          })
        });
        const txt=await res.text();
        return {status:res.status, body:txt};
      }catch(e){ return {status:0, body:"ERR "+e.message}; }
    }, BASE, msg);
    console.log(`chat status ${result.status} body ${result.body.slice(0,1500)}`);
    return result;
  }finally{ await browser.close(); }
}

const {cookie, ok} = await login("monicamabar10@fboxmail.com","Ppsm@1919");
console.log(`cookie len ${cookie.length}`);
const chat = await chatStealth(cookie, "halo, buat pantun singkat tentang kopi dan koding");
if(chat.status===200){
  console.log(`\n🎉 SUKSES ${chat.body}`);
  fs.writeFileSync("MONIC-STEALTH-SUKSES.json", JSON.stringify(JSON.parse(chat.body),null,2));
}
