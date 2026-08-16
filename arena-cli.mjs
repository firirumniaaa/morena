#!/usr/bin/env node
/**
 * Arena.ai Agent Mode - Headless CLI (tanpa browser)
 * - Validasi cookie via /api/me
 * - Mint reCAPTCHA token server-side (anchor -> reload)
 * - Kirim chat ke /nextjs-api/stream/create-chat
 * Usage:
 *   node arena-cli.mjs chat --cookie "arena-auth-prod-v1.0=...; ..." --message "halo"
 *   Atau via env: ARENA_COOKIE + MESSAGE
 */

import fs from "fs";
import path from "path";
import readline from "readline";
import { mintArenaRecaptchaToken, ARENA_RECAPTCHA_BOOKMARKLET } from "./recaptcha.mjs";

const BASE = "https://arena.ai";
const UA_IOS = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1";
const UA_DESKTOP = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";

const REQUIRED = ["arena-auth-prod-v1.0", "arena-auth-prod-v1.1"];

function parseArgs() {
  const args = process.argv.slice(2);
  const out = {};
  for (let i=0;i<args.length;i++){
    const a = args[i];
    if (a.startsWith("--")) {
      const key = a.slice(2);
      const val = args[i+1] && !args[i+1].startsWith("--") ? args[++i] : true;
      out[key]=val;
    } else if (!out._cmd) out._cmd=a;
  }
  return out;
}
function missingAuthCookies(cookie) {
  return REQUIRED.filter(name=>{
    const esc = name.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
    const re = new RegExp(`(?:^|;)\\s*${esc}=`,"i");
    return !re.test(cookie);
  });
}
function arenaHeaders(cookie, json=false){
  const h = { "User-Agent":UA_IOS, Accept:"application/json, text/event-stream, */*", Origin:BASE, Referer:BASE+"/agent", Cookie:cookie };
  if(json) h["Content-Type"]="application/json";
  return h;
}
async function checkMe(cookie){
  console.log("🔍 Cek cookie ke /api/me ...");
  const res = await fetch(`${BASE}/api/me`, { headers: arenaHeaders(cookie), signal:AbortSignal.timeout(20000) });
  const txt = await res.text();
  console.log(`   status: ${res.status}`);
  if(res.status!==200){
    console.log(`   body: ${txt.slice(0,400)}`);
    return { ok:false, status:res.status, body:txt };
  }
  try {
    const j = JSON.parse(txt);
    const user = j.user ?? j.data?.user ?? j;
    console.log(`   user: ${user?.email||user?.name||user?.id||"unknown"}`);
    return { ok:true, user, raw:txt };
  } catch {
    return { ok:true, raw:txt };
  }
}
function loadEnvCookie(){
  const paths = [".env","../.env",".env.local","/home/user/agent/.env","/home/user/agent/.env.local"];
  for(const p of paths){
    try{
      if(fs.existsSync(p)){
        const content = fs.readFileSync(p,"utf8");
        const m = content.match(/ARENA_COOKIE\s*=\s*([^\n]+)/);
        if(m) return m[1].trim().replace(/^["']|["']$/g,"");
      }
    }catch{}
  }
  if(process.env.ARENA_COOKIE) return process.env.ARENA_COOKIE;
  return null;
}
async function prompt(q){
  const rl = readline.createInterface({input:process.stdin,output:process.stdout});
  return new Promise(res=>rl.question(q, ans=>{ rl.close(); res(ans); }));
}

async function main(){
  const args = parseArgs();
  const cmd = args._cmd || "chat";

  if(cmd==="help"||args.help){
    console.log(`
Arena Headless CLI - tanpa browser

Commands:
  chat          kirim pesan ke arena.ai Agent Mode
  check         cek validitas cookie doang

Options:
  --cookie "a=1; b=2"   full document.cookie dari arena.ai (wajib ada arena-auth-prod-v1.0 & v1.1)
  --message "halo"      pesan yang mau dikirim
  --token "0cAFcWeA..." token reCAPTCHA manual (opsional, kalau auto mint gagal)
  --manual              paksa pakai token manual dari bookmarklet

Env:
  ARENA_COOKIE=...      bisa taruh di .env

Cara dapet cookie:
  1. Login di https://arena.ai/agent
  2. Buka DevTools -> Console -> ketik: document.cookie
  3. Copy SEMUA hasilnya (bukan cuma 2 cookie auth)

Cara dapet token recaptcha manual (kalau auto gagal 403):
  Bookmarklet: ${ARENA_RECAPTCHA_BOOKMARKLET}
  - Buat bookmark baru, tempel kode itu jadi URL
  - Buka arena.ai/agent, klik bookmark, token kecopy

Contoh:
  node arena-cli.mjs chat --cookie "arena-auth-prod-v1.0=...; arena-auth-prod-v1.1=...; ..." --message "buat todo app"
`);
    return;
  }

  let cookie = args.cookie || loadEnvCookie();
  if(!cookie){
    console.log("⚠️  Cookie belum ada. Tempel full document.cookie dari arena.ai:");
    cookie = await prompt("> ");
  }
  cookie = cookie.trim().replace(/^["']|["']$/g,"");
  if(!cookie){ console.error("❌ Cookie kosong"); process.exit(1); }

  const missing = missingAuthCookies(cookie);
  if(missing.length){
    console.error(`❌ Cookie belum lengkap, kurang: ${missing.join(", ")}`);
    console.error("Tempel SELURUH document.cookie, bukan cuma 2 cookie auth.");
    process.exit(1);
  }

  // check
  const me = await checkMe(cookie);
  if(!me.ok){
    console.error("❌ Cookie tidak valid / sesi habis. Login lagi di arena.ai lalu ambil cookie baru.");
    process.exit(1);
  }
  if(cmd==="check"){
    console.log("✅ Cookie valid");
    return;
  }

  // message
  let message = args.message || args.m || process.env.MESSAGE;
  if(!message){
    message = await prompt("Pesan untuk Agent Mode: ");
  }
  if(!message.trim()){ console.error("❌ Pesan kosong"); process.exit(1); }

  // recaptcha token
  let token = args.token || null;
  if(!token && !args.manual){
    console.log("🔐 Mint reCAPTCHA token server-side (anchor -> reload)...");
    const t0 = Date.now();
    token = await mintArenaRecaptchaToken();
    console.log(`   ${token ? `✅ dapet token (${token.length} char, ${Date.now()-t0}ms)` : "❌ gagal mint auto"}`);
  }
  if(!token){
    console.log("\n⚠️  Token auto gagal. Pakai bookmarklet manual:");
    console.log(ARENA_RECAPTCHA_BOOKMARKLET);
    console.log("\nTempel token manual di sini (0cAFcWeA...), atau kosongkan untuk coba tanpa token:");
    const manual = await prompt("> ");
    token = manual.trim()||null;
  }

  console.log(`\n🚀 Kirim chat: "${message.slice(0,80)}${message.length>80?"...":""}"`);

  const payload = {
    message: { id: crypto.randomUUID(), role:"user", parts:[{type:"text", text:message}] },
    timezone: "Asia/Jakarta",
    recaptchaV2Token: null,
    recaptchaV3Token: token
  };

  let res;
  try{
    res = await fetch(`${BASE}/nextjs-api/stream/create-chat`, {
      method:"POST",
      headers: arenaHeaders(cookie,true),
      body: JSON.stringify(payload),
      signal:AbortSignal.timeout(20000)
    });
  }catch(e){
    console.error(`❌ Gagal hubungi arena.ai: ${e.message}`);
    process.exit(1);
  }
  const text = await res.text();
  console.log(`Status: ${res.status}`);
  if(res.status!==200){
    console.error(`❌ Error: ${text.slice(0,800)}`);
    if(/recaptcha/i.test(text)){
      console.log("\n💡 Recaptcha validation failed. Artinya:");
      console.log(" - Token auto dari server sering ditolak arena (mereka cek origin)");
      console.log(" - Solusi paling ampuh: ambil token FRESH via bookmarklet DI HALAMAN arena.ai/agent");
      console.log(" - Token berlaku ±2 menit & sekali pakai, jadi langsung pakai setelah copy");
      console.log(`\nBookmarklet: ${ARENA_RECAPTCHA_BOOKMARKLET}`);
    }
    process.exit(1);
  }
  try{
    const j = JSON.parse(text);
    if(j.id){
      console.log("\n✅ Chat berhasil dibuat!");
      console.log(`Session ID: ${j.id}`);
      console.log(`URL: ${BASE}/agent/${j.id}`);
      console.log(`\nBuka URL itu di browser untuk lihat jawaban streaming dari Agent Mode.`);
      // simpan log
      fs.writeFileSync("last-session.json", JSON.stringify({id:j.id, url:`${BASE}/agent/${j.id}`, message, at:new Date().toISOString()}, null,2));
      console.log("Disimpan ke last-session.json");
      return;
    }
  }catch{}
  console.log(`Response tidak dikenali: ${text.slice(0,500)}`);
}

main();
