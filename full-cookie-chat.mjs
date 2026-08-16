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
async function fetchWithJar(jar, url, init={}, useAgent=agentOwl){
  const headers = new Headers(init.headers);
  const c = jar.header();
  if(c && !headers.has("cookie")) headers.set("Cookie", c);
  const res = await undiciFetch(url, {...init, headers, dispatcher:useAgent, redirect:"manual"});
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
  console.log(`cookies from login: ${jar.names().join(",")}`);
  return {jar, cookie: jar.header()};
}

async function getFullCookieViaBrowser(initialCookie){
  console.log(`\nLaunching browser to get full headers from arena/agent...`);
  const browser = await puppeteer.launch({headless:true, args:[`--proxy-server=${OWL_PROXY_HOST}`,"--no-sandbox"]});
  try{
    const page = await browser.newPage();
    await page.authenticate({username:OWL_USER, password:OWL_PASS});
    const cookies = initialCookie.split(";").map(s=>{
      const idx=s.indexOf("="); if(idx<=0) return null;
      return {name:s.slice(0,idx).trim(), value:s.slice(idx+1).trim(), domain:".arena.ai", path:"/"};
    }).filter(Boolean);
    await page.setCookie(...cookies);
    console.log(` set ${cookies.length} cookies`);
    await page.goto("https://arena.ai/agent", {waitUntil:"networkidle2", timeout:60000});
    console.log(` loaded ${page.url()}`);
    await new Promise(r=>setTimeout(r,8000));
    const allCookies = await page.cookies();
    console.log(` all cookies from browser after navigation: ${allCookies.map(c=>c.name).join(",")}`);
    const cookieStr = allCookies.map(c=>`${c.name}=${c.value}`).join("; ");
    console.log(` full cookie len ${cookieStr.length}`);
    console.log(` has cf_clearance? ${allCookies.some(c=>c.name==="cf_clearance")} __cf_bm? ${allCookies.some(c=>c.name==="__cf_bm")}`);
    // also get headers? we need to capture request headers that browser would send? The cookie is the main
    return cookieStr;
  }finally{
    await browser.close();
  }
}

async function chatViaBrowserFullCookie(fullCookie, msg){
  console.log(`\nChat via browser with full cookie...`);
  const browser = await puppeteer.launch({headless:true, args:[`--proxy-server=${OWL_PROXY_HOST}`,"--no-sandbox"]});
  try{
    const page = await browser.newPage();
    await page.authenticate({username:OWL_USER, password:OWL_PASS});
    const cookies = fullCookie.split(";").map(s=>{
      const idx=s.indexOf("="); if(idx<=0) return null;
      return {name:s.slice(0,idx).trim(), value:s.slice(idx+1).trim(), domain:".arena.ai", path:"/"};
    }).filter(Boolean);
    await page.setCookie(...cookies);

    let result=null;
    page.on('response', async res=>{
      if(res.url().includes("create-chat")){
        const st=res.status();
        const body=await res.text().catch(()=> "");
        console.log(`\n[INTERCEPT] create-chat status ${st} body ${body.slice(0,1500)}`);
        result={status:st, body};
      }
    });

    await page.goto("https://arena.ai/agent", {waitUntil:"networkidle2", timeout:60000});
    console.log(` loaded ${page.url()}`);
    await new Promise(r=>setTimeout(r,5000));
    await page.focus("textarea");
    await page.keyboard.type(msg, {delay:80});
    console.log(" typed");
    await new Promise(r=>setTimeout(r,1000));
    await page.keyboard.press("Enter");
    console.log(" pressed Enter");

    for(let i=0;i<30;i++){
      await new Promise(r=>setTimeout(r,1000));
      if(result) break;
    }
    return result;
  }finally{
    await browser.close();
  }
}

const {cookie} = await login("monicamabar10@fboxmail.com","Ppsm@1919");
console.log(`\nInitial cookie len ${cookie.length}`);

const fullCookie = await getFullCookieViaBrowser(cookie);
console.log(`\nFull cookie from browser len ${fullCookie.length}`);

const chat = await chatViaBrowserFullCookie(fullCookie, "halo, buat pantun tentang kopi dan koding pakai bahasa indonesia");
if(chat && chat.status===200){
  console.log("\n🎉 SUKSES!");
  console.log(chat.body.slice(0,1000));
}else{
  console.log(`\n❌ gagal status ${chat?.status}`);
}
