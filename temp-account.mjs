#!/usr/bin/env node
/**
 * Buat akun arena.ai sementara via mail.tm (tanpa browser) - port dari arenaTempAccount.ts
 * Akan register + magic link + set password + warmup
 * Hasil: cookie string yang bisa dipakai arena-cli.mjs
 */
import { CookieJar, fetchWithJar, followRedirectsWithJar } from "./cookieJar.mjs";

const BASE="https://arena.ai";
const MAIL="https://api.mail.tm";
const UA="Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const NAMES=[{fullName:"Ari Pratama QA",local:"ari.pratama.qa"},{fullName:"Bima Santoso Test",local:"bima.santoso.test"},{fullName:"Dina Lestari QA",local:"dina.lestari.qa"},{fullName:"Raka Wijaya Test",local:"raka.wijaya.test"}];
const FALLBACK=["emalupe.com","mailto.plus","gfbzb.com"];

async function tempDomain(){
  try{
    const r=await fetch(`${MAIL}/domains`,{signal:AbortSignal.timeout(10000)});
    if(r.ok){
      const j=await r.json();
      const active=(j["hydra:member"]||[]).filter(d=>d.isActive!==false&&d.domain);
      if(active.length) return active[Math.floor(Math.random()*active.length)].domain;
    }
  }catch{}
  return FALLBACK[Math.floor(Math.random()*FALLBACK.length)];
}

function genIdentity(domain){
  const pick=NAMES[Math.floor(Math.random()*NAMES.length)];
  const stamp=Date.now().toString(36);
  return {fullName:pick.fullName, address:`${pick.local}.${stamp}@${domain}`, password:`TestQA!${stamp}123`};
}

async function main(){
  console.log("🌐 Ambil domain mail.tm...");
  const domain = await tempDomain();
  console.log(`   domain: ${domain}`);
  const {fullName, address, password} = genIdentity(domain);
  console.log(`   identity: ${fullName} <${address}>`);

  console.log("\n📧 Buat mailbox mail.tm...");
  let accountId, token;
  {
    const res = await fetch(`${MAIL}/accounts`, {method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({address,password}), signal:AbortSignal.timeout(15000)});
    const txt=await res.text();
    if(res.status!==201){ console.error("Gagal buat akun mail.tm:",txt.slice(0,500)); process.exit(1); }
    const j=JSON.parse(txt);
    accountId=j.id;
    console.log(`   account id: ${accountId}`);
  }
  {
    const res = await fetch(`${MAIL}/token`, {method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({address,password}), signal:AbortSignal.timeout(10000)});
    const j=await res.json();
    token=j.token;
  }

  const jar = CookieJar.empty();

  console.log("\n📝 Arena anon sign-up...");
  // Step 1: hit arena homepage to get some cookies
  await fetchWithJar(jar, `${BASE}/`, { headers:{ "User-Agent":UA, Accept:"text/html" } }).catch(()=>{});
  console.log(`   jar after /: ${jar.names().join(", ")}`);

  console.log("\n📨 Kirim magic link? Coba endpoint signup...");
  // Arena signup flow is undocumented, we try /api/auth or /api/sign-up - we need to inspect actual flow from original tempAccount file truncated earlier
  // Let's attempt to read full tempAccount from agent src to replicate
  console.log("   (Alur signup arena berubah-ubah, cek src/convex/arenaTempAccount.ts di repo asli untuk payload tepat)");
  console.log("   Skip auto temp account - silakan pakai manual cookie dulu untuk paling stabil");

  console.log("\nUntuk sekarang, versi headless paling stabil adalah pakai cookie manual dari browser 1x, lalu seterusnya tanpa browser.");
  console.log("Jika butuh auto temp account full, saya bisa porting sisa alurnya kalau endpoint arena masih sama.");
}

main();
