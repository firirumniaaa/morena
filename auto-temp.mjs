#!/usr/bin/env node
/**
 * Auto Temp Account - 100% tanpa browser
 * Full port dari arenaTempAccount.ts
 * Alur: mail.tm -> GET /agent (provisional_user_id) -> anon sign-up -> magic-link -> poll inbox -> callback redirect chain -> set-password -> warmup -> /api/me -> create-chat
 * Output: cookie string + coba chat agent mode
 */
import fs from "fs";
import { CookieJar, fetchWithJar, followRedirectsWithJar } from "./cookieJar.mjs";
import { mintArenaRecaptchaToken } from "./recaptcha.mjs";

const BASE = "https://arena.ai";
const MAIL_TM = "https://api.mail.tm";
const BROWSER_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";
const sleep = ms => new Promise(r=>setTimeout(r,ms));

const QA_IDENTITIES = [
  { fullName: "Ari Pratama QA", local: "ari.pratama.qa" },
  { fullName: "Bima Santoso Test", local: "bima.santoso.test" },
  { fullName: "Dina Lestari QA", local: "dina.lestari.qa" },
  { fullName: "Raka Wijaya Test", local: "raka.wijaya.test" },
];
const FALLBACK_MAIL_DOMAINS = ["emalupe.com","mailto.plus","gfbzb.com"];

async function tempMailDomain(){
  try{
    const res = await fetch(`${MAIL_TM}/domains`, {signal:AbortSignal.timeout(10000)});
    if(res.ok){
      const data = await res.json();
      const active = (data["hydra:member"]??[]).filter(d=>d.isActive!==false && d.domain);
      if(active.length) return active[Math.floor(Math.random()*active.length)].domain;
    }
  }catch{}
  return FALLBACK_MAIL_DOMAINS[Math.floor(Math.random()*FALLBACK_MAIL_DOMAINS.length)];
}
function genIdentity(domain){
  const pick = QA_IDENTITIES[Math.floor(Math.random()*QA_IDENTITIES.length)];
  const stamp = Date.now().toString(36);
  return {
    fullName: pick.fullName,
    address: `${pick.local}.${stamp}@${domain}`,
    password: `TestQA!${stamp}123`
  };
}
const HTML_HEADERS = {
  "User-Agent": BROWSER_UA,
  Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
  "Accept-Language": "en-US,en;q=0.9,id;q=0.8",
  Referer: BASE+"/",
  "Upgrade-Insecure-Requests": "1",
};
function jsonHeaders(){
  return {
    "User-Agent": BROWSER_UA,
    Accept: "application/json, text/event-stream, */*",
    Origin: BASE,
    Referer: BASE+"/agent",
  };
}
async function createChatWithJar(jar, token){
  const res = await fetchWithJar(jar, `${BASE}/nextjs-api/stream/create-chat`, {
    method:"POST",
    headers:{...jsonHeaders(), "Content-Type":"application/json"},
    body: JSON.stringify({
      message:{ id:crypto.randomUUID(), role:"user", parts:[{type:"text", text:"halo tes setelah upgrade email"}] },
      timezone:"Asia/Jakarta",
      recaptchaV2Token:null,
      recaptchaV3Token:token
    }),
    signal:AbortSignal.timeout(20000)
  });
  return { status:res.status, statusText:res.statusText, body: await res.text() };
}

function scrubPreview(text){
  return text.replace(/[A-Za-z0-9_-]{40,}(?:\.[A-Za-z0-9_-]{40,}){1,}/g,"[token]").slice(0,500);
}

async function main(){
  const customMsg = process.argv[2] || null; // pesan pertama kalau mau langsung chat
  console.log("=== Arena Auto Temp Account (tanpa browser) ===\n");

  const domain = await tempMailDomain();
  console.log(`🌐 mail.tm domain: ${domain}`);
  const {fullName, address, password} = genIdentity(domain);
  console.log(`👤 identity: ${fullName} <${address}>`);
  console.log(`🔑 password: ${password}`);

  const jar = CookieJar.empty();
  const steps = {};
  const statusTexts = {};
  const finalUrls = {};

  // 1) mailbox mail.tm
  console.log("\n[1/12] Buat mailbox mail.tm...");
  try{
    const r = await fetch(`${MAIL_TM}/accounts`, {
      method:"POST",
      headers:{"Content-Type":"application/json"},
      body: JSON.stringify({address,password}),
      signal:AbortSignal.timeout(15000)
    });
    if(r.status!==201){
      console.error(`❌ mail.tm create: HTTP ${r.status} ${await r.text().then(t=>t.slice(0,500))}`);
      process.exit(1);
    }
    console.log(`   ✅ mailbox dibuat`);
  }catch(e){
    console.error(`❌ mail.tm error: ${e.message}`); process.exit(1);
  }

  // 2) GET /agent -> provisional_user_id
  console.log("\n[2/12] GET /agent untuk provisional_user_id...");
  await fetchWithJar(jar, `${BASE}/agent`, { headers:HTML_HEADERS, signal:AbortSignal.timeout(15000) });
  console.log(`   cookies: ${jar.names().join(", ")}`);
  const provisionalUserId = jar.get("provisional_user_id") ?? "";
  if(!provisionalUserId){
    console.error("❌ provisional_user_id tidak diset. Arena mungkin blokir? Coba lagi.");
    process.exit(1);
  }
  console.log(`   provisional_user_id: ${provisionalUserId.slice(0,30)}...`);

  // 3) sign-up anon
  console.log("\n[3/12] Mint recaptcha untuk sign-up...");
  let recaptchaToken = await mintArenaRecaptchaToken();
  if(!recaptchaToken){
    console.error("❌ recaptcha mint gagal untuk signup"); process.exit(1);
  }
  console.log(`   token: ${recaptchaToken.slice(0,20)}... len=${recaptchaToken.length}`);

  console.log("\n[4/12] POST /nextjs-api/sign-up (anon)...");
  const suRes = await fetchWithJar(jar, `${BASE}/nextjs-api/sign-up`, {
    method:"POST",
    headers:{...jsonHeaders(), "Content-Type":"application/json"},
    body: JSON.stringify({ recaptchaToken, provisionalUserId }),
    signal:AbortSignal.timeout(20000)
  });
  steps.signup = suRes.status;
  statusTexts.signup = suRes.statusText;
  const suBody = await suRes.text();
  console.log(`   status: ${suRes.status} ${suRes.statusText}`);
  console.log(`   body: ${scrubPreview(suBody)}`);
  console.log(`   cookies now: ${jar.names().join(", ")}`);
  if(suRes.status!==200){
    console.error("❌ signup anon gagal"); process.exit(1);
  }

  // 4) magic-link
  console.log("\n[5/12] POST /nextjs-api/sign-up/magic-link...");
  const mlRes = await fetchWithJar(jar, `${BASE}/nextjs-api/sign-up/magic-link`, {
    method:"POST",
    headers:{...jsonHeaders(), "Content-Type":"application/json"},
    body: JSON.stringify({
      email: address,
      fullName,
      shouldLinkHistory: false,
      marketingConsent: false,
      registeredCountryCode: "US",
    }),
    signal:AbortSignal.timeout(20000)
  });
  console.log(`   status: ${mlRes.status}`);
  console.log(`   body: ${scrubPreview(await mlRes.clone().text().catch(()=> ""))}`);
  console.log(`   cookies: ${jar.names().join(", ")}`);

  // 5) mail token
  console.log("\n[6/12] Ambil token mail.tm + poll inbox...");
  let mailToken="";
  try{
    const tRes = await fetch(`${MAIL_TM}/token`, {
      method:"POST",
      headers:{"Content-Type":"application/json"},
      body: JSON.stringify({address,password}),
      signal:AbortSignal.timeout(15000)
    });
    mailToken = (await tRes.json()).token ?? "";
  }catch{}

  let callbackUrl="";
  for(let i=0;i<12 && !callbackUrl;i++){
    console.log(`   polling inbox attempt ${i+1}/12...`);
    await sleep(5000);
    try{
      const mRes = await fetch(`${MAIL_TM}/messages`, {
        headers:{ Authorization:`Bearer ${mailToken}` },
        signal:AbortSignal.timeout(15000)
      });
      if(!mRes.ok) continue;
      const members = (await mRes.json())["hydra:member"] ?? [];
      console.log(`      ${members.length} messages`);
      for(const m of members){
        const dRes = await fetch(`${MAIL_TM}/messages/${m.id}`, {
          headers:{ Authorization:`Bearer ${mailToken}` },
          signal:AbortSignal.timeout(15000)
        });
        const detail = await dRes.json();
        const text = detail.text || detail.html || "";
        const match = text.match(/https:\/\/arena\.ai\/nextjs-api\/callback\/[^\s"'<>]+/);
        if(match){
          callbackUrl = match[0];
          console.log(`   ✅ callbackUrl ditemukan: ${callbackUrl.slice(0,80)}...`);
          break;
        }
      }
    }catch(e){
      console.log(`      poll error: ${e.message}`);
    }
  }
  if(!callbackUrl){
    console.error("❌ Email verifikasi gak datang / link callback gak ketemu (12x poll)");
    console.error("   Coba ganti domain mail.tm atau cek mail.tm lagi");
    process.exit(1);
  }

  // 6) callback redirect chain
  console.log("\n[7/12] Follow callback redirect chain (manual)...");
  const {response:cbRes, hops} = await followRedirectsWithJar(jar, callbackUrl, { headers:HTML_HEADERS, signal:AbortSignal.timeout(20000) }, 8);
  console.log(`   hops:`, hops.map(h=>`${h.status} -> ${h.location?.slice(0,60)}`).join(" | "));
  console.log(`   final status: ${cbRes.status}`);
  console.log(`   cookies: ${jar.names().join(", ")}`);
  const setPasswordHop = hops.find(h=>h.location?.includes("/auth/set-password"));
  const setPasswordToken = setPasswordHop?.location?.match(/token=([^&]+)/)?.[1] ?? "";
  if(!setPasswordToken){
    console.error(`❌ callback tanpa hop set-password (final HTTP ${cbRes.status})`);
    console.error("   hops detail:", JSON.stringify(hops,null,2));
    process.exit(1);
  }
  console.log(`   setPasswordToken: ${setPasswordToken.slice(0,30)}...`);

  // 7) set-password
  console.log("\n[8/12] POST /nextjs-api/auth/set-password...");
  const spRes = await fetchWithJar(jar, `${BASE}/nextjs-api/auth/set-password`, {
    method:"POST",
    headers:{...jsonHeaders(), "Content-Type":"application/json"},
    body: JSON.stringify({ password, token: setPasswordToken }),
    signal:AbortSignal.timeout(20000)
  });
  steps.setPassword = spRes.status;
  console.log(`   status: ${spRes.status} ${spRes.statusText}`);
  console.log(`   body: ${scrubPreview(await spRes.text())}`);
  console.log(`   cookies: ${jar.names().join(", ")}`);

  // 8) /api/me before warmup
  console.log("\n[9/12] GET /api/me (before warmup)...");
  const meRes = await fetchWithJar(jar, `${BASE}/api/me`, { headers:jsonHeaders(), signal:AbortSignal.timeout(15000) });
  steps.meBeforeWarmup = meRes.status;
  console.log(`   status: ${meRes.status}`);
  console.log(`   body: ${scrubPreview(await meRes.text())}`);

  // 9) warmup GET / and GET /agent
  console.log("\n[10/12] Warmup GET / + GET /agent...");
  const homeWarm = await followRedirectsWithJar(jar, `${BASE}/`, { headers:HTML_HEADERS, signal:AbortSignal.timeout(20000) }, 6);
  steps.homeWarmup = homeWarm.response.status;
  finalUrls.home = homeWarm.finalUrl;
  console.log(`   home: ${homeWarm.response.status} -> ${homeWarm.finalUrl}`);

  const agentWarm = await followRedirectsWithJar(jar, `${BASE}/agent`, { headers:HTML_HEADERS, signal:AbortSignal.timeout(20000) }, 6);
  steps.agentWarmup = agentWarm.response.status;
  finalUrls.agent = agentWarm.finalUrl;
  console.log(`   agent: ${agentWarm.response.status} -> ${agentWarm.finalUrl}`);
  console.log(`   cookies after warmup: ${jar.names().join(", ")}`);

  // 10) /api/me after warmup
  console.log("\n[11/12] GET /api/me (after warmup)...");
  const meAfter = await fetchWithJar(jar, `${BASE}/api/me`, { headers:jsonHeaders(), signal:AbortSignal.timeout(15000) });
  steps.meAfterWarmup = meAfter.status;
  const meAfterBody = await meAfter.text();
  console.log(`   status: ${meAfter.status}`);
  console.log(`   body: ${scrubPreview(meAfterBody)}`);

  // 11) create-chat test
  console.log("\n[12/12] Test create-chat (null token) -> (with token)...");
  const chatNull = await createChatWithJar(jar, null);
  steps.chatAuthNull = chatNull.status;
  console.log(`   null token: ${chatNull.status} ${scrubPreview(chatNull.body)}`);

  let chatReal = null;
  const freshToken = await mintArenaRecaptchaToken();
  console.log(`   fresh recaptcha token: ${freshToken ? freshToken.slice(0,20)+"..." : "null"}`);
  if(freshToken){
    chatReal = await createChatWithJar(jar, freshToken);
    steps.chatAuth = chatReal.status;
    console.log(`   with token: ${chatReal.status} ${scrubPreview(chatReal.body)}`);
  }else{
    steps.chatAuth = chatNull.status;
  }

  // Final check
  const hasV10 = jar.has("arena-auth-prod-v1.0");
  const hasV11 = jar.has("arena-auth-prod-v1.1");
  const ok = (steps.chatAuth === 200 || steps.chatAuth === 201) && hasV10 && hasV11;

  console.log("\n=== RINGKASAN ===");
  console.log(JSON.stringify({ steps, hasV10, hasV11, finalUrls, address, ok }, null,2));
  console.log(`\nCookie jar header (jangan share sembarangan):`);
  console.log(jar.header().slice(0,200)+"...");
  console.log(`\nCookie names: ${jar.names().join(", ")}`);

  // Simpan ke file
  fs.writeFileSync("auto-temp-result.json", JSON.stringify({
    ok, address, password, fullName,
    cookie: jar.header(),
    cookieNames: jar.names(),
    steps,
    finalUrls,
    at: new Date().toISOString()
  }, null,2));
  fs.writeFileSync(".env.auto", `ARENA_COOKIE="${jar.header()}"\n`);
  console.log("\n💾 Disimpan ke auto-temp-result.json dan .env.auto");

  if(!ok){
    console.log("\n❌ Akun belum siap chat. Kemungkinan:");
    console.log(" - chatAuth 401 = auth gagal (cookie kurang)");
    console.log(" - chatAuth 400/403 = auth OK tapi recaptcha/bot check gagal (coba fresh token manual)");
    console.log(" - meAfterWarmup bukan 200 = sesi belum valid");
    console.log(" Cek steps di atas");
    process.exit(1);
  }

  console.log("\n✅ Akun temp SIAP! Sekarang coba chat agent mode beneran...");

  // Coba chat beneran dengan pesan custom atau default
  const message = customMsg || "halo, buat puisi singkat tentang koding pakai bahasa indonesia";
  console.log(`\n🚀 Kirim chat: "${message}"`);

  // fresh token lagi untuk chat final
  let finalToken = await mintArenaRecaptchaToken();
  if(!finalToken){
    console.log("⚠️ gagal mint token fresh, coba pakai token null dulu");
  }

  const payload = {
    message:{ id:crypto.randomUUID(), role:"user", parts:[{type:"text", text:message}] },
    timezone:"Asia/Jakarta",
    recaptchaV2Token:null,
    recaptchaV3Token: finalToken
  };

  const chatRes = await fetch(`${BASE}/nextjs-api/stream/create-chat`, {
    method:"POST",
    headers:{
      "User-Agent": BROWSER_UA,
      Accept:"application/json",
      Origin:BASE,
      Referer:BASE+"/agent",
      "Content-Type":"application/json",
      Cookie: jar.header()
    },
    body: JSON.stringify(payload),
    signal:AbortSignal.timeout(20000)
  });
  const chatText = await chatRes.text();
  console.log(`\nStatus create-chat final: ${chatRes.status}`);
  console.log(`Body: ${chatText.slice(0,800)}`);

  if(chatRes.status===200){
    try{
      const j = JSON.parse(chatText);
      if(j.id){
        console.log(`\n🎉 CHAT BERHASIL!`);
        console.log(`Session ID: ${j.id}`);
        console.log(`URL: ${BASE}/agent/${j.id}`);
        console.log(`\nBuka URL di browser untuk lihat jawaban streaming.`);
        fs.writeFileSync("last-session.json", JSON.stringify({id:j.id, url:`${BASE}/agent/${j.id}`, message, at:new Date().toISOString()}, null,2));
      }
    }catch{}
  }else{
    console.log("\n❌ create-chat final gagal. Kalau 403 recaptcha, coba ambil token manual via bookmarklet di arena.ai/agent");
    console.log("   Dan jalanin: node arena-cli.mjs chat --cookie \"$(cat .env.auto)\" --message \"halo\" --token \"MANUAL\"");
  }
}

main();
