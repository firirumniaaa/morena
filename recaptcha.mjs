import { CookieJar, fetchWithJar } from "./cookieJar.mjs";
const RECAPTCHA_KEY = "6LeTGMcsAAAAALuIlkVwIxaAuZA8VledA6d3Nnb0";
const ORIGIN = "https://arena.ai";
const ORIGIN_B64 = "aHR0cHM6Ly9hcmVuYS5haQ";
const VERSION = "XOqlk8PL_yVx6IdpLbpXdiLy";
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";
function findTokenInJson(value, depth=0){
  if(depth>8||value==null) return null;
  if(typeof value==="string") return /^[A-Za-z0-9_\-.]{100,}$/.test(value)?value:null;
  if(Array.isArray(value)){ for(const item of value){ const f=findTokenInJson(item,depth+1); if(f) return f; } return null; }
  if(typeof value==="object"){ for(const k of Object.keys(value)){ const f=findTokenInJson(value[k],depth+1); if(f) return f; } }
  return null;
}
export async function mintArenaRecaptchaToken(){
  const jar = CookieJar.empty();
  const cb = Math.random().toString(36).slice(2);
  const anchorUrl = `https://www.google.com/recaptcha/enterprise/anchor?ar=1&k=${RECAPTCHA_KEY}&co=${ORIGIN_B64}&hl=en&v=${VERSION}&size=invisible&cb=${cb}`;
  const baseHeaders = { "User-Agent":UA, Origin:ORIGIN, Referer:ORIGIN+"/agent", "Accept-Language":"en-US,en;q=0.9,id;q=0.8" };
  let html="";
  try{
    const res = await fetchWithJar(jar, anchorUrl, { headers:{...baseHeaders, Accept:"text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8"}, signal:AbortSignal.timeout(15000) });
    html = await res.text();
  }catch{ return null; }
  const anchorToken = html.match(/id="recaptcha-token" value="([^"]+)"/)?.[1] ?? null;
  let reloadToken=null;
  if(anchorToken){
    try{
      const body = new URLSearchParams({ v:VERSION, reason:"q", c:anchorToken, k:RECAPTCHA_KEY, co:ORIGIN_B64, hl:"en", size:"invisible", sa:"request" });
      const res = await fetchWithJar(jar, "https://www.google.com/recaptcha/enterprise/reload", {
        method:"POST",
        headers:{...baseHeaders, Referer:anchorUrl, "Content-Type":"application/x-www-form-urlencoded"},
        body, signal:AbortSignal.timeout(15000)
      });
      const text = await res.text();
      try{
        const cleaned = text.replace(/^\s*\)\]\}'\s*/,"");
        const parsed = JSON.parse(cleaned);
        reloadToken = findTokenInJson(parsed);
      }catch{
        const m = text.match(/"([A-Za-z0-9_\-.]{100,})"/);
        reloadToken = m?.[1] ?? null;
      }
    }catch{ reloadToken=null; }
  }
  return reloadToken ?? anchorToken;
}
export const ARENA_RECAPTCHA_BOOKMARKLET = `javascript:(async()=>{const t=await grecaptcha.enterprise.execute("${RECAPTCHA_KEY}",{action:"agentic_chat_submit"});const c=async()=>{try{await navigator.clipboard.writeText(t)}catch(e){const a=document.createElement("textarea");a.value=t;document.body.appendChild(a);a.select();document.execCommand("copy");a.remove()}};await c();alert("Token reCAPTCHA tersalin! Berlaku ~2 menit — langsung tempel di web app.")})()`;
