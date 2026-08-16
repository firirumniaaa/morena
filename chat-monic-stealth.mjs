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
  return {jar, cookie: jar.header(), ok: res.status===200};
}

async function chatViaStealth(cookieStr, msg){
  console.log(`\nLaunching stealth browser with Owl SG residential...`);
  const browser = await puppeteer.launch({
    headless:false, // try non-headless to avoid detection
    args:[`--proxy-server=${OWL_PROXY_HOST}`,"--no-sandbox","--disable-setuid-sandbox","--disable-blink-features=AutomationControlled"],
    defaultViewport: {width:1280, height:800}
  });
  try{
    const page = await browser.newPage();
    await page.authenticate({username:OWL_USER, password:OWL_PASS});
    // stealth already hides webdriver
    await page.setUserAgent("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36");
    const cookies = cookieStr.split(";").map(s=>{
      const idx=s.indexOf("="); if(idx<=0) return null;
      return {name:s.slice(0,idx).trim(), value:s.slice(idx+1).trim(), domain:".arena.ai", path:"/"};
    }).filter(Boolean);
    await page.setCookie(...cookies);
    console.log(` set ${cookies.length} cookies`);
    await page.goto("https://arena.ai/agent", {waitUntil:"networkidle2", timeout:60000});
    console.log(` loaded ${page.url()} title ${await page.title()}`);
    // scroll a bit, mouse move to simulate human
    await page.mouse.move(100,100);
    await new Promise(r=>setTimeout(r,2000));
    await page.evaluate(()=>{ window.scrollBy(0,100); });
    await new Promise(r=>setTimeout(r,3000));

    const result = await page.evaluate(async (base, m)=>{
      try{
        const key="6LeTGMcsAAAAALuIlkVwIxaAuZA8VledA6d3Nnb0";
        const action="agentic_chat_submit";
        const token = await new Promise((resolve, reject)=>{
          if(!window.grecaptcha || !window.grecaptcha.enterprise) return reject("no grecaptcha");
          window.grecaptcha.enterprise.ready(async()=>{
            try{ resolve(await window.grecaptcha.enterprise.execute(key,{action})); }catch(e){ reject(e.message); }
          });
        });
        // also try to get score? token itself contains score? not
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
        return {status:res.status, body:txt, token:token.slice(0,30)};
      }catch(e){ return {status:0, body:"ERR "+e.message+" "+e.stack?.slice(0,500)}; }
    }, BASE, msg);
    console.log(`chat status ${result.status} body ${result.body.slice(0,1500)}`);
    return result;
  }finally{ await browser.close(); }
}

const {cookie, ok} = await login("monicamabar10@fboxmail.com","Ppsm@1919");
if(!ok) process.exit(1);

const chat = await chatViaBrowserOwl(cookie, "halo, buat pantun tentang kopi dan koding") // placeholder
// Actually call stealth version
async function chatViaBrowserOwl(cookieStr, msg){
  return await chatViaStealth(cookieStr, msg);
}

const chat2 = await chatViaStealth(cookie, "halo, buat pantun tentang kopi dan koding pakai bahasa indonesia");
if(chat2.status===200){
  const j=JSON.parse(chat2.body);
  console.log(`\n🎉 SUKSES! ${j.id} ${BASE}/agent/${j.id}`);
  fs.writeFileSync("MONIC-STEALTH-SUKSES.json", JSON.stringify(j,null,2));
}else{
  console.log("\n❌ masih 403, mungkin perlu interaksi UI beneran");
}
