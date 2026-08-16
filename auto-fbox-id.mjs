#!/usr/bin/env node
/**
 * FINAL AUTO - fboxmail.com (tanpa titik) + OwlProxy ID + Cookie Lengkap dari arena/agent
 * Email format: nama asli indo + angka tanpa titik, contoh: putriandini4821@fboxmail.com
 * Proxy: custom_zone_ID dari user (103.247.22.224 loc=ID)
 * Generator.email inbox via WS + HTTP fallback
 */
import { ProxyAgent, fetch as undiciFetch } from "undici";
import { CookieJar } from "./cookieJar.mjs";
import fs from "fs";

const BASE_USER = "34F0U1duq790";
const PASS = "2633659";
const HOST = "change5.owlproxy.com:7778";
const proxyUrl = (zone) => `http://${BASE_USER}_custom_zone_${zone}_st__city_sid_65229887_time_0:${PASS}@${HOST}`;
const OWL_PROXY = proxyUrl("ID"); // ID residential biar score tinggi
const agent = new ProxyAgent(OWL_PROXY);
const BASE = "https://arena.ai";
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";
const sleep = ms => new Promise(r=>setTimeout(r,ms));

const NAMES = ["Ari Pratama","Budi Santoso","Siti Rahayu","Raka Wijaya","Dina Lestari","Agus Saputra","Lina Marlina","Joko Widodo","Dewi Anggraini","Bayu Setiawan","Putri Andini","Hendra Gunawan","Wati Suharti","Yudi Pratama","Anita Sari","Monica Mabar"];

function makeFboxEmail(){
  const full = NAMES[Math.floor(Math.random()*NAMES.length)];
  const local = full.toLowerCase().replace(/\s+/g,'') + Math.floor(1000+Math.random()*90000);
  // tanpa titik, tanpa plus, hanya huruf+angka
  return {full, local, email: `${local}@fboxmail.com`, fullQa: full+" QA"};
}

class Jar extends CookieJar {}
async function fetchWithJar(jar, url, init={}){
  const headers = new Headers(init.headers);
  const c = jar.header();
  if(c && !headers.has("cookie")) headers.set("Cookie", c);
  const res = await undiciFetch(url, {...init, headers, dispatcher:agent, redirect:"manual"});
  jar.mergeResponse(res);
  return res;
}
async function followRedirects(jar, url, init={}, max=8){
  const REDIRECT=[301,302,303,307,308];
  let current=url, hops=[];
  for(let i=0;i<max;i++){
    const headers = new Headers(init.headers);
    const c = jar.header();
    if(c && !headers.has("cookie")) headers.set("Cookie", c);
    const res = await undiciFetch(current, {...init, headers, dispatcher:agent, redirect:"manual"});
    jar.mergeResponse(res);
    const loc = res.headers.get("location");
    hops.push({status:res.status, location:loc});
    if(!loc || !REDIRECT.includes(res.status)) return {response:res, finalUrl:current, hops};
    current = new URL(loc, current).toString();
  }
  return {response: await fetchWithJar(jar, current, init), finalUrl:current, hops};
}

const HTML_HEADERS = {
  "User-Agent": UA,
  Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
  "Accept-Language": "en-US,en;q=0.9,id;q=0.8",
  Referer: BASE+"/",
  "Upgrade-Insecure-Requests":"1",
};
function jsonHeaders(){
  return {"User-Agent":UA, Accept:"application/json", Origin:BASE, Referer:BASE+"/agent"};
}

// Generator.email inbox check via HTTP fallback (bukan WS dulu, simpler)
// Kita coba endpoint: https://generator.email/{user}/{domain}
// Tapi untuk dapat callback url, kita perlu scrape HTML atau cek via API
// Generator.email punya endpoint: /{user}/{domain} returns inbox HTML with messages
// Kita akan fetch HTML dan cari callback URL

async function checkFboxInbox(user, domain){
  // user = local part, domain = fboxmail.com
  const url = `https://generator.email/${user}/${domain}`;
  try{
    const res = await undiciFetch(url, {dispatcher:agent, headers:{"User-Agent":UA}});
    const html = await res.text();
    // cari callback url
    const m = html.match(/https:\/\/arena\.ai\/nextjs-api\/callback\/[^\s"'<>\\]+/);
    if(m){
      return {found:true, url:m[0].replace(/&amp;/g,'&'), html};
    }
    return {found:false, html: html.slice(0,1000)};
  }catch(e){
    return {found:false, error:e.message};
  }
}

async function oneRun(){
  const {full, local, email, fullQa} = makeFboxEmail();
  console.log(`\n=== Generate fboxmail.com tanpa titik ===`);
  console.log(`Nama: ${full} (${fullQa})`);
  console.log(`Email: ${email} (tanpa titik)`);
  const password = `Ppsm@${Math.floor(1000+Math.random()*9000)}`;
  console.log(`Pass: ${password} (mirip Ppsm@1919 yang work)`);

  const jar = new Jar();

  console.log(`\n[1] GET /agent via ID proxy ${OWL_PROXY.slice(0,40)}...`);
  await fetchWithJar(jar, `${BASE}/agent`, {headers:HTML_HEADERS});
  const prov = jar.get("provisional_user_id");
  console.log(`  provisional ${prov?.slice(0,15)}... cookies ${jar.names().join(",")}`);
  if(!prov) throw new Error("provisional gagal");

  console.log(`\n[2] Mint recaptcha + anon signup...`);
  // mint recaptcha via direct (Google) - but we can use same UA
  const { mintArenaRecaptchaToken } = await import("./recaptcha.mjs");
  const recaptcha = await mintArenaRecaptchaToken();
  console.log(`  recaptcha ${recaptcha?.slice(0,20)}... len ${recaptcha?.length}`);

  let suRes = await fetchWithJar(jar, `${BASE}/nextjs-api/sign-up`, {
    method:"POST",
    headers:{...jsonHeaders(), "Content-Type":"application/json"},
    body: JSON.stringify({recaptchaToken:recaptcha, provisionalUserId:prov})
  });
  console.log(`  signup ${suRes.status} ${await suRes.text().then(t=>t.slice(0,400))}`);
  if(suRes.status!==200) throw new Error("signup fail");

  console.log(`\n[3] Magic link ke ${email}...`);
  let mlRes = await fetchWithJar(jar, `${BASE}/nextjs-api/sign-up/magic-link`, {
    method:"POST",
    headers:{...jsonHeaders(), "Content-Type":"application/json"},
    body: JSON.stringify({email, fullName:fullQa, shouldLinkHistory:false, marketingConsent:false, registeredCountryCode:"ID"})
  });
  console.log(`  magic-link ${mlRes.status} ${await mlRes.text().then(t=>t.slice(0,400))}`);
  if(mlRes.status!==200) throw new Error("magic link fail");

  console.log(`\n[4] Poll inbox generator.email/${local}/fboxmail.com via ID proxy (max 40x)...`);
  let callbackUrl=null;
  for(let i=0;i<40;i++){
    await sleep(6000);
    process.stdout.write(`  [${i+1}/40] cek... `);
    const res = await checkFboxInbox(local, "fboxmail.com");
    if(res.found){
      callbackUrl = res.url;
      console.log(`✅ ketemu callback ${callbackUrl.slice(0,80)}...`);
      break;
    }else{
      console.log(`belum ada`);
    }
  }
  if(!callbackUrl) throw new Error("callback tidak ketemu");

  console.log(`\n[5] Follow callback redirect chain...`);
  const {response:cbRes, hops} = await followRedirects(jar, callbackUrl, {headers:HTML_HEADERS}, 10);
  console.log(`  final ${cbRes.status}`);
  hops.forEach(h=> console.log(`   hop ${h.status} -> ${h.location?.slice(0,80)}`));
  const spHop = hops.find(h=>h.location?.includes("/auth/set-password"));
  const spToken = spHop?.location?.match(/token=([^&]+)/)?.[1];
  if(!spToken) throw new Error("no sp token");
  console.log(`  sp token ${spToken.slice(0,20)}...`);

  console.log(`\n[6] Set password...`);
  let spRes = await fetchWithJar(jar, `${BASE}/nextjs-api/auth/set-password`, {
    method:"POST",
    headers:{...jsonHeaders(), "Content-Type":"application/json"},
    body: JSON.stringify({password, token:spToken})
  });
  console.log(`  set-password ${spRes.status} ${await spRes.text().then(t=>t.slice(0,400))}`);
  console.log(`  cookies ${jar.names().join(",")}`);

  console.log(`\n[7] /api/me + warmup untuk dapet cookie lengkap...`);
  let meRes = await fetchWithJar(jar, `${BASE}/api/me`, {headers:jsonHeaders()});
  console.log(`  me before ${meRes.status} ${await meRes.text().then(t=>t.slice(0,500))}`);

  // warmup GET / and /agent to get cf_clearance etc via ID proxy
  await followRedirects(jar, `${BASE}/`, {headers:HTML_HEADERS}, 6);
  await followRedirects(jar, `${BASE}/agent`, {headers:HTML_HEADERS}, 6);

  meRes = await fetchWithJar(jar, `${BASE}/api/me`, {headers:jsonHeaders()});
  console.log(`  me after ${meRes.status}`);

  const hasV10 = jar.has("arena-auth-prod-v1.0");
  const hasV11 = jar.has("arena-auth-prod-v1.1");
  console.log(`  hasV10 ${hasV10} hasV11 ${hasV11} total cookies ${jar.names().join(",")}`);

  // simpan full cookie
  const fullCookie = jar.header();
  fs.writeFileSync("fbox-full-cookie.json", JSON.stringify({
    email, password, full, fullQa,
    cookie: fullCookie,
    cookieNames: jar.names(),
    at: new Date().toISOString()
  }, null,2));

  console.log(`\n✅ Akun fboxmail.com berhasil! Cookie lengkap len ${fullCookie.length}`);
  console.log(`   File: fbox-full-cookie.json`);
  console.log(`\n=== LANGKAH CHAT AGENT MODE ===`);
  console.log(`1. Buka https://arena.ai/agent di browser asli (bukan headless) sambil login dengan:`);
  console.log(`   Email: ${email}`);
  console.log(`   Pass: ${password}`);
  console.log(`2. Setelah login, buat bookmark baru dengan URL:`);
  console.log(`   ${ (await import("./recaptcha.mjs")).ARENA_RECAPTCHA_BOOKMARKLET }`);
  console.log(`3. Klik bookmark di halaman arena.ai/agent, token akan tercopy`);
  console.log(`4. Jalankan:`);
  console.log(`   node chat-with-manual-token.mjs --cookie "${fullCookie.slice(0,50)}..." --token "TOKEN" --message "halo"`);
  console.log(`\nAtau kalo mau langsung coba dengan akun monicamabar10 yang udah work:`);
  console.log(`   node chat-with-manual-token.mjs --cookie-file fbox-full-cookie.json --token MANUAL --proxy ID`);

  return {email, password, cookie: fullCookie};
}

async function main(){
  for(let i=1;i<=3;i++){
    try{
      await oneRun();
      break;
    }catch(e){
      console.log(`\nAttempt ${i} error: ${e.message}`);
      console.log(e.stack?.slice(0,500));
      await sleep(5000);
    }
  }
}

main();
