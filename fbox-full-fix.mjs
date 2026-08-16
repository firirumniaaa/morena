import { ProxyAgent, fetch as undiciFetch } from "undici";
import { CookieJar } from "./cookieJar.mjs";
import WebSocket from "ws";
import { HttpsProxyAgent } from "https-proxy-agent";

const BASE_USER = "34F0U1duq790";
const PASS = "2633659";
const HOST = "change5.owlproxy.com:7778";
const proxyUrl = `http://${BASE_USER}_custom_zone_ID_st__city_sid_65229887_time_0:${PASS}@${HOST}`;
const agent = new ProxyAgent(proxyUrl);
const wsAgent = new HttpsProxyAgent(proxyUrl);
const BASE = "https://arena.ai";
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";
const sleep = ms=>new Promise(r=>setTimeout(r,ms));

const NAMES = ["Ari Pratama","Budi Santoso","Siti Rahayu","Raka Wijaya","Dina Lestari","Putri Andini","Monica Mabar"];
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

const HTML_HEADERS = {"User-Agent":UA, Accept:"text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8", "Accept-Language":"en-US,en;q=0.9,id;q=0.8", Referer:BASE+"/", "Upgrade-Insecure-Requests":"1"};
function jsonHeaders(){ return {"User-Agent":UA, Accept:"application/json", Origin:BASE, Referer:BASE+"/agent"}; }

async function genAndWait(){
  const {full, local, email, fullQa} = makeEmail();
  console.log(`\nEmail: ${email} Nama: ${fullQa} (tanpa titik)`);
  const password = `Ppsm@${Math.floor(1000+Math.random()*9000)}`;

  const wsUrl = `wss://generator.email/notificon/ws?email=${encodeURIComponent(email)}`;
  console.log(`WS connect ${wsUrl}`);
  const ws = new WebSocket(wsUrl, {agent: wsAgent});
  let callbackUrl=null;

  ws.on('open', ()=>{ console.log("WS open"); });
  ws.on('message', async (data)=>{
    try{
      const msg = JSON.parse(data.toString());
      console.log(`WS msg from ${msg.from} subject ${msg.subject} link ${msg.link}`);
      // msg.link is like fboxmail.com/putriandini86929/9000564184769...
      // need to fetch https://generator.email/{link}
      let linkPath = msg.link;
      if(!linkPath.startsWith("/")) linkPath = "/" + linkPath;
      const fullLink = `https://generator.email${linkPath}`;
      console.log(` Fetch email content ${fullLink}`);
      try{
        const contentRes = await undiciFetch(fullLink, {dispatcher:agent, headers:{"User-Agent":UA}});
        const html = await contentRes.text();
        // console.log(html.slice(0,2000));
        const m = html.match(/https:\/\/arena\.ai\/nextjs-api\/callback\/[^\s"'<>\\]+/);
        if(m){
          callbackUrl = m[0].replace(/&amp;/g,'&');
          console.log(`\n✅ CALLBACK FOUND: ${callbackUrl.slice(0,120)}...\n`);
        }else{
          console.log(` no callback in html len ${html.length}`);
        }
      }catch(e){ console.log(` fetch content fail ${e.message}`); }
    }catch(e){ console.log(` WS non-json ${data.toString().slice(0,300)}`); }
  });
  ws.on('error', e=> console.log(`WS error ${e.message}`));

  await sleep(2000);

  const jar = new Jar();
  console.log(`[1] GET /agent`);
  await fetchWithJar(jar, `${BASE}/agent`, {headers:HTML_HEADERS});
  const prov = jar.get("provisional_user_id");
  console.log(` prov ${prov?.slice(0,15)}...`);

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

  console.log(`[4] Waiting WS callback 3 min...`);
  for(let i=0;i<36 && !callbackUrl;i++){
    await sleep(5000);
    console.log(` [${i+1}/36] waiting callback ${callbackUrl?'found':'no'}`);
  }
  ws.close();
  if(!callbackUrl){ console.log("callback not found"); return null; }

  console.log(`[5] Follow callback`);
  const {response:cbRes, hops} = await follow(jar, callbackUrl, {headers:HTML_HEADERS}, 10);
  console.log(` final ${cbRes.status}`);
  const spHop = hops.find(h=>h.location?.includes("/auth/set-password"));
  const spToken = spHop?.location?.match(/token=([^&]+)/)?.[1];
  if(!spToken) return null;

  console.log(`[6] Set password ${password}`);
  let spRes = await fetchWithJar(jar, `${BASE}/nextjs-api/auth/set-password`, {
    method:"POST",
    headers:{...jsonHeaders(), "Content-Type":"application/json"},
    body: JSON.stringify({password, token:spToken})
  });
  console.log(` set-pass ${spRes.status}`);

  console.log(`[7] me + warmup`);
  let meRes = await fetchWithJar(jar, `${BASE}/api/me`, {headers:jsonHeaders()});
  console.log(` me ${meRes.status}`);
  await follow(jar, `${BASE}/`, {headers:HTML_HEADERS}, 6);
  await follow(jar, `${BASE}/agent`, {headers:HTML_HEADERS}, 6);
  meRes = await fetchWithJar(jar, `${BASE}/api/me`, {headers:jsonHeaders()});
  console.log(` me after ${meRes.status}`);

  console.log(` cookies ${jar.names().join(",")}`);
  const fs = await import("fs");
  fs.writeFileSync("fbox-success.json", JSON.stringify({email, password, full, cookie: jar.header()}, null,2));
  console.log(`Saved fbox-success.json`);
  return {email, password, cookie: jar.header()};
}

await genAndWait();
