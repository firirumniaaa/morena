import { ProxyAgent, fetch as undiciFetch } from "undici";
import { CookieJar } from "./cookieJar.mjs";
import puppeteer from "puppeteer";
import fs from "fs";

const OWL_PROXY = "http://34F0U1duq790_custom_zone_SG_st__city_sid_65229887_time_0:2633659@change5.owlproxy.com:7778";
const SG_PROXY_NOAUTH = "http://38.180.9.158:4422"; // no auth SG
const agentOwl = new ProxyAgent(OWL_PROXY);
const agentSG = new ProxyAgent(SG_PROXY_NOAUTH);
const BASE="https://arena.ai";

class Jar extends CookieJar {}
async function fetchWithJar(jar, url, init={}, useAgent=agentOwl){
  const headers = new Headers(init.headers);
  const c = jar.header();
  if(c && !headers.has("cookie")) headers.set("Cookie", c);
  const res = await undiciFetch(url, {...init, headers, dispatcher:useAgent, redirect:"manual"});
  jar.mergeResponse(res);
  return res;
}

async function login(email, password){
  const jar = new Jar();
  const res = await fetchWithJar(jar, `${BASE}/nextjs-api/sign-in/email`, {
    method:"POST",
    headers:{"Content-Type":"application/json","User-Agent":"Mozilla/5.0", Origin:BASE, Referer:BASE+"/agent"},
    body: JSON.stringify({email,password})
  }, agentOwl);
  const txt = await res.text();
  console.log(`login ${email} status ${res.status} body ${txt.slice(0,500)}`);
  console.log(`cookies ${jar.names().join(",")}`);
  return {jar, cookie: jar.header(), ok: res.status===200};
}

async function chatViaBrowser(cookieStr, msg, proxy){
  console.log(`\nLaunching browser with proxy ${proxy}...`);
  const browser = await puppeteer.launch({headless:true, args:[`--proxy-server=${proxy}`,"--no-sandbox","--disable-setuid-sandbox"]});
  try{
    const page = await browser.newPage();
    // no auth needed for this proxy
    const cookies = cookieStr.split(";").map(s=>{
      const idx=s.indexOf("="); if(idx<=0) return null;
      const n=s.slice(0,idx).trim(); const v=s.slice(idx+1).trim();
      if(!n||!v) return null; return {name:n, value:v, domain:".arena.ai", path:"/"};
    }).filter(Boolean);
    await page.setCookie(...cookies);
    console.log(` set ${cookies.length} cookies`);
    await page.goto("https://arena.ai/agent", {waitUntil:"networkidle2", timeout:60000});
    console.log(` loaded ${page.url()}`);
    await new Promise(r=>setTimeout(r,4000));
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
        return {status:res.status, body:txt, token};
      }catch(e){ return {status:0, body:"ERR "+e.message}; }
    }, BASE, msg);
    console.log(`chat status ${result.status} body ${result.body.slice(0,1000)}`);
    return result;
  }finally{ await browser.close(); }
}

const accounts = [
  {email:"yudipratama69761@emalupe.com", password:"QaTest783527!"},
  {email:"dedihermawan19098@emalupe.com", password:"QaTest222657!"},
];

for(const acc of accounts){
  console.log(`\n\n=== Trying ${acc.email} ===`);
  const {cookie, ok} = await login(acc.email, acc.password);
  if(!ok) continue;
  const chat = await chatViaBrowser(cookie, "halo, buat pantun tentang kopi dan koding", SG_PROXY_NOAUTH);
  if(chat.status===200){
    try{
      const j=JSON.parse(chat.body);
      console.log(`\n🎉 SUKSES! ${j.id} ${BASE}/agent/${j.id}`);
      fs.writeFileSync("LOGIN-CHAT-SUKSES.json", JSON.stringify({email:acc.email, id:j.id, url:`${BASE}/agent/${j.id}`}, null,2));
      break;
    }catch{}
  }
}
