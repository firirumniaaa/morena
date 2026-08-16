/**
 * Chat & Agent Mode Client untuk Arena.ai
 */

import fs from "fs";
import { DEFAULT_UA, ARENA_ORIGIN, ARENA_RECAPTCHA_BOOKMARKLET, mintArenaRecaptchaToken } from "./recaptcha.js";
import { getActiveAccount, signInWithEmail, validateSession } from "./auth.js";
import { CookieJar, fetchWithJar } from "./cookieJar.js";

const CHAT_HISTORY_FILE = "chat-history.json";
const LAST_SESSION_FILE = "last-session.json";

export async function sendChatMessage(options = {}) {
  let { message, cookie, token, account } = options;

  if (!message || !message.trim()) {
    throw new Error("Pesan chat tidak boleh kosong");
  }

  if (!cookie) {
    account = account || getActiveAccount();
    if (account && account.cookie) {
      cookie = account.cookie;
    }
  }

  if (!cookie && account && account.email && account.password) {
    const newAcc = await signInWithEmail(account.email, account.password);
    cookie = newAcc.cookie;
  }

  if (!cookie) {
    throw new Error("Cookie sesi tidak ditemukan. Silakan buat akun baru atau login terlebih dahulu.");
  }

  const sessionCheck = await validateSession(cookie);
  if (!sessionCheck.valid && account && account.email && account.password) {
    try {
      const refreshed = await signInWithEmail(account.email, account.password);
      cookie = refreshed.cookie;
    } catch (e) {
      throw new Error(`Sesi expired dan gagal login ulang: ${e.message}`);
    }
  }

  if (!token) {
    token = await mintArenaRecaptchaToken("agentic_chat_submit");
  }

  const jar = new CookieJar(typeof cookie === "string" ? cookie : cookie.header());

  const payload = {
    message: {
      id: crypto.randomUUID(),
      role: "user",
      parts: [{ type: "text", text: message.trim() }]
    },
    timezone: "Asia/Jakarta",
    recaptchaV2Token: null,
    recaptchaV3Token: token || null
  };

  const res = await fetchWithJar(jar, `${ARENA_ORIGIN}/nextjs-api/stream/create-chat`, {
    method: "POST",
    headers: {
      "User-Agent": DEFAULT_UA,
      Accept: "application/json",
      Origin: ARENA_ORIGIN,
      Referer: ARENA_ORIGIN + "/agent",
      "Content-Type": "application/json"
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(25000)
  });

  const responseText = await res.text();

  if (res.status === 200) {
    let resultJson = {};
    try {
      resultJson = JSON.parse(responseText);
    } catch {}

    const sessionId = resultJson.id;
    const sessionUrl = `${ARENA_ORIGIN}/agent/${sessionId}`;

    const sessionData = {
      id: sessionId,
      url: sessionUrl,
      message,
      createdAt: new Date().toISOString(),
      user: sessionCheck.user || null
    };

    fs.writeFileSync(LAST_SESSION_FILE, JSON.stringify(sessionData, null, 2));
    saveChatHistory(sessionData);

    return {
      success: true,
      status: 200,
      sessionId,
      sessionUrl,
      message,
      data: resultJson
    };
  }

  if (res.status === 403 || /recaptcha/i.test(responseText)) {
    return {
      success: false,
      status: res.status,
      needToken: true,
      error: "Validasi reCAPTCHA gagal. Diperlukan token valid dari browser.",
      bookmarklet: ARENA_RECAPTCHA_BOOKMARKLET,
      rawBody: responseText
    };
  }

  return {
    success: false,
    status: res.status,
    error: `Arena.ai error (${res.status}): ${responseText.slice(0, 500)}`,
    rawBody: responseText
  };
}

function saveChatHistory(sessionData) {
  try {
    let history = [];
    if (fs.existsSync(CHAT_HISTORY_FILE)) {
      try {
        history = JSON.parse(fs.readFileSync(CHAT_HISTORY_FILE, "utf8"));
        if (!Array.isArray(history)) history = [];
      } catch {}
    }
    history.unshift(sessionData);
    if (history.length > 50) history = history.slice(0, 50);
    fs.writeFileSync(CHAT_HISTORY_FILE, JSON.stringify(history, null, 2));
  } catch {}
}

export function getChatHistory() {
  try {
    if (fs.existsSync(CHAT_HISTORY_FILE)) {
      return JSON.parse(fs.readFileSync(CHAT_HISTORY_FILE, "utf8"));
    }
  } catch {}
  return [];
}
