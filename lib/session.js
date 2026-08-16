/**
 * Session Viewer & Parser untuk Arena.ai Agent Mode
 * Mengambil dan memparsing data sesi langsung dari Arena tanpa perlu membuka web arena.ai
 */

import fs from "fs";
import { CookieJar, fetchWithJar } from "./cookieJar.js";
import { DEFAULT_UA, ARENA_ORIGIN } from "./recaptcha.js";
import { getActiveAccount } from "./auth.js";

const LAST_SESSION_FILE = "last-session.json";

export async function getSessionDetails(sessionId, customCookie) {
  if (!sessionId) {
    // Try to load latest from last-session.json
    try {
      if (fs.existsSync(LAST_SESSION_FILE)) {
        const last = JSON.parse(fs.readFileSync(LAST_SESSION_FILE, "utf8"));
        sessionId = last.id;
      }
    } catch {}
  }

  if (!sessionId) {
    throw new Error("Session ID tidak ditemukan");
  }

  let cookie = customCookie;
  if (!cookie) {
    const acc = getActiveAccount();
    if (acc && acc.cookie) cookie = acc.cookie;
  }

  const jar = new CookieJar(cookie || "");
  const sessionUrl = `${ARENA_ORIGIN}/agent/${sessionId}`;

  const res = await fetchWithJar(jar, sessionUrl, {
    headers: {
      "User-Agent": DEFAULT_UA,
      Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8"
    }
  });

  if (res.status === 404) {
    return {
      success: false,
      status: 404,
      sessionId,
      sessionUrl,
      error: "Sesi tidak ditemukan atau bukan milik akun ini."
    };
  }

  const html = await res.text();

  // Extract page title & meta
  const titleMatch = html.match(/<title>([^<]+)<\/title>/);
  const title = titleMatch ? titleMatch[1] : "Arena.ai Agent Session";

  // Parse RSC pushes to extract message conversation & state
  const rawPushes = [...html.matchAll(/self\.__next_f\.push\(\[1,"([\s\S]*?)"\]\)/g)].map(m => m[1]);
  const unescaped = rawPushes.map(chunk => {
    try {
      return JSON.parse(`"${chunk}"`);
    } catch {
      return chunk.replace(/\\"/g, '"').replace(/\\n/g, '\n').replace(/\\\\/g, '\\');
    }
  }).join("\n");

  // Extract user info
  let user = null;
  const userMatch = unescaped.match(/"user":(\{[^}]+\})/);
  if (userMatch) {
    try { user = JSON.parse(userMatch[1]); } catch {}
  }

  // Extract text snippets / conversation parts
  const textParts = [];
  const textMatches = [...unescaped.matchAll(/"text":"([^"]+)"/g)].map(m => m[1]);
  for (const t of textMatches) {
    if (t && t.length > 2 && !t.startsWith("$") && !t.includes("static/chunks")) {
      textParts.push(t);
    }
  }

  return {
    success: true,
    status: res.status,
    sessionId,
    sessionUrl,
    title,
    user,
    textParts: [...new Set(textParts)],
    rawRscLength: unescaped.length,
    fetchedAt: new Date().toISOString()
  };
}
