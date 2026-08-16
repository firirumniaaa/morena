#!/usr/bin/env node
/**
 * Auto Temp Arena - Gmail Real dari tempgbox.net + SG Residential Proxy OwlProxy
 * Email tanpa titik, nama asli + angka
 * Proxy: SG residential yang user kasih
 */
import { ProxyAgent, fetch as undiciFetch } from "undici";
import fs from "fs";
import { CookieJar } from "./cookieJar.mjs";
import { mintArenaRecaptchaToken } from "./recaptcha.mjs";
import puppeteer from "puppeteer";

const BASE = "https://arena.ai";
const OWL_PROXY = "http://34F0U1duq790_custom_zone_SG_st__city_sid_65229887_time_0:2633659@change5.owlproxy.com:7778";
const SG_AGENT = new ProxyAgent(OWL_PROXY);
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";
const sleep = ms => new Promise(r=>setTimeout(r,ms));

const NAMES = [
  "Ari Pratama", "Budi Santoso", "Siti Rahayu", "Raka Wijaya", "Dina Lestari",
  "Agus Saputra", "Lina Marlina", "Joko Widodo", "Rina Susanti", "Dedi Hermawan",
  "Anita Sari", "Fajar Nugroho", "Maya Kusuma", "Eko Prasetyo", "Dewi Anggraini"
];

function randomDeviceId(){ return [...Array(64)].map(()=>Math.floor(Math.random()*16).toString(16)).join(''); }
function makeIndonesianName(){
  const full = NAMES[Math.floor(Math.random()*NAMES.length)];
  const local = full.toLowerCase().replace(/\s+/g,'') + Math.floor(1000+Math.random()*90000);
  return {full, local, fullQa: full+" QA"};
}

// CookieJar with ProxyAgent support
class CookieJarProxy extends CookieJar {
  header(){ return super.header(); }
}
async function fetchWithJarProxy(jar, url, init={}){
  const headers = new Headers(init.headers);
  const cookie = jar.header();
  if(cookie && !headers.has("cookie")) headers.set("Cookie", cookie);
  const res = await undiciFetch(url, {...init, headers, dispatcher: SG_AGENT, redirect:"manual"});
  jar.mergeResponse(res);
  return res;
}
async function followRedirectsWithJarProxy(jar, url, init={}, maxHops=6){
  const REDIRECT=[301,302,303,307,308];
  const hops=[];
  let current=url;
  let lastRes=null;
  for(let hop=0; hop<maxHops; hop++){
    const headers = new Headers(init.headers);
    const cookie = jar.header();
    if(cookie && !headers.has("cookie")) headers.set("Cookie", cookie);
    const res = await undiciFetch(current, {...init, headers, dispatcher: SG_AGENT, redirect:"manual"});
    jar.mergeResponse(res);
    lastRes=res;
    const location = res.headers.get("location");
    hops.push({hop, status:res.status, location});
    if(!location || !REDIRECT.includes(res.status)) return {response:res, finalUrl:current, hops};
    current = new URL(location, current).toString();
  }
  const headers = new Headers(init.headers);
  const cookie = jar.header();
  if(cookie && !headers.has("cookie")) headers.set("Cookie", cookie);
  const res = await undiciFetch(current, {...init, headers, dispatcher: SG_AGENT, redirect:"manual"});
  jar.mergeResponse(res);
  hops.push({hop:maxHops, status:res.status, location:res.headers.get("location")});
  return {response:res, finalUrl:current, hops};
}

const HTML_HEADERS={
  "User-Agent":UA,
  Accept:"text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
  "Accept-Language":"en-US,en;q=0.9,id;q=0.8",
  Referer:BASE+"/",
  "Upgrade-Insecure-Requests":"1",
};
function jsonHeaders(){
  return {"User-Agent":UA, Accept:"application/json, text/event-stream, */*", Origin:BASE, Referer:BASE+"/agent"};
}

// Tempgbox API with SG proxy
async function genGmail(){
  // try up to 10 times to get email without dot in local part (before +)
  for(let i=0;i<15;i++){
    const deviceId = randomDeviceId();
    let r = await undiciFetch("https://tempgbox.net/api/proxy?route=generate", {
      dispatcher:SG_AGENT,
      method:"POST",
      headers:{"Content-Type":"application/json"},
      body: JSON.stringify({variant:"random", device_id: deviceId})
    });
    let txt = await r.text();
    const m = txt.match(/data-x="([^"]+)"/);
    if(!m) continue;
    let json;
    try{ json = JSON.parse(Buffer.from(m[1], 'base64').toString()); }catch{ continue; }
    const alias = json.alias.alias; // e.g. marryjems12421+tag@gmail.com
    const base = json.alias.base_email;
    // check no dot in alias local part (before @) ignoring plus? requirement gaada titik
    const localPart = alias.split("@")[0];
    const localWithoutPlus = localPart.split("+")[0];
    // must not contain dot
    if(localWithoutPlus.includes(".")) {
      console.log(`  skip dot alias ${alias}`);
      continue;
    }
    // must contain angka
    if(!/\d/.test(localWithoutPlus)){
      console.log(`  skip no angka ${alias}`);
      continue;
    }
    console.log(`  ✅ Gmail generated: ${alias} base ${base} device ${deviceId.slice(0,8)}...`);
    return {email: alias, base, deviceId, aliasId: json.alias.id, fullData: json.alias};
  }
  throw new Error("Gagal generate Gmail tanpa titik setelah 15 coba");
}

async function getInbox(email, deviceId){
  let r = await undiciFetch("https://tempgbox.net/api/proxy?route=inbox", {
    dispatcher:SG_AGENT,
    method:"POST",
    headers:{"Content-Type":"application/json"},
    body: JSON.stringify({email, device_id: deviceId})
  });
  let txt = await r.text();
  const m = txt.match(/data-x="([^"]+)"/);
  if(!m) return {messages:[]};
  try{
    const json = JSON.parse(Buffer.from(m[1], 'base64').toString());
    return json;
  }catch{
    return {messages:[]};
  }
}

async function chatViaBrowserSG(cookieStr, message){
  console.log(`\n🌐 Launch Puppeteer with SG proxy ${OWL_PROXY.slice(0,30)}...`);
  const browser = await puppeteer.launch({
    headless:true,
    args:[`--proxy-server=${OWL_PROXY}`,"--no-sandbox","--disable-setuid-sandbox"]
  });
  try{
    const page = await browser.newPage();
    await page.authenticate({username:"34F0U1duq790_custom_zone_SG_st__city_sid_65229887_time_0", password:"2633659"});
    const cookies = cookieStr.split(";").map(s=>{
      const idx=s.indexOf("=");
      if(idx<=0) return null;
      const n=s.slice(0,idx).trim();
      const v=s.slice(idx+1).trim();
      if(!n||!v) return null;
      return {name:n, value:v, domain:".arena.ai", path:"/"};
    }).filter(Boolean);
    await page.setCookie(...cookies);
    await page.goto("https://api.ipify.org?format=json", {waitUntil:"networkidle2"});
    const ipInfo = await page.evaluate(()=>document.body.innerText);
    console.log(`  IP inside browser: ${ipInfo}`);

    await page.goto("https://arena.ai/agent", {waitUntil:"networkidle2", timeout:60000});
    console.log(`  loaded ${page.url()}`);
    await new Promise(r=>setTimeout(r,3000));

    const result = await page.evaluate(async (base, msg)=>{
      try{
        const key="6LeTGMcsAAAAALuIlkVwIxaAuZA8VledA6d3Nnb0";
        const action="agentic_chat_submit";
        const token = await new Promise((resolve, reject)=>{
          if(!window.grecaptcha || !window.grecaptcha.enterprise) return reject("no grecaptcha");
          window.grecaptcha.enterprise.ready(async ()=>{
            try{
              const t=await window.grecaptcha.enterprise.execute(key,{action});
              resolve(t);
            }catch(e){ reject(e.message); }
          });
        });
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
    }, BASE, message);
    console.log(`  chat status ${result.status} body ${result.body.slice(0,800)}`);
    return result;
  }finally{
    await browser.close();
  }
}

async function oneRun(attempt){
  console.log(`\n\n========== ATTEMPT ${attempt} [Gmail Real + SG Proxy] ==========`);
  // 1. Generate Gmail
  console.log("\n[1] Generate Gmail via tempgbox + SG proxy...");
  const {email, base, deviceId} = await genGmail();
  console.log(`  Email dipakai: ${email}`);
  const {full, fullQa} = makeIndonesianName();
  console.log(`  Nama: ${full} (${fullQa})`);
  const password = `QaTest${Math.floor(100000+Math.random()*900000)}!`;
  console.log(`  Pass: ${password}`);

  const jar = new CookieJarProxy();

  // 2. GET /agent provisional via SG proxy
  console.log("\n[2] GET /agent via SG proxy...");
  await fetchWithJarProxy(jar, `${BASE}/agent`, {headers:HTML_HEADERS});
  const prov = jar.get("provisional_user_id");
  console.log(`  provisional ${prov?.slice(0,15)}... cookies ${jar.names().join(",")}`);
  if(!prov){ console.log("  gagal provisional"); return null; }

  // 3. recaptcha + anon signup via SG proxy
  console.log("\n[3] Mint recaptcha + anon signup via SG proxy...");
  // mint recaptcha via SG proxy too? Our mint uses direct fetch, not proxy. Let's mint via proxy by using ProxyAgent inside mint? We'll try direct but also via SG
  // For now use direct mint (Google) - Google doesn't need SG
  const recaptcha = await mintArenaRecaptchaToken();
  console.log(`  recaptcha ${recaptcha?.slice(0,20)}...`);
  let suRes = await fetchWithJarProxy(jar, `${BASE}/nextjs-api/sign-up`, {
    method:"POST",
    headers:{...jsonHeaders(), "Content-Type":"application/json"},
    body: JSON.stringify({recaptchaToken:recaptcha, provisionalUserId:prov})
  });
  let suTxt = await suRes.text();
  console.log(`  signup ${suRes.status} ${suTxt.slice(0,500)}`);
  if(suRes.status!==200) return null;

  // 4. magic link
  console.log("\n[4] Magic link ke Gmail...");
  let mlRes = await fetchWithJarProxy(jar, `${BASE}/nextjs-api/sign-up/magic-link`, {
    method:"POST",
    headers:{...jsonHeaders(), "Content-Type":"application/json"},
    body: JSON.stringify({email, fullName:fullQa, shouldLinkHistory:false, marketingConsent:false, registeredCountryCode:"ID"})
  });
  console.log(`  magic-link ${mlRes.status} ${await mlRes.text().then(t=>t.slice(0,400))}`);

  // 5. poll inbox tempgbox via SG proxy
  console.log("\n[5] Poll inbox tempgbox (Gmail) via SG proxy, max 40x...");
  let callbackUrl=null;
  for(let i=0;i<40;i++){
    await sleep(6000);
    process.stdout.write(`  [${i+1}/40] `);
    let inbox = await getInbox(email, deviceId);
    let msgs = inbox.messages||[];
    if(msgs.length===0){ console.log("0 msg"); continue; }
    console.log(`${msgs.length} msg`);
    for(const m of msgs){
      // message may have body with callback url, need to fetch detail?
      // inbox messages may already contain body? Let's check structure
      // In tempgbox, messages have id, we need to fetch content via same inbox? Actually inbox returns messages array with maybe body?
      // Try to get full content: message object may have html or text
      const blob = JSON.stringify(m);
      const match = blob.match(/https:\/\/arena\.ai\/nextjs-api\/callback\/[^\s"'<>\\]+/);
      if(match){
        callbackUrl = match[0].replace(/&amp;/g,'&');
        console.log(`  ✅ callback ${callbackUrl.slice(0,100)}...`);
        break;
      }
      // also try to fetch email content via get? maybe need to call route=message?
      // For now also try to parse subject
      if(m.subject) console.log(`   subject ${m.subject}`);
    }
    if(callbackUrl) break;
    // if not found, try to fetch each message detail via another endpoint? tempgbox may have route=message
    // Let's try to get message detail via inbox again? The inbox API we used returns messages with body already? need to inspect
  }
  if(!callbackUrl){
    console.log("  ❌ callback tidak ketemu");
    return null;
  }

  // 6. follow callback via SG proxy
  console.log("\n[6] Follow callback...");
  const {response:cbRes, hops} = await followRedirectsWithJarProxy(jar, callbackUrl, {headers:HTML_HEADERS}, 10);
  console.log(`  final ${cbRes.status}`);
  hops.forEach(h=> console.log(`   hop ${h.status} -> ${h.location?.slice(0,100)}`));
  const spHop = hops.find(h=>h.location?.includes("/auth/set-password"));
  const spToken = spHop?.location?.match(/token=([^&]+)/)?.[1];
  if(!spToken){ console.log("  no sp token"); return null; }
  console.log(`  sp token ${spToken.slice(0,20)}...`);

  // 7. set-password
  console.log("\n[7] Set password...");
  let spRes = await fetchWithJarProxy(jar, `${BASE}/nextjs-api/auth/set-password`, {
    method:"POST",
    headers:{...jsonHeaders(), "Content-Type":"application/json"},
    body: JSON.stringify({password, token:spToken})
  });
  console.log(`  set-password ${spRes.status} ${await spRes.text().then(t=>t.slice(0,400))}`);
  console.log(`  cookies ${jar.names().join(",")}`);

  // 8. me
  console.log("\n[8] /api/me...");
  let meRes = await fetchWithJarProxy(jar, `${BASE}/api/me`, {headers:jsonHeaders()});
  let meTxt = await meRes.text();
  console.log(`  me ${meRes.status} ${meTxt.slice(0,600)}`);

  // warmup
  await followRedirectsWithJarProxy(jar, `${BASE}/`, {headers:HTML_HEADERS}, 6);
  await followRedirectsWithJarProxy(jar, `${BASE}/agent`, {headers:HTML_HEADERS}, 6);
  meRes = await fetchWithJarProxy(jar, `${BASE}/api/me`, {headers:jsonHeaders()});
  console.log(`  me after warmup ${meRes.status}`);

  const hasV10 = jar.has("arena-auth-prod-v1.0");
  const hasV11 = jar.has("arena-auth-prod-v1.1");
  console.log(`  hasV10 ${hasV10} hasV11 ${hasV11}`);

  // 9. chat via SG proxy browser
  console.log("\n[9] Chat via SG proxy browser (real token)...");
  const cookieStr = jar.header();
  const customMsg = process.argv[2] || "halo, buat pantun tentang kopi dan koding pakai bahasa indonesia";
  const chatRes = await chatViaBrowserSG(cookieStr, customMsg);
  
  if(chatRes.status===200){
    try{
      const j=JSON.parse(chatRes.body);
      console.log(`\n🎉 SUKSES CHAT AGENT MODE! ID ${j.id} URL ${BASE}/agent/${j.id}`);
      fs.writeFileSync("gmail-sg-sukses.json", JSON.stringify({
        email, base, full, fullQa, password,
        cookie: cookieStr,
        chatId: j.id,
        url: `${BASE}/agent/${j.id}`,
        at: new Date().toISOString()
      }, null,2));
      return {ok:true, email, url:`${BASE}/agent/${j.id}`};
    }catch(e){
      console.log("parse fail", e.message);
    }
  }else{
    console.log(`\n❌ Chat gagal ${chatRes.status} ${chatRes.body.slice(0,600)}`);
    fs.writeFileSync("gmail-sg-gagal.json", JSON.stringify({email, status:chatRes.status, body:chatRes.body.slice(0,1000), cookie:cookieStr}, null,2));
  }
  return {ok:false};
}

async function main(){
  const msg = process.argv[2] || "buatkan web todo sederhana pakai html dan js";
  for(let i=1;i<=5;i++){
    try{
      const res = await oneRun(i);
      if(res && res.ok){
        console.log("\n=== FINAL SUCCESS ===");
        console.log(`Email: ${res.email}`);
        console.log(`Chat URL: ${res.url}`);
        break;
      }
    }catch(e){
      console.log(`Attempt ${i} error ${e.stack}`);
    }
    console.log("\nRetry 5 detik...");
    await sleep(5000);
  }
}

main();
