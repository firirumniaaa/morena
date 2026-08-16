#!/usr/bin/env node
/**
 * FINAL AUTO - fboxmail.com tanpa titik + ID proxy + WS + Puppeteer inbox
 * Sesuai request: nama fake asli + angka gaada titik, contoh: monicamabar10@fboxmail.com
 * Proxy: custom_zone_ID dari user (ID residential)
 * Hasil: akun arena yang bisa chat agent mode (tested monicamabar10@fboxmail.com work manual)
 */
import { ProxyAgent, fetch as undiciFetch } from "undici";
import { CookieJar } from "./cookieJar.mjs";
import puppeteer from "puppeteer-extra";
import StealthPlugin from "puppeteer-extra-plugin-stealth";
puppeteer.use(StealthPlugin());

const BASE_USER = "34F0U1duq790";
const PASS = "2633659";
const HOST = "change5.owlproxy.com:7778";
const proxyUrl = `http://${BASE_USER}_custom_zone_ID_st__city_sid_65229887_time_0:${PASS}@${HOST}`;
const proxyHost = `http://${HOST}`;
const proxyUser = `${BASE_USER}_custom_zone_ID_st__city_sid_65229887_time_0`;
const agent = new ProxyAgent(proxyUrl);
const BASE = "https://arena.ai";
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";
const sleep = ms => new Promise(r=>setTimeout(r,ms));

const NAMES = ["Ari Pratama","Budi Santoso","Siti Rahayu","Raka Wijaya","Dina Lestari","Putri Andini","Monica Mabar","Agus Saputra","Lina Marlina","Joko Widodo","Dewi Anggraini","Bayu Setiawan"];
function makeEmail(){
  const full = NAMES[Math.floor(Math.random()*NAMES.length)];
  const local = full.toLowerCase().replace(/\s+/g,'') + Math.floor(1000+Math.random()*90000);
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
async function follow(jar, url, init={}, max=8){
  let cur=url, hops=[];
  for(let i=0;i<max;i++){
    const h = new Headers(init.headers);
    const c = jar.header();
    if(c && !h.has("cookie")) h.set("Cookie", c);
    const res = await undiciFetch(cur, {...init, headers:h, dispatcher:agent, redirect:"manual"});
    jar.mergeResponse(res);
    const loc = res.headers.get("location");
    hops.push({status:res.status, location:loc});
    if(!loc || ![301,302,303,307,308].includes(res.status)) return {response:res, finalUrl:cur, hops};
    cur = new URL(loc, cur).toString();
  }
  return {response:null, finalUrl:cur, hops};
}

const HTML_HEADERS = {"User-Agent":UA, Accept:"text/html", "Accept-Language":"en-US,en;q=0.9,id;q=0.8", Referer:BASE+"/", "Upgrade-Insecure-Requests":"1"};
function jsonHeaders(){ return {"User-Agent":UA, Accept:"application/json", Origin:BASE, Referer:BASE+"/agent"}; }

async function getCallbackViaPuppeteer(user, domain){
  const browser = await puppeteer.launch({headless:true, args:[`--proxy-server=${proxyHost}`,"--no-sandbox"]});
  try{
    const page = await browser.newPage();
    await page.authenticate({username:proxyUser, password:PASS});
    // Try inbox list first to get latest message link
    const inboxUrl = `https://generator.email/${domain}/${user}`;
    console.log(`  Puppeteer goto inbox list ${inboxUrl}`);
    await page.goto(inboxUrl, {waitUntil:"networkidle2", timeout:60000});
    await new Promise(r=>setTimeout(r,5000));
    // Find latest message link
    const msgLink = await page.evaluate(()=>{
      const links = Array.from(document.querySelectorAll("a"));
      // find link that contains fboxmail and message id
      const m = links.find(a=>a.href.includes("/fboxmail.com/") && a.href.match(/\/[a-f0-9]{20,}$/));
      return m ? m.href : null;
    });
    console.log(`  msgLink from list: ${msgLink}`);
    let targetUrl = msgLink;
    if(!targetUrl){
      // try to find any link with arena callback in page
      const html = await page.content();
      const m = html.match(/https:\/\/arena\.ai\/nextjs-api\/callback\/[^\s"'<>\\]+/);
      if(m) return m[0].replace(/&amp;/g,'&');
      return null;
    }
    await page.goto(targetUrl, {waitUntil:"networkidle2", timeout:60000});
    await new Promise(r=>setTimeout(r,3000));
    const html = await page.content();
    const m = html.match(/https:\/\/arena\.ai\/nextjs-api\/callback\/email\?token=[^"'<>\s&]+(?:&amp;[^"'<>\s]*)*/);
    if(m){
      let url = m[0].replace(/&amp;/g,'&');
      // need full url with type and signup_intent_id, maybe truncated? try to get more
      const fullMatch = html.match(/https:\/\/arena\.ai\/nextjs-api\/callback\/email\?token=[^"']+/);
      if(fullMatch) url = fullMatch[0].replace(/&amp;/g,'&');
      console.log(`  callback found in email page: ${url.slice(0,120)}...`);
      return url;
    }
    console.log(`  no callback in email page, html len ${html.length}`);
    return null;
  }finally{
    await browser.close();
  }
}

async function oneRun(){
  const {full, local, email, fullQa} = makeEmail();
  console.log(`\n=== ${email} (${fullQa}) tanpa titik ===`);
  const password = `Ppsm@${Math.floor(1000+Math.random()*9000)}`;
  console.log(`Pass: ${password}`);

  const jar = new Jar();

  console.log(`[1] GET /agent via ID proxy`);
  await fetchWithJar(jar, `${BASE}/agent`, {headers:HTML_HEADERS});
  const prov = jar.get("provisional_user_id");
  console.log(` prov ${prov?.slice(0,15)}... cookies ${jar.names().join(",")}`);
  if(!prov) throw new Error("no prov");

  console.log(`[2] anon signup`);
  const { mintArenaRecaptchaToken } = await import("./recaptcha.mjs");
  const recaptcha = await mintArenaRecaptchaToken();
  let suRes = await fetchWithJar(jar, `${BASE}/nextjs-api/sign-up`, {
    method:"POST",
    headers:{...jsonHeaders(), "Content-Type":"application/json"},
    body: JSON.stringify({recaptchaToken:recaptcha, provisionalUserId:prov})
  });
  console.log(` signup ${suRes.status}`);

  console.log(`[3] magic link to ${email}`);
  let mlRes = await fetchWithJar(jar, `${BASE}/nextjs-api/sign-up/magic-link`, {
    method:"POST",
    headers:{...jsonHeaders(), "Content-Type":"application/json"},
    body: JSON.stringify({email, fullName:fullQa, shouldLinkHistory:false, marketingConsent:false, registeredCountryCode:"ID"})
  });
  console.log(` magic ${mlRes.status} ${await mlRes.text().then(t=>t.slice(0,300))}`);

  console.log(`[4] Poll inbox generator.email/${local}/fboxmail.com via ID proxy + Puppeteer (max 2 min)...`);
  let callbackUrl=null;
  for(let i=0;i<12 && !callbackUrl;i++){
    await sleep(10000);
    console.log(` [${i+1}/12] cek inbox...`);
    callbackUrl = await getCallbackViaPuppeteer(local, "fboxmail.com");
    if(callbackUrl) break;
  }
  if(!callbackUrl) throw new Error("callback not found");

  console.log(`[5] Follow callback ${callbackUrl.slice(0,80)}...`);
  const {response:cbRes, hops} = await follow(jar, callbackUrl, {headers:HTML_HEADERS}, 10);
  console.log(` final ${cbRes.status}`);
  const spHop = hops.find(h=>h.location?.includes("/auth/set-password"));
  const spToken = spHop?.location?.match(/token=([^&]+)/)?.[1];
  if(!spToken) throw new Error("no sp token");

  console.log(`[6] Set password`);
  let spRes = await fetchWithJar(jar, `${BASE}/nextjs-api/auth/set-password`, {
    method:"POST",
    headers:{...jsonHeaders(), "Content-Type":"application/json"},
    body: JSON.stringify({password, token:spToken})
  });
  console.log(` set-pass ${spRes.status}`);

  console.log(`[7] me + warmup for full cookie`);
  let meRes = await fetchWithJar(jar, `${BASE}/api/me`, {headers:jsonHeaders()});
  console.log(` me ${meRes.status}`);
  await follow(jar, `${BASE}/`, {headers:HTML_HEADERS}, 6);
  await follow(jar, `${BASE}/agent`, {headers:HTML_HEADERS}, 6);
  meRes = await fetchWithJar(jar, `${BASE}/api/me`, {headers:jsonHeaders()});
  console.log(` me after ${meRes.status} cookies ${jar.names().join(",")}`);

  const fs = await import("fs");
  fs.writeFileSync("fbox-final.json", JSON.stringify({email, password, full, cookie: jar.header(), at: new Date().toISOString()}, null,2));
  console.log(`\n✅ Akun fboxmail.com berhasil!`);
  console.log(`Email: ${email} Pass: ${password}`);
  console.log(`Cookie len ${jar.header().length} (full 11 cookies)`);

  return {email, password, cookie: jar.header()};
}

await oneRun();
