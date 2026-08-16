import { ProxyAgent, fetch as undiciFetch } from "undici";
import { CookieJar } from "./cookieJar.mjs";
import puppeteer from "puppeteer-extra";
import StealthPlugin from "puppeteer-extra-plugin-stealth";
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
  await res.text();
  return {cookie: jar.header()};
}

async function uiChat(cookieStr, msg){
  const browser = await puppeteer.launch({
    headless:true,
    args:[`--proxy-server=${OWL_PROXY_HOST}`,"--no-sandbox","--disable-blink-features=AutomationControlled"],
  });
  try{
    const page = await browser.newPage();
    await page.authenticate({username:OWL_USER, password:OWL_PASS});
    await page.setUserAgent("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36");
    const cookies = cookieStr.split(";").map(s=>{
      const idx=s.indexOf("="); if(idx<=0) return null;
      return {name:s.slice(0,idx).trim(), value:s.slice(idx+1).trim(), domain:".arena.ai", path:"/"};
    }).filter(Boolean);
    await page.setCookie(...cookies);

    let createChatResult=null;
    page.on('response', async res=>{
      const url=res.url();
      if(url.includes("create-chat")){
        try{
          const status=res.status();
          const body=await res.text();
          console.log(`\n[INTERCEPT] create-chat status ${status}\n body ${body.slice(0,1500)}\n`);
          createChatResult={status, body};
        }catch{}
      }
    });

    await page.goto("https://arena.ai/agent", {waitUntil:"networkidle2", timeout:60000});
    console.log(` loaded ${page.url()}`);
    await new Promise(r=>setTimeout(r,5000));

    // find textarea and type
    await page.focus("textarea");
    await page.keyboard.type(msg, {delay:80});
    console.log(` typed`);

    await new Promise(r=>setTimeout(r,1000));

    // click send via eval
    const clicked = await page.evaluate(()=>{
      const ta = document.querySelector("textarea");
      if(!ta) return "no textarea";
      const form = ta.closest("form");
      if(form){
        const btn = form.querySelector("button");
        if(btn){ btn.click(); return "clicked form button"; }
      }
      const btns = Array.from(document.querySelectorAll("button"));
      // find button with svg or near textarea
      for(const b of btns){
        if(b.innerHTML.includes("svg") || b.textContent.toLowerCase().includes("send")){
          b.click();
          return "clicked svg/send btn";
        }
      }
      return "no btn found";
    });
    console.log(` click result ${clicked}`);

    // wait for response
    for(let i=0;i<20;i++){
      await new Promise(r=>setTimeout(r,1000));
      if(createChatResult) break;
      console.log(` waiting... ${i}`);
    }

    if(createChatResult){
      console.log(`\n=== FINAL create-chat status ${createChatResult.status} ===`);
      console.log(createChatResult.body.slice(0,2000));
      if(createChatResult.status===200){
        try{
          const j=JSON.parse(createChatResult.body);
          console.log(`\n🎉 SUKSES ID ${j.id} URL ${BASE}/agent/${j.id}`);
        }catch{}
      }
    }else{
      console.log(" no create-chat intercepted");
    }

    await new Promise(r=>setTimeout(r,5000));
  }finally{
    await browser.close();
  }
}

const {cookie} = await login("monicamabar10@fboxmail.com","Ppsm@1919");
console.log(`cookie len ${cookie.length}`);
await uiChat(cookie, "halo, buat pantun tentang kopi dan koding pakai bahasa indonesia");
