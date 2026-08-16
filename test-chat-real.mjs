import fs from "fs";
import { CookieJar } from "./cookieJar.mjs";
import { getTokenViaBrowser } from "./recaptcha-puppeteer.mjs";

const BASE="https://arena.ai";
const UA="Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";

const cookieStr = fs.readFileSync("auto-temp-final.json","utf8");
const {cookie} = JSON.parse(cookieStr);
console.log(`cookie len ${cookie.length}`);

console.log("\n=== Step 1: get token via browser ===");
const token = await getTokenViaBrowser(cookie);
if(!token){ console.error("token fail"); process.exit(1); }
console.log(`\nToken OK len ${token.length}: ${token.slice(0,30)}...`);

console.log("\n=== Step 2: chat dengan token browser ===");
const message = process.argv[2] || "halo, buat pantun tentang kopi dan koding";

const res = await fetch(`${BASE}/nextjs-api/stream/create-chat`, {
  method:"POST",
  headers:{
    "User-Agent":UA,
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
  }),
  signal:AbortSignal.timeout(20000)
});
const txt = await res.text();
console.log(`Status: ${res.status}`);
console.log(`Body: ${txt.slice(0,1000)}`);

if(res.status===200){
  try{
    const j=JSON.parse(txt);
    if(j.id){
      console.log(`\n🎉 SUKSES CHAT AGENT MODE!`);
      console.log(`ID: ${j.id}`);
      console.log(`URL: ${BASE}/agent/${j.id}`);
      fs.writeFileSync("PRAKTEK-SUKSES.json", JSON.stringify({message, id:j.id, url:`${BASE}/agent/${j.id}`, token:token.slice(0,20)+"...", cookieNames:cookie.split(";").map(c=>c.split("=")[0].trim()), at:new Date().toISOString()}, null,2));
      console.log("Disimpan ke PRAKTEK-SUKSES.json");
    }
  }catch{}
}else{
  console.log("Gagal, coba token fresh lagi?");
}
