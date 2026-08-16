#!/usr/bin/env node
import { CookieJar, fetchWithJar, followRedirectsWithJar } from "./cookieJar.mjs";
import { mintArenaRecaptchaToken } from "./recaptcha.mjs";

const BASE="https://arena.ai";
const MAIL_TM="https://api.mail.tm";
const UA="Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";
const sleep=ms=>new Promise(r=>setTimeout(r,ms));

async function tempDomain(){
  try{
    const res=await fetch(`${MAIL_TM}/domains`);
    if(res.ok){
      const data=await res.json();
      const active=(data["hydra:member"]??[]).filter(d=>d.isActive!==false&&d.domain);
      if(active.length) return active[0].domain;
    }
  }catch{}
  return "emalupe.com";
}
const names=[{fullName:"Ari Pratama QA",local:"ari.pratama.qa"}];
function genIdentity(domain){
  const pick=names[0];
  const stamp=Date.now().toString(36)+Math.random().toString(36).slice(2,5);
  return {fullName:pick.fullName, address:`${pick.local}.${stamp}@${domain}`, password:`TestQA!${stamp}123`};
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
async function createChatWithJar(jar, token){
  const res=await fetchWithJar(jar, `${BASE}/nextjs-api/stream/create-chat`, {
    method:"POST",
    headers:{...jsonHeaders(), "Content-Type":"application/json"},
    body:JSON.stringify({
      message:{id:crypto.randomUUID(), role:"user", parts:[{type:"text", text:"halo tes"}]},
      timezone:"Asia/Jakarta",
      recaptchaV2Token:null,
      recaptchaV3Token:token
    }),
    signal:AbortSignal.timeout(20000)
  });
  return {status:res.status, body:await res.text()};
}

async function tryOne(){
  const domain=await tempDomain();
  const {fullName, address, password}=genIdentity(domain);
  console.log(`\n👤 ${fullName} <${address}> domain ${domain}`);
  const jar=CookieJar.empty();

  // mailbox
  const r1=await fetch(`${MAIL_TM}/accounts`, {method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({address,password}), signal:AbortSignal.timeout(15000)});
  if(r1.status!==201){ console.log("mail create fail",await r1.text()); return null; }
  console.log("mailbox ok");

  // GET /agent
  await fetchWithJar(jar, `${BASE}/agent`, {headers:HTML_HEADERS, signal:AbortSignal.timeout(15000)});
  const prov=jar.get("provisional_user_id");
  console.log(`prov ${prov?.slice(0,10)}... cookies ${jar.names().join(",")}`);
  if(!prov) return null;

  const recaptcha=await mintArenaRecaptchaToken();
  console.log(`recaptcha ${recaptcha?.slice(0,20)}...`);
  const suRes=await fetchWithJar(jar, `${BASE}/nextjs-api/sign-up`, {method:"POST", headers:{...jsonHeaders(), "Content-Type":"application/json"}, body:JSON.stringify({recaptchaToken:recaptcha, provisionalUserId:prov}), signal:AbortSignal.timeout(20000)});
  console.log(`signup ${suRes.status}`);
  if(suRes.status!==200){ console.log(await suRes.text().then(t=>t.slice(0,500))); return null; }

  const mlRes=await fetchWithJar(jar, `${BASE}/nextjs-api/sign-up/magic-link`, {method:"POST", headers:{...jsonHeaders(), "Content-Type":"application/json"}, body:JSON.stringify({email:address, fullName, shouldLinkHistory:false, marketingConsent:false, registeredCountryCode:"US"}), signal:AbortSignal.timeout(20000)});
  console.log(`magic-link ${mlRes.status} ${await mlRes.text().then(t=>t.slice(0,300))}`);

  const tRes=await fetch(`${MAIL_TM}/token`, {method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({address,password})});
  const mailToken=(await tRes.json()).token;
  console.log(`mail token ${mailToken? "ok":"fail"}`);

  // poll 30 times
  for(let i=0;i<30;i++){
    await sleep(6000);
    console.log(`poll ${i+1}/30...`);
    try{
      const mRes=await fetch(`${MAIL_TM}/messages?page=1`, {headers:{Authorization:`Bearer ${mailToken}`}, signal:AbortSignal.timeout(15000)});
      const j=await mRes.json();
      const members=j["hydra:member"]??[];
      if(members.length===0){ console.log("  0 msgs"); continue; }
      console.log(`  ${members.length} msgs, last subject: ${members[0].subject}`);
      for(const m of members){
        const dRes=await fetch(`${MAIL_TM}/messages/${m.id}`, {headers:{Authorization:`Bearer ${mailToken}`}, signal:AbortSignal.timeout(15000)});
        const detail=await dRes.json();
        const blob = `${detail.text||""} ${detail.html||""} ${JSON.stringify(detail)}`;
        // console.log(blob.slice(0,1000));
        const match=blob.match(/https:\/\/arena\.ai\/nextjs-api\/callback\/[^\s"'<>\\]+/);
        if(match){
          console.log(`  ✅ callback found: ${match[0].slice(0,80)}...`);
          return {jar, callbackUrl:match[0], address, password, fullName};
        }
        // also check intro
        if(detail.intro) console.log(`  intro: ${detail.intro.slice(0,100)}`);
      }
    }catch(e){ console.log(`  err ${e.message}`); }
  }
  console.log("  fail no callback");
  return null;
}

async function completeFlow(data){
  const {jar, callbackUrl, address, password, fullName}=data;
  console.log("\n=== CALLBACK ===");
  const {response:cbRes, hops}=await followRedirectsWithJar(jar, callbackUrl, {headers:HTML_HEADERS, signal:AbortSignal.timeout(20000)}, 8);
  console.log("hops", hops.map(h=>`${h.status} -> ${h.location?.slice(0,80)}`).join("\n"));
  const spHop=hops.find(h=>h.location?.includes("/auth/set-password"));
  const token=spHop?.location?.match(/token=([^&]+)/)?.[1];
  console.log(`sp token ${token?.slice(0,20)}...`);
  if(!token) return false;

  const spRes=await fetchWithJar(jar, `${BASE}/nextjs-api/auth/set-password`, {method:"POST", headers:{...jsonHeaders(), "Content-Type":"application/json"}, body:JSON.stringify({password, token}), signal:AbortSignal.timeout(20000)});
  console.log(`set-password ${spRes.status} ${await spRes.text().then(t=>t.slice(0,300))}`);

  const me1=await fetchWithJar(jar, `${BASE}/api/me`, {headers:jsonHeaders(), signal:AbortSignal.timeout(15000)});
  console.log(`me before ${me1.status} ${await me1.text().then(t=>t.slice(0,400))}`);

  const home=await followRedirectsWithJar(jar, `${BASE}/`, {headers:HTML_HEADERS}, 6);
  console.log(`home warm ${home.response.status}`);
  const agent=await followRedirectsWithJar(jar, `${BASE}/agent`, {headers:HTML_HEADERS},6);
  console.log(`agent warm ${agent.response.status}`);

  const me2=await fetchWithJar(jar, `${BASE}/api/me`, {headers:jsonHeaders(), signal:AbortSignal.timeout(15000)});
  const me2Body=await me2.text();
  console.log(`me after ${me2.status} ${me2Body.slice(0,500)}`);

  const hasV10=jar.has("arena-auth-prod-v1.0");
  const hasV11=jar.has("arena-auth-prod-v1.1");
  console.log(`hasV10 ${hasV10} hasV11 ${hasV11} cookies ${jar.names().join(",")}`);

  // try chat
  const recaptcha=await mintArenaRecaptchaToken();
  const chat=await createChatWithJar(jar, recaptcha);
  console.log(`chat test ${chat.status} ${chat.body.slice(0,500)}`);

  if(chat.status===200){
    try{
      const j=JSON.parse(chat.body);
      console.log(`\n✅ CHAT OK! session ${j.id} https://arena.ai/agent/${j.id}`);
      // save
      await import("fs").then(fs=>fs.writeFileSync("auto-temp-result.json", JSON.stringify({
        ok:true, address, password, cookie:jar.header(), cookieNames:jar.names(), chatId:j.id, url:`${BASE}/agent/${j.id}`
      },null,2)));
      return true;
    }catch{}
  }
  // also try null token to see auth status
  const chatNull=await createChatWithJar(jar, null);
  console.log(`chat null ${chatNull.status} ${chatNull.body.slice(0,300)}`);
  return false;
}

async function main(){
  for(let attempt=1; attempt<=3; attempt++){
    console.log(`\n\n====== ATTEMPT ${attempt}/3 ======`);
    const data=await tryOne();
    if(!data){ console.log("tryOne fail, next attempt"); continue; }
    const ok=await completeFlow(data);
    if(ok){ console.log("\n🎉 SUCCESS"); return; }
  }
  console.log("\n❌ All attempts failed");
}
main();
