/**
 * reCAPTCHA Enterprise helper untuk Arena.ai
 */

import { CookieJar, fetchWithJar } from "./cookieJar.js";

export const ARENA_RECAPTCHA_KEY = "6LeTGMcsAAAAALuIlkVwIxaAuZA8VledA6d3Nnb0";
export const ARENA_ORIGIN = "https://arena.ai";
export const ARENA_ORIGIN_B64 = "aHR0cHM6Ly9hcmVuYS5haQ";
export const RECAPTCHA_VERSION = "XOqlk8PL_yVx6IdpLbpXdiLy";
export const DEFAULT_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";

export const ARENA_RECAPTCHA_BOOKMARKLET = `javascript:(async()=>{try{const t=await grecaptcha.enterprise.execute("${ARENA_RECAPTCHA_KEY}",{action:"agentic_chat_submit"});await navigator.clipboard.writeText(t);alert("✅ Token reCAPTCHA berhasil disalin!\\n\\nBerlaku ~2 menit. Tempel sekarang di CLI / Web Dashboard.");}catch(e){prompt("Salin token ini:",await grecaptcha.enterprise.execute("${ARENA_RECAPTCHA_KEY}",{action:"agentic_chat_submit"}))}})()`;

function findTokenInJson(value, depth = 0) {
  if (depth > 8 || value == null) return null;
  if (typeof value === "string") {
    return /^[A-Za-z0-9_\-.]{100,}$/.test(value) ? value : null;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      const f = findTokenInJson(item, depth + 1);
      if (f) return f;
    }
    return null;
  }
  if (typeof value === "object") {
    for (const k of Object.keys(value)) {
      const f = findTokenInJson(value[k], depth + 1);
      if (f) return f;
    }
  }
  return null;
}

export async function mintArenaRecaptchaToken(action = "agentic_chat_submit") {
  const jar = CookieJar.empty();
  const cb = Math.random().toString(36).slice(2);
  const anchorUrl = `https://www.google.com/recaptcha/enterprise/anchor?ar=1&k=${ARENA_RECAPTCHA_KEY}&co=${ARENA_ORIGIN_B64}&hl=en&v=${RECAPTCHA_VERSION}&size=invisible&cb=${cb}`;
  const baseHeaders = {
    "User-Agent": DEFAULT_UA,
    Origin: ARENA_ORIGIN,
    Referer: ARENA_ORIGIN + "/agent",
    "Accept-Language": "en-US,en;q=0.9,id;q=0.8"
  };

  let html = "";
  try {
    const res = await fetchWithJar(jar, anchorUrl, {
      headers: { ...baseHeaders, Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8" },
      signal: AbortSignal.timeout(15000)
    });
    html = await res.text();
  } catch (e) {
    return null;
  }

  const anchorToken = html.match(/id="recaptcha-token" value="([^"]+)"/)?.[1] ?? null;
  let reloadToken = null;

  if (anchorToken) {
    try {
      const body = new URLSearchParams({
        v: RECAPTCHA_VERSION,
        reason: "q",
        c: anchorToken,
        k: ARENA_RECAPTCHA_KEY,
        co: ARENA_ORIGIN_B64,
        hl: "en",
        size: "invisible",
        sa: action || "agentic_chat_submit"
      });

      const res = await fetchWithJar(jar, "https://www.google.com/recaptcha/enterprise/reload", {
        method: "POST",
        headers: { ...baseHeaders, Referer: anchorUrl, "Content-Type": "application/x-www-form-urlencoded" },
        body,
        signal: AbortSignal.timeout(15000)
      });
      const text = await res.text();
      try {
        const cleaned = text.replace(/^\s*\)\]\}'\s*/, "");
        const parsed = JSON.parse(cleaned);
        reloadToken = findTokenInJson(parsed);
      } catch {
        const m = text.match(/"([A-Za-z0-9_\-.]{100,})"/);
        reloadToken = m?.[1] ?? null;
      }
    } catch {
      reloadToken = null;
    }
  }

  return reloadToken ?? anchorToken;
}
