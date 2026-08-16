/**
 * Auth & Session Manager untuk Arena.ai
 */

import fs from "fs";
import { CookieJar, fetchWithJar, followRedirectsWithJar } from "./cookieJar.js";
import { DEFAULT_UA, ARENA_ORIGIN } from "./recaptcha.js";

const ACTIVE_ACCOUNT_FILE = "active-account.json";
const ACCOUNTS_STORE_FILE = "accounts.json";

const BASE_HEADERS = {
  "User-Agent": DEFAULT_UA,
  Origin: ARENA_ORIGIN,
  Referer: ARENA_ORIGIN + "/agent",
  Accept: "application/json, text/event-stream, */*"
};

export async function validateSession(cookie) {
  if (!cookie) return { valid: false, message: "Cookie kosong" };

  try {
    const jar = new CookieJar(typeof cookie === "string" ? cookie : cookie.header());
    const res = await fetchWithJar(jar, `${ARENA_ORIGIN}/api/me`, {
      headers: BASE_HEADERS,
      signal: AbortSignal.timeout(15000)
    });

    if (res.status !== 200) {
      return { valid: false, status: res.status, message: "Sesi tidak valid / expired" };
    }

    const data = await res.json().catch(() => ({}));
    const user = data.user || data;
    return {
      valid: true,
      status: 200,
      user: {
        id: user.id || "unknown",
        email: user.email || "unknown",
        username: user.username || "",
        touConsent: user.touConsentTimestamp || null
      }
    };
  } catch (e) {
    return { valid: false, message: e.message };
  }
}

export async function signInWithEmail(email, password) {
  if (!email || !password) {
    throw new Error("Email dan password wajib diisi");
  }

  const jar = CookieJar.empty();

  // Warmup first
  await fetchWithJar(jar, `${ARENA_ORIGIN}/agent`, {
    headers: { "User-Agent": DEFAULT_UA, Accept: "text/html" }
  });

  const res = await fetchWithJar(jar, `${ARENA_ORIGIN}/nextjs-api/sign-in/email`, {
    method: "POST",
    headers: {
      ...BASE_HEADERS,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ email, password })
  });

  const text = await res.text();
  if (res.status !== 200) {
    throw new Error(`Login gagal (${res.status}): ${text.slice(0, 300)}`);
  }

  // Warmup navigation
  await followRedirectsWithJar(jar, `${ARENA_ORIGIN}/`, { headers: { "User-Agent": DEFAULT_UA } }, 4);
  await followRedirectsWithJar(jar, `${ARENA_ORIGIN}/agent`, { headers: { "User-Agent": DEFAULT_UA } }, 4);

  // Validate /api/me
  const meRes = await fetchWithJar(jar, `${ARENA_ORIGIN}/api/me`, { headers: BASE_HEADERS });
  const meData = await meRes.json().catch(() => ({}));

  const accountInfo = {
    email,
    password,
    cookie: jar.header(),
    updatedAt: new Date().toISOString(),
    user: meData.user || { email }
  };

  saveActiveAccount(accountInfo);
  return accountInfo;
}

export function getActiveAccount() {
  try {
    if (fs.existsSync(ACTIVE_ACCOUNT_FILE)) {
      return JSON.parse(fs.readFileSync(ACTIVE_ACCOUNT_FILE, "utf8"));
    }
  } catch {}

  const envCookie = process.env.ARENA_COOKIE;
  if (envCookie) {
    return { email: "env-user", cookie: envCookie, fromEnv: true };
  }

  return null;
}

export function saveActiveAccount(accountInfo) {
  try {
    fs.writeFileSync(ACTIVE_ACCOUNT_FILE, JSON.stringify(accountInfo, null, 2));

    let accounts = [];
    if (fs.existsSync(ACCOUNTS_STORE_FILE)) {
      try {
        accounts = JSON.parse(fs.readFileSync(ACCOUNTS_STORE_FILE, "utf8"));
        if (!Array.isArray(accounts)) accounts = [];
      } catch {}
    }

    const idx = accounts.findIndex(a => a.email === accountInfo.email);
    if (idx >= 0) {
      accounts[idx] = { ...accounts[idx], ...accountInfo };
    } else {
      accounts.push(accountInfo);
    }

    fs.writeFileSync(ACCOUNTS_STORE_FILE, JSON.stringify(accounts, null, 2));
  } catch (e) {
    console.error("Gagal menyimpan akun:", e.message);
  }
}

export function getAllAccounts() {
  try {
    if (fs.existsSync(ACCOUNTS_STORE_FILE)) {
      return JSON.parse(fs.readFileSync(ACCOUNTS_STORE_FILE, "utf8"));
    }
  } catch {}
  return [];
}
