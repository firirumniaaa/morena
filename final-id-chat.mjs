import { ProxyAgent, fetch as undiciFetch } from "undici";
import { CookieJar } from "./cookieJar.mjs";
import puppeteer from "puppeteer-extra";
import StealthPlugin from "puppeteer-extra-plugin-stealth";
puppeteer.use(StealthPlugin());

const BASE_USER = "34F0U1duq790";
const PASS = "2633659";
const HOST = "change5.owlproxy.com:7778";
function proxyUrl(zone){ return `http://${BASE_USER}_custom_zone_${zone}_st__city_sid_65229887_time_0:${PASS}@${HOST}`; }
function proxyHost(){ return `http://${HOST}`; }
const proxyUser = (zone)=>`${BASE_USER}_custom_zone_${zone}_st__city_sid_65229887_time_0`;

const BASE="https://arena.ai";

class Jar extends CookieJar {}
async function fetchWithJar(jar, url, init={}, zone="ID"){
  const agent = new ProxyAgent(proxyUrl(zone));
  const headers = new Headers(init.headers);
  const c = jar.header();
  if(c && !headers.has("cookie")) headers.set("Cookie", c);
  const res = await undiciFetch(url, {...init, headers, dispatcher:agent, redirect:"manual"});
  jar.mergeResponse(res);
  return res;
}
async function login(email,password, zone="ID"){
  const jar = new Jar();
  const res = await fetchWithJar(jar, `${BASE}/nextjs-api/sign-in/email`, {
    method:"POST",
    headers:{"Content-Type":"application/json","User-Agent":"Mozilla/5.0", Origin:BASE, Referer:BASE+"/agent"},
    body: JSON.stringify({email,password})
  }, zone);
  const txt = await res.text();
  console.log(`login ${email} via ${zone} status ${res.status}`);
  return {jar, cookie: jar.header(), ok: res.status===200};
}

async function chatViaBrowserID(cookieStr, msg, zone="ID"){
  const proxyHostUrl = proxyHost();
  const user = proxyUser(zone);
  console.log(`\nLaunching browser via ${zone} residential ${proxyHostUrl} user ${user.slice(0,20)}...`);
  const browser = await puppeteer.launch({
    headless:true,
    args:[`--proxy-server=${proxyHostUrl}`,"--no-sandbox","--disable-blink-features=AutomationControlled"],
  });
  try{
    const page = await browser.newPage();
    await page.authenticate({username:user, password:PASS});
    await page.setUserAgent("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36");
    const cookies = cookieStr.split(";").map(s=>{
      const idx=s.indexOf("="); if(idx<=0) return null;
      return {name:s.slice(0,idx).trim(), value:s.slice(idx+1).trim(), domain:".arena.ai", path:"/"};
    }).filter(Boolean);
    await page.setCookie(...cookies);

    let result=null;
    page.on('response', async res=>{
      if(res.url().includes("create-chat")){
        try{
          const st=res.status();
          const body=await res.text();
          console.log(`\n[INTERCEPT] create-chat ${st} body ${body.slice(0,1500)}`);
          result={status:st, body};
        }catch{}
      }
    });

    await page.goto("https://arena.ai/agent", {waitUntil:"networkidle2", timeout:60000});
    console.log(` loaded ${page.url()}`);
    await new Promise(r=>setTimeout(r,6000));

    // human-like
    await page.mouse.move(200,200);
    await new Promise(r=>setTimeout(r,500));
    await page.mouse.move(400,300);
    await page.evaluate(()=>window.scrollBy(0,200));
    await new Promise(r=>setTimeout(r,1000));

    await page.focus("textarea");
    await page.keyboard.type(msg, {delay:90});
    console.log(" typed");
    await new Promise(r=>setTimeout(r,1000));
    await page.keyboard.press("Enter");
    console.log(" pressed Enter");

    for(let i=0;i<30;i++){
      await new Promise(r=>setTimeout(r,1000));
      if(result) break;
    }
    return result;
  }finally{ await browser.close(); }
}

const zones = ["ID","SG"];

for(const zone of zones){
  console.log(`\n\n========== TRY ZONE ${zone} ==========`);
  const {cookie, ok} = await login("monicamabar10@fboxmail.com","Ppsm@1919", zone);
  if(!ok) continue;
  console.log(`cookie len ${cookie.length}`);
  const chat = await chatViaBrowserID(cookie, "halo, buat pantun tentang kopi dan koding pakai bahasa indonesia", zone);
  if(chat && chat.status===200){
    try{
      const j=JSON.parse(chat.body);
      console.log(`\n🎉 SUKSES ${zone}! ID ${j.id} URL ${BASE}/agent/${j.id}`);
      break;
    }catch{}
  }else{
    console.log(`\n❌ ${zone} gagal ${chat?.status}`);
  }
}
