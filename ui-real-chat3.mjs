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
    args:[`--proxy-server=${OWL_PROXY_HOST}`,"--no-sandbox"],
  });
  try{
    const page = await browser.newPage();
    await page.authenticate({username:OWL_USER, password:OWL_PASS});
    page.on('console', msg=> console.log(` PAGE CONSOLE: ${msg.text().slice(0,500)}`));
    const cookies = cookieStr.split(";").map(s=>{
      const idx=s.indexOf("="); if(idx<=0) return null;
      return {name:s.slice(0,idx).trim(), value:s.slice(idx+1).trim(), domain:".arena.ai", path:"/"};
    }).filter(Boolean);
    await page.setCookie(...cookies);

    let createChatResult=null;
    page.on('request', req=>{
      if(req.url().includes("create-chat")){
        console.log(`\n[REQ] ${req.method()} ${req.url()} headers ${JSON.stringify(req.headers()).slice(0,500)}`);
      }
    });
    page.on('response', async res=>{
      const url=res.url();
      if(url.includes("create-chat")){
        try{
          const status=res.status();
          const body=await res.text();
          console.log(`\n[RES] create-chat status ${status} body ${body.slice(0,1500)}`);
          createChatResult={status, body};
        }catch(e){ console.log(`res err ${e.message}`); }
      }
    });

    await page.goto("https://arena.ai/agent", {waitUntil:"networkidle2", timeout:60000});
    console.log(` loaded ${page.url()}`);
    await new Promise(r=>setTimeout(r,8000));

    // dump buttons
    const btnInfo = await page.evaluate(()=>{
      return Array.from(document.querySelectorAll("button")).map(b=>({
        text: b.innerText?.slice(0,100),
        html: b.innerHTML.slice(0,200),
        type: b.type,
        disabled: b.disabled,
        class: b.className.slice(0,200)
      })).slice(0,20);
    });
    console.log("buttons", JSON.stringify(btnInfo, null,2));

    // find textarea
    const taInfo = await page.evaluate(()=>{
      const ta = document.querySelector("textarea");
      return ta ? {placeholder: ta.placeholder, value: ta.value, disabled: ta.disabled, outer: ta.outerHTML.slice(0,500)} : null;
    });
    console.log("textarea", taInfo);

    // type
    await page.focus("textarea");
    await page.keyboard.type(msg, {delay:60});
    console.log(" typed");

    await new Promise(r=>setTimeout(r,2000));

    // try pressing Enter
    await page.keyboard.press("Enter");
    console.log(" pressed Enter");

    // wait
    for(let i=0;i<25;i++){
      await new Promise(r=>setTimeout(r,1000));
      if(createChatResult) break;
      if(i%5===0) console.log(` waiting ${i}...`);
    }

    if(!createChatResult){
      console.log(" no create-chat, trying click button");
      const clicked = await page.evaluate(()=>{
        const btns = Array.from(document.querySelectorAll("button"));
        // find button that is not disabled and has svg
        const b = btns.find(b=>!b.disabled && b.innerHTML.includes("svg"));
        if(b){ b.click(); return "clicked"; }
        return "not found";
      });
      console.log(` click ${clicked}`);
      for(let i=0;i<15;i++){
        await new Promise(r=>setTimeout(r,1000));
        if(createChatResult) break;
      }
    }

    console.log(` final result ${JSON.stringify(createChatResult)?.slice(0,2000)}`);

  }finally{ await browser.close(); }
}

const {cookie} = await login("monicamabar10@fboxmail.com","Ppsm@1919");
await uiChat(cookie, "halo, buat pantun kopi");
