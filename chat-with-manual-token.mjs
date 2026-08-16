#!/usr/bin/env node
/**
 * Chat Agent Mode dengan cookie lengkap + token manual dari bookmarklet
 * Sesuai insight: cookie harus lengkap dari arena/agent posisi udah login
 * Token harus fresh dari browser asli (bukan headless)
 * Proxy: ID residential biar loc=ID kayak Magelang
 */
import { ProxyAgent, fetch as undiciFetch } from "undici";
import fs from "fs";

const BASE = "https://arena.ai";
const OWL_PROXY_ID = "http://34F0U1duq790_custom_zone_ID_st__city_sid_65229887_time_0:2633659@change5.owlproxy.com:7778";
const agent = new ProxyAgent(OWL_PROXY_ID);

function parseArgs(){
  const args = process.argv.slice(2);
  const out={};
  for(let i=0;i<args.length;i++){
    const a=args[i];
    if(a.startsWith("--")){
      const k=a.slice(2);
      const v=args[i+1] && !args[i+1].startsWith("--") ? args[++i] : true;
      out[k]=v;
    }
  }
  return out;
}

async function main(){
  const args = parseArgs();
  let cookie = args.cookie;
  let token = args.token;
  const message = args.message || args.m || "halo, buat pantun tentang kopi dan koding pakai bahasa indonesia";
  const proxyZone = args.proxy || "ID";

  if(args["cookie-file"]){
    try{
      const j = JSON.parse(fs.readFileSync(args["cookie-file"],"utf8"));
      cookie = j.cookie || j.cookieString;
      console.log(`Loaded cookie from ${args["cookie-file"]} len ${cookie.length} email ${j.email}`);
    }catch(e){ console.log(`fail load cookie-file ${e.message}`); }
  }

  if(!cookie){
    // try fbox-full-cookie.json
    try{
      const j = JSON.parse(fs.readFileSync("fbox-full-cookie.json","utf8"));
      cookie = j.cookie;
      console.log(`Loaded cookie from fbox-full-cookie.json email ${j.email}`);
    }catch{}
  }

  if(!cookie){
    console.error("❌ Butuh --cookie \"...\" atau --cookie-file fbox-full-cookie.json");
    process.exit(1);
  }

  if(!token || token==="MANUAL"){
    console.log(`
🔑 Token recaptcha belum ada atau diminta manual.

Cara dapet token FRESH yang dijamin 200 (sesuai repo asli):
1. Buka https://arena.ai/agent di browser asli (Chrome, udah login dengan akun yang sama dengan cookie di atas)
2. Buat bookmark baru, tempel URL ini sebagai alamat bookmark:

javascript:(async()=>{const t=await grecaptcha.enterprise.execute("6LeTGMcsAAAAALuIlkVwIxaAuZA8VledA6d3Nnb0",{action:"agentic_chat_submit"});const c=async()=>{try{await navigator.clipboard.writeText(t)}catch(e){const a=document.createElement("textarea");a.value=t;document.body.appendChild(a);a.select();document.execCommand("copy");a.remove()}};await c();alert("Token reCAPTCHA tersalin! Berlaku ~2 menit — langsung tempel di web app.")})()

3. Klik bookmark itu di halaman arena.ai/agent, token akan ke-copy
4. Paste token di sini:
`);
    const readline = await import("readline");
    const rl = readline.createInterface({input:process.stdin, output:process.stdout});
    token = await new Promise(res=> rl.question("Paste token: ", ans=>{ rl.close(); res(ans.trim()); }));
  }

  if(!token){
    console.error("❌ Token kosong");
    process.exit(1);
  }

  console.log(`\n🚀 Chat via proxy ${proxyZone} residential...`);
  console.log(`Cookie len ${cookie.length} (harus lengkap 11 cookies termasuk cf_clearance)`);
  console.log(`Token len ${token.length} ${token.slice(0,20)}...`);
  console.log(`Message: ${message}`);

  const res = await undiciFetch(`${BASE}/nextjs-api/stream/create-chat`, {
    dispatcher: agent,
    method:"POST",
    headers:{
      "User-Agent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
      Accept:"application/json",
      Origin:BASE,
      Referer:BASE+"/agent",
      "Content-Type":"application/json",
      Cookie: cookie
    },
    body: JSON.stringify({
      message:{id:crypto.randomUUID(), role:"user", parts:[{type:"text", text:message}]},
      timezone:"Asia/Jakarta",
      recaptchaV2Token:null,
      recaptchaV3Token: token
    })
  });

  const txt = await res.text();
  console.log(`\nStatus: ${res.status}`);
  console.log(`Body: ${txt.slice(0,1000)}`);

  if(res.status===200){
    try{
      const j = JSON.parse(txt);
      if(j.id){
        console.log(`\n🎉 SUKSES CHAT AGENT MODE!`);
        console.log(`Session ID: ${j.id}`);
        console.log(`URL: ${BASE}/agent/${j.id}`);
        fs.writeFileSync("chat-sukses.json", JSON.stringify({id:j.id, url:`${BASE}/agent/${j.id}`, message, at:new Date().toISOString()}, null,2));
        console.log(`Disimpan ke chat-sukses.json - buka URL di browser untuk lihat jawaban streaming`);
      }
    }catch{}
  }else if(txt.includes("recaptcha")){
    console.log(`\n💡 Masih 403 recaptcha. Kemungkinan:`);
    console.log(` - Token udah kepake atau expired (>2 menit) - ambil fresh lagi via bookmarklet`);
    console.log(` - Cookie belum lengkap - pastikan ambil dari arena/agent posisi udah login (11 cookies)`);
    console.log(` - IP proxy ke-detect - coba ganti zone ID/SG via --proxy ID`);
  }
}

main();
