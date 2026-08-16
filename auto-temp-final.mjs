#!/usr/bin/env node
/**
 * Auto Temp Arena - nama asli + angka tanpa titik
 * contoh: budisantoso4821@emalupe.com
 */
import fs from "fs";
import { CookieJar, fetchWithJar, followRedirectsWithJar } from "./cookieJar.mjs";
import { mintArenaRecaptchaToken } from "./recaptcha.mjs";

const BASE = "https://arena.ai";
const MAIL_TM = "https://api.mail.tm";
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";
const sleep = ms => new Promise(r=>setTimeout(r,ms));

// Nama asli Indonesia + angka, TANPA TITIK di local part
const NAMES = [
  "Ari Pratama", "Budi Santoso", "Siti Rahayu", "Raka Wijaya", "Dina Lestari",
  "Agus Saputra", "Lina Marlina", "Joko Widodo", "Rina Susanti", "Dedi Hermawan",
  "Anita Sari", "Fajar Nugroho", "Maya Kusuma", "Eko Prasetyo", "Dewi Anggraini",
  "Bayu Setiawan", "Putri Andini", "Hendra Gunawan", "Wati Suharti", "Yudi Pratama"
];

function makeEmail() {
  const full = NAMES[Math.floor(Math.random()*NAMES.length)];
  const local = full.toLowerCase().replace(/\s+/g,'').replace(/[^a-z0-9]/g,'') + Math.floor(1000+Math.random()*90000);
  return { fullName: full, local, fullNameQa: full+" QA" };
}

async function getMailDomain(){
  try{
    const r=await fetch(`${MAIL_TM}/domains`, {signal:AbortSignal.timeout(10000)});
    const j=await r.json();
    const active=(j["hydra:member"]||[]).filter(d=>d.isActive);
    if(active.length) return active[0].domain;
  }catch{}
  return "emalupe.com";
}

const HTML_HEADERS = {
  "User-Agent": UA,
  Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
  "Accept-Language": "en-US,en;q=0.9,id;q=0.8",
  Referer: BASE+"/",
  "Upgrade-Insecure-Requests":"1",
};
function jsonHeaders(){
  return {"User-Agent":UA, Accept:"application/json, text/event-stream, */*", Origin:BASE, Referer:BASE+"/agent"};
}

async function attemptChat(jar, message="halo tes auto temp final"){
  // fresh token
  const token = await mintArenaRecaptchaToken();
  console.log(`  recaptcha token ${token? token.slice(0,15)+"... len="+token.length : "null"}`);
  const res = await fetch(`${BASE}/nextjs-api/stream/create-chat`, {
    method:"POST",
    headers:{
      "User-Agent":UA,
      Accept:"application/json",
      Origin:BASE,
      Referer:BASE+"/agent",
      "Content-Type":"application/json",
      Cookie: jar.header()
    },
    body: JSON.stringify({
      message:{id:crypto.randomUUID(), role:"user", parts:[{type:"text", text:message}]},
      timezone:"Asia/Jakarta",
      recaptchaV2Token:null,
      recaptchaV3Token: token
    }),
    signal:AbortSignal.timeout(20000)
  });
  const txt = await res.text();
  console.log(`  chat status ${res.status} body ${txt.slice(0,600)}`);
  if(res.status===200){
    try{
      const j=JSON.parse(txt);
      if(j.id) return {ok:true, id:j.id, url:`${BASE}/agent/${j.id}`, body:txt};
    }catch{}
  }
  return {ok:false, status:res.status, body:txt, token};
}

async function oneRun(iter){
  const domain = await getMailDomain();
  const {fullName, local, fullNameQa} = makeEmail();
  const address = `${local}@${domain}`;
  const password = `QaTest${Math.floor(100000+Math.random()*900000)}!`;
  console.log(`\n=== ATTEMPT ${iter} ===`);
  console.log(`Domain: ${domain}`);
  console.log(`Nama: ${fullName} (${fullNameQa})`);
  console.log(`Email: ${address} (tanpa titik, pendek)`);
  console.log(`Pass: ${password}`);

  const jar = CookieJar.empty();

  // 1. buat mailbox
  console.log("\n[1] Buat mailbox mail.tm...");
  let r = await fetch(`${MAIL_TM}/accounts`, {
    method:"POST",
    headers:{"Content-Type":"application/json"},
    body: JSON.stringify({address,password}),
    signal:AbortSignal.timeout(15000)
  });
  let txt = await r.text();
  if(r.status!==201){
    console.log(`  gagal ${r.status} ${txt.slice(0,400)}`);
    // coba password tanpa simbol
    const pass2 = `QaTest${Math.floor(100000+Math.random()*900000)}`;
    console.log(`  retry pass simple ${pass2}`);
    r = await fetch(`${MAIL_TM}/accounts`, {
      method:"POST",
      headers:{"Content-Type":"application/json"},
      body: JSON.stringify({address,password:pass2}),
      signal:AbortSignal.timeout(15000)
    });
    txt = await r.text();
    if(r.status!==201){
      console.log(`  masih gagal ${r.status} ${txt.slice(0,400)}`);
      return null;
    }
    // pakai pass2
    console.log(`  ok dengan pass simple`);
    // update password var via closure hack
    // simpan di object
    globalThis._lastPass = pass2;
  }else{
    globalThis._lastPass = password;
    console.log("  mailbox ok");
  }
  const realPass = globalThis._lastPass;

  // 2. GET /agent provisional
  console.log("\n[2] GET /agent ambil provisional_user_id...");
  await fetchWithJar(jar, `${BASE}/agent`, {headers:HTML_HEADERS, signal:AbortSignal.timeout(15000)});
  const prov = jar.get("provisional_user_id");
  console.log(`  provisional: ${prov?.slice(0,15)}... cookies: ${jar.names().join(",")}`);
  if(!prov){ console.log("  gagal dapet provisional"); return null; }

  // 3. recaptcha + anon signup
  console.log("\n[3] Mint recaptcha + anon signup...");
  const recaptcha = await mintArenaRecaptchaToken();
  console.log(`  token ${recaptcha?.slice(0,20)}...`);
  if(!recaptcha){ console.log("  recaptcha gagal"); return null; }

  let suRes = await fetchWithJar(jar, `${BASE}/nextjs-api/sign-up`, {
    method:"POST",
    headers:{...jsonHeaders(), "Content-Type":"application/json"},
    body: JSON.stringify({recaptchaToken: recaptcha, provisionalUserId: prov}),
    signal:AbortSignal.timeout(20000)
  });
  let suTxt = await suRes.text();
  console.log(`  signup ${suRes.status} ${suTxt.slice(0,400)}`);
  if(suRes.status!==200) return null;
  console.log(`  cookies after signup: ${jar.names().join(",")}`);

  // 4. magic link
  console.log("\n[4] Kirim magic link...");
  let mlRes = await fetchWithJar(jar, `${BASE}/nextjs-api/sign-up/magic-link`, {
    method:"POST",
    headers:{...jsonHeaders(), "Content-Type":"application/json"},
    body: JSON.stringify({
      email: address,
      fullName: fullNameQa,
      shouldLinkHistory: false,
      marketingConsent: false,
      registeredCountryCode: "ID"
    }),
    signal:AbortSignal.timeout(20000)
  });
  console.log(`  magic-link ${mlRes.status} ${await mlRes.text().then(t=>t.slice(0,300))}`);

  // 5. ambil mail token
  console.log("\n[5] Ambil mail.tm token...");
  let mailToken=null;
  for(let i=0;i<3;i++){
    try{
      const tRes = await fetch(`${MAIL_TM}/token`, {
        method:"POST",
        headers:{"Content-Type":"application/json"},
        body: JSON.stringify({address,password:realPass}),
        signal:AbortSignal.timeout(10000)
      });
      const j = await tRes.json();
      if(j.token){ mailToken=j.token; break; }
    }catch(e){ console.log(`  token attempt ${i} err ${e.message}`); await sleep(2000); }
  }
  if(!mailToken){ console.log("  mail token gagal"); return null; }
  console.log("  mail token ok");

  // 6. poll inbox 40x
  console.log("\n[6] Poll inbox (max 40x 6 detik = 4 menit)...");
  let callbackUrl=null;
  for(let i=0;i<40;i++){
    await sleep(6000);
    process.stdout.write(`  [${i+1}/40] cek... `);
    try{
      const mRes = await fetch(`${MAIL_TM}/messages?page=1`, {
        headers:{Authorization:`Bearer ${mailToken}`},
        signal:AbortSignal.timeout(15000)
      });
      if(!mRes.ok){ console.log(`http ${mRes.status}`); continue; }
      const data = await mRes.json();
      const members = data["hydra:member"]||[];
      if(members.length===0){ console.log("0 msg"); continue; }
      console.log(`${members.length} msg`);
      // urut terbaru
      for(const m of members){
        const dRes = await fetch(`${MAIL_TM}/messages/${m.id}`, {
          headers:{Authorization:`Bearer ${mailToken}`},
          signal:AbortSignal.timeout(15000)
        });
        const detail = await dRes.json();
        const blob = `${detail.text||""} ${detail.html||""} ${detail.subject||""}`;
        // console.log(blob.slice(0,500));
        const match = blob.match(/https:\/\/arena\.ai\/nextjs-api\/callback\/[^\s"'<>\\]+/);
        if(match){
          callbackUrl = match[0].replace(/&amp;/g,'&').replace(/\\u0026/g,'&');
          console.log(`  ✅ KETEMU CALLBACK: ${callbackUrl.slice(0,100)}...`);
          break;
        }
      }
      if(callbackUrl) break;
    }catch(e){
      console.log(`err ${e.message}`);
    }
  }
  if(!callbackUrl){
    console.log("  ❌ callback gak ketemu setelah 40 poll");
    return null;
  }

  // 7. follow callback
  console.log("\n[7] Follow callback redirect chain...");
  const {response:cbRes, hops} = await followRedirectsWithJar(jar, callbackUrl, {headers:HTML_HEADERS, signal:AbortSignal.timeout(20000)}, 10);
  console.log(`  final status ${cbRes.status}`);
  hops.forEach(h=> console.log(`   hop ${h.hop} ${h.status} -> ${h.location?.slice(0,120)}`));
  console.log(`  cookies: ${jar.names().join(",")}`);

  const spHop = hops.find(h=>h.location?.includes("/auth/set-password"));
  const spToken = spHop?.location?.match(/token=([^&]+)/)?.[1];
  if(!spToken){
    console.log("  ❌ tidak ada set-password token");
    return null;
  }
  console.log(`  set-password token ${spToken.slice(0,20)}...`);

  // 8. set-password
  console.log("\n[8] Set password di arena...");
  const spRes = await fetchWithJar(jar, `${BASE}/nextjs-api/auth/set-password`, {
    method:"POST",
    headers:{...jsonHeaders(), "Content-Type":"application/json"},
    body: JSON.stringify({password: realPass, token: spToken}),
    signal:AbortSignal.timeout(20000)
  });
  console.log(`  set-password ${spRes.status} ${await spRes.text().then(t=>t.slice(0,400))}`);
  console.log(`  cookies: ${jar.names().join(",")}`);

  // 9. me before warmup
  console.log("\n[9] /api/me before warmup...");
  let meRes = await fetchWithJar(jar, `${BASE}/api/me`, {headers:jsonHeaders(), signal:AbortSignal.timeout(15000)});
  console.log(`  me ${meRes.status} ${await meRes.text().then(t=>t.slice(0,500))}`);

  // 10. warmup
  console.log("\n[10] Warmup GET / & /agent...");
  const homeWarm = await followRedirectsWithJar(jar, `${BASE}/`, {headers:HTML_HEADERS}, 6);
  console.log(`  home ${homeWarm.response.status} -> ${homeWarm.finalUrl}`);
  const agentWarm = await followRedirectsWithJar(jar, `${BASE}/agent`, {headers:HTML_HEADERS}, 6);
  console.log(`  agent ${agentWarm.response.status} -> ${agentWarm.finalUrl}`);
  console.log(`  cookies final: ${jar.names().join(",")}`);

  // 11. me after
  console.log("\n[11] /api/me after warmup...");
  meRes = await fetchWithJar(jar, `${BASE}/api/me`, {headers:jsonHeaders(), signal:AbortSignal.timeout(15000)});
  const meBody = await meRes.text();
  console.log(`  me ${meRes.status} ${meBody.slice(0,600)}`);

  const hasV10 = jar.has("arena-auth-prod-v1.0");
  const hasV11 = jar.has("arena-auth-prod-v1.1");
  console.log(`  hasV10 ${hasV10} hasV11 ${hasV11}`);

  // 12. test chat null then with token
  console.log("\n[12] Test chat null token...");
  let nullRes = await fetch(`${BASE}/nextjs-api/stream/create-chat`, {
    method:"POST",
    headers:{
      "User-Agent":UA,
      Accept:"application/json",
      Origin:BASE,
      Referer:BASE+"/agent",
      "Content-Type":"application/json",
      Cookie: jar.header()
    },
    body: JSON.stringify({
      message:{id:crypto.randomUUID(), role:"user", parts:[{type:"text", text:"halo"}]},
      timezone:"Asia/Jakarta",
      recaptchaV2Token:null,
      recaptchaV3Token:null
    }),
    signal:AbortSignal.timeout(20000)
  });
  console.log(`  null token chat ${nullRes.status} ${await nullRes.text().then(t=>t.slice(0,400))}`);

  // kalau null token 401 -> auth gagal, 400/403 -> auth ok tinggal recaptcha
  if(nullRes.status===401){
    console.log("  ❌ auth masih 401, cookie belum valid");
    return {jar, address, password:realPass, fullName, hasV10, hasV11, ok:false};
  }

  console.log("\n[13] Chat beneran dengan token fresh...");
  const chatResult = await attemptChat(jar, "halo, buat pantun singkat tentang ngoding pakai bahasa indonesia");
  
  const result = {
    ok: chatResult.ok,
    address,
    password: realPass,
    fullName,
    cookie: jar.header(),
    cookieNames: jar.names(),
    chat: chatResult,
    me: meBody.slice(0,600)
  };
  
  fs.writeFileSync("auto-temp-final.json", JSON.stringify(result,null,2));
  fs.writeFileSync(".env.auto.final", `ARENA_COOKIE="${jar.header()}"\nADDRESS=${address}\n`);

  if(chatResult.ok){
    console.log(`\n🎉 SUKSES! Chat ID ${chatResult.id} URL ${chatResult.url}`);
  }else{
    console.log(`\n⚠️ Chat gagal status ${chatResult.status}, tapi cookie mungkin sudah valid`);
  }

  return result;
}

async function main(){
  const msg = process.argv[2] || "halo, buat puisi tentang kopi";
  for(let i=1;i<=5;i++){
    try{
      const res = await oneRun(i);
      if(res && res.ok){
        console.log("\n\n=== FINAL SUCCESS ===");
        console.log(`Email: ${res.address}`);
        console.log(`Chat URL: ${res.chat.url}`);
        // coba chat lagi dengan pesan user
        console.log(`\nCoba kirim pesan custom: "${msg}"`);
        const jar = new CookieJar();
        // rebuild jar from cookie string
        for(const part of res.cookie.split(";")){
          const eq=part.indexOf("=");
          if(eq>0) jar.set(part.slice(0,eq).trim(), part.slice(eq+1).trim());
        }
        const finalChat = await attemptChat(jar, msg);
        if(finalChat.ok){
          console.log(`\n✅ CHAT CUSTOM BERHASIL! ${finalChat.url}`);
          fs.writeFileSync("last-session-final.json", JSON.stringify({customMsg:msg, id:finalChat.id, url:finalChat.url, at:new Date().toISOString()}, null,2));
        }
        break;
      }
    }catch(e){
      console.log(`Attempt ${i} error ${e.stack}`);
    }
    console.log("\nRetrying 5 detik...");
    await sleep(5000);
  }
}

main();
