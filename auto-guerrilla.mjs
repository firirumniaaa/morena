#!/usr/bin/env node
import fs from "fs";
import { CookieJar, fetchWithJar, followRedirectsWithJar } from "./cookieJar.mjs";
import { mintArenaRecaptchaToken } from "./recaptcha.mjs";
import puppeteer from "puppeteer";

const BASE="https://arena.ai";
const UA="Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";
const sleep=ms=>new Promise(r=>setTimeout(r,ms));

const NAMES=["Ari Pratama","Budi Santoso","Siti Rahayu","Raka Wijaya","Dina Lestari","Agus Saputra","Lina Marlina","Joko Widodo","Dewi Anggraini","Bayu Setiawan","Putri Andini","Hendra Gunawan"];

function makeName(){
  const full=NAMES[Math.floor(Math.random()*NAMES.length)];
  const local=full.toLowerCase().replace(/\s+/g,'') + Math.floor(1000+Math.random()*90000);
  return {full, local, fullQa:full+" QA"};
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

async function makeGuerrillaEmail(){
  // get sid
  let r = await fetch("https://api.guerrillamail.com/ajax.php?f=get_email_address&lang=en");
  let j = await r.json();
  let sid=j.sid_token;
  const {full, local, fullQa}=makeName();
  // set custom
  let set = await fetch(`https://api.guerrillamail.com/ajax.php?f=set_email_user&email_user=${local}&lang=en&sid_token=${sid}`);
  let setJ = await set.json();
  let email = setJ.email_addr;
  console.log(`Guerrilla email: ${email} full: ${fullQa} sid: ${sid.slice(0,10)}...`);
  return {email, sid, full, fullQa, local};
}

async function checkGuerrillaInbox(sid){
  let r = await fetch(`https://api.guerrillamail.com/ajax.php?f=check_email&seq=0&sid_token=${sid}`);
  let txt = await r.text();
  try{
    let j = JSON.parse(txt);
    return j.list||[];
  }catch{ return []; }
}

async function getGuerrillaEmailContent(sid, mailId){
  let r = await fetch(`https://api.guerrillamail.com/ajax.php?f=fetch_email&email_id=${mailId}&sid_token=${sid}`);
  let txt = await r.text();
  try{
    return JSON.parse(txt);
  }catch{
    return {mail_body:txt};
  }
}

async function chatViaBrowser(cookieString, message){
  const browser = await puppeteer.launch({headless:true, args:["--no-sandbox","--disable-setuid-sandbox"]});
  try{
    const page = await browser.newPage();
    const cookies = cookieString.split(";").map(s=>{
      const idx=s.indexOf("=");
      if(idx<=0) return null;
      const name=s.slice(0,idx).trim();
      const value=s.slice(idx+1).trim();
      if(!name||!value) return null;
      if(name==="provisional_user_id" && !value) return null;
      return {name, value, domain:".arena.ai", path:"/"};
    }).filter(Boolean);
    await page.setCookie(...cookies);
    await page.goto("https://arena.ai/agent", {waitUntil:"networkidle2", timeout:30000});
    await page.waitForFunction(()=>window.grecaptcha && window.grecaptcha.enterprise, {timeout:15000}).catch(()=>{});
    const result = await page.evaluate(async (base, msg)=>{
      try{
        const key="6LeTGMcsAAAAALuIlkVwIxaAuZA8VledA6d3Nnb0";
        const action="agentic_chat_submit";
        const token = await new Promise((resolve, reject)=>{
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
        return {status:0, body:"ERR "+e.message};
      }
    }, BASE, message);
    return result;
  }finally{
    await browser.close();
  }
}

async function oneRun(attempt){
  console.log(`\n\n====== GUERRILLA ATTEMPT ${attempt} ======`);
  const {email, sid, full, fullQa, local} = await makeGuerrillaEmail();
  const password = `QaTest${Math.floor(100000+Math.random()*900000)}!`;
  console.log(`Pass: ${password}`);

  const jar = CookieJar.empty();

  // GET /agent provisional
  console.log("\n[1] GET /agent provisional...");
  await fetchWithJar(jar, `${BASE}/agent`, {headers:HTML_HEADERS, signal:AbortSignal.timeout(15000)});
  const prov = jar.get("provisional_user_id");
  console.log(` prov ${prov?.slice(0,15)}... cookies ${jar.names().join(",")}`);
  if(!prov) return null;

  // recaptcha + signup anon
  console.log("\n[2] recaptcha + anon signup...");
  const recaptcha = await mintArenaRecaptchaToken();
  console.log(` token ${recaptcha?.slice(0,20)}... len ${recaptcha?.length}`);
  let suRes = await fetchWithJar(jar, `${BASE}/nextjs-api/sign-up`, {
    method:"POST",
    headers:{...jsonHeaders(), "Content-Type":"application/json"},
    body: JSON.stringify({recaptchaToken:recaptcha, provisionalUserId:prov}),
    signal:AbortSignal.timeout(20000)
  });
  console.log(` signup ${suRes.status} ${await suRes.text().then(t=>t.slice(0,400))}`);
  if(suRes.status!==200) return null;

  // magic link
  console.log("\n[3] magic link...");
  let mlRes = await fetchWithJar(jar, `${BASE}/nextjs-api/sign-up/magic-link`, {
    method:"POST",
    headers:{...jsonHeaders(), "Content-Type":"application/json"},
    body: JSON.stringify({email, fullName:fullQa, shouldLinkHistory:false, marketingConsent:false, registeredCountryCode:"ID"}),
    signal:AbortSignal.timeout(20000)
  });
  console.log(` magic-link ${mlRes.status} ${await mlRes.text().then(t=>t.slice(0,300))}`);

  // poll guerrilla inbox
  console.log("\n[4] poll guerrilla inbox 40x...");
  let callbackUrl=null;
  for(let i=0;i<40;i++){
    await sleep(5000);
    process.stdout.write(`  [${i+1}/40] `);
    let list = await checkGuerrillaInbox(sid);
    if(list.length===0){ console.log("0 msg"); continue; }
    console.log(`${list.length} msg`);
    for(const m of list){
      // fetch full
      let content = await getGuerrillaEmailContent(sid, m.mail_id);
      let blob = `${content.mail_body||""} ${m.mail_subject||""} ${m.mail_excerpt||""}`;
      // console.log(blob.slice(0,800));
      let match = blob.match(/https:\/\/arena\.ai\/nextjs-api\/callback\/[^\s"'<>\\]+/);
      if(match){
        callbackUrl = match[0].replace(/&amp;/g,'&');
        console.log(`  ✅ callback ${callbackUrl.slice(0,100)}...`);
        break;
      }
    }
    if(callbackUrl) break;
  }
  if(!callbackUrl){ console.log("  no callback"); return null; }

  // follow callback
  console.log("\n[5] follow callback...");
  const {response:cbRes, hops} = await followRedirectsWithJar(jar, callbackUrl, {headers:HTML_HEADERS, signal:AbortSignal.timeout(20000)}, 10);
  console.log(` final ${cbRes.status}`);
  hops.forEach(h=> console.log(`  hop ${h.status} -> ${h.location?.slice(0,100)}`));
  const spHop = hops.find(h=>h.location?.includes("/auth/set-password"));
  const spToken = spHop?.location?.match(/token=([^&]+)/)?.[1];
  if(!spToken){ console.log("no sp token"); return null; }
  console.log(` sp token ${spToken.slice(0,20)}...`);

  // set-password
  console.log("\n[6] set-password...");
  let spRes = await fetchWithJar(jar, `${BASE}/nextjs-api/auth/set-password`, {
    method:"POST",
    headers:{...jsonHeaders(), "Content-Type":"application/json"},
    body: JSON.stringify({password, token:spToken}),
    signal:AbortSignal.timeout(20000)
  });
  console.log(` sp ${spRes.status} ${await spRes.text().then(t=>t.slice(0,300))}`);
  console.log(` cookies ${jar.names().join(",")}`);

  // me
  console.log("\n[7] /api/me...");
  let meRes = await fetchWithJar(jar, `${BASE}/api/me`, {headers:jsonHeaders(), signal:AbortSignal.timeout(15000)});
  console.log(` me ${meRes.status} ${await meRes.text().then(t=>t.slice(0,500))}`);

  // warmup
  await followRedirectsWithJar(jar, `${BASE}/`, {headers:HTML_HEADERS}, 6);
  await followRedirectsWithJar(jar, `${BASE}/agent`, {headers:HTML_HEADERS}, 6);
  meRes = await fetchWithJar(jar, `${BASE}/api/me`, {headers:jsonHeaders()});
  console.log(` me after ${meRes.status}`);

  const hasV10 = jar.has("arena-auth-prod-v1.0");
  const hasV11 = jar.has("arena-auth-prod-v1.1");
  console.log(` hasV10 ${hasV10} hasV11 ${hasV11}`);

  // chat via browser
  console.log("\n[8] chat via browser (real recaptcha)...");
  const cookieStr = jar.header();
  const chatRes = await chatViaBrowser(cookieStr, "halo, buat pantun tentang kopi dan koding pakai bahasa indonesia");
  console.log(` chat status ${chatRes.status} body ${chatRes.body.slice(0,800)}`);

  if(chatRes.status===200){
    try{
      const j=JSON.parse(chatRes.body);
      console.log(`\n🎉 SUKSES CHAT! ID ${j.id} URL ${BASE}/agent/${j.id}`);
      fs.writeFileSync("guerrilla-sukses.json", JSON.stringify({email, password, full, cookie:cookieStr, chatId:j.id, url:`${BASE}/agent/${j.id}`, at:new Date().toISOString()}, null,2));
      return {ok:true, email, cookie:cookieStr, chatId:j.id};
    }catch{}
  }else{
    fs.writeFileSync("guerrilla-fail.json", JSON.stringify({email, cookie:cookieStr, status:chatRes.status, body:chatRes.body.slice(0,500)}, null,2));
  }
  return {ok:false};
}

async function main(){
  for(let i=1;i<=3;i++){
    try{
      const res = await oneRun(i);
      if(res && res.ok){
        console.log("\n✅ FINAL SUCCESS");
        break;
      }
    }catch(e){
      console.log(`error ${e.stack}`);
    }
    await sleep(3000);
  }
}

main();
