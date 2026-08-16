/**
 * RenaArena Web Dashboard Server
 * Local UI untuk Auto Account Creation, Session Management, Chat & Session Viewer
 */

import http from "http";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { createArenaAccount } from "./lib/account.js";
import { signInWithEmail, validateSession, getActiveAccount, getAllAccounts } from "./lib/auth.js";
import { sendChatMessage, getChatHistory } from "./lib/chat.js";
import { getSessionDetails } from "./lib/session.js";
import { ARENA_RECAPTCHA_BOOKMARKLET } from "./lib/recaptcha.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = process.env.PORT || 3000;
const HOST = "0.0.0.0";

const PUBLIC_DIR = path.join(__dirname, "public");

function sendJson(res, statusCode, data) {
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type"
  });
  res.end(JSON.stringify(data));
}

async function parseBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", chunk => { body += chunk; });
    req.on("end", () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (e) {
        resolve({});
      }
    });
    req.on("error", reject);
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);
  const pathname = url.pathname;

  if (req.method === "OPTIONS") {
    res.writeHead(204, {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type"
    });
    return res.end();
  }

  // GET /api/status - Get current session status & accounts
  if (pathname === "/api/status" && req.method === "GET") {
    const active = getActiveAccount();
    let sessionStatus = { valid: false };
    if (active && active.cookie) {
      sessionStatus = await validateSession(active.cookie);
    }
    return sendJson(res, 200, {
      activeAccount: active,
      session: sessionStatus,
      accounts: getAllAccounts(),
      history: getChatHistory(),
      bookmarklet: ARENA_RECAPTCHA_BOOKMARKLET
    });
  }

  // GET /api/session/:id - Get session details without opening arena.ai
  if (pathname.startsWith("/api/session/") && req.method === "GET") {
    const sessionId = pathname.replace("/api/session/", "").trim();
    try {
      const details = await getSessionDetails(sessionId);
      return sendJson(res, 200, details);
    } catch (e) {
      return sendJson(res, 500, { success: false, error: e.message });
    }
  }

  // POST /api/create-account - Create new temp account (SSE or standard)
  if (pathname === "/api/create-account" && req.method === "POST") {
    if (req.headers.accept && req.headers.accept.includes("text/event-stream")) {
      res.writeHead(200, {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
        "Access-Control-Allow-Origin": "*"
      });

      const sendEvent = (event, data) => {
        res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
      };

      try {
        const account = await createArenaAccount({
          onProgress: (msg) => sendEvent("progress", { message: msg })
        });
        sendEvent("success", { account });
      } catch (e) {
        sendEvent("error", { message: e.message });
      }
      return res.end();
    }

    try {
      const account = await createArenaAccount();
      return sendJson(res, 200, { success: true, account });
    } catch (e) {
      return sendJson(res, 500, { success: false, error: e.message });
    }
  }

  // POST /api/login - Sign in with existing credentials
  if (pathname === "/api/login" && req.method === "POST") {
    const { email, password } = await parseBody(req);
    try {
      const acc = await signInWithEmail(email, password);
      return sendJson(res, 200, { success: true, account: acc });
    } catch (e) {
      return sendJson(res, 400, { success: false, error: e.message });
    }
  }

  // POST /api/chat - Send chat message
  if (pathname === "/api/chat" && req.method === "POST") {
    const { message, token } = await parseBody(req);
    try {
      const result = await sendChatMessage({ message, token });
      return sendJson(res, result.success ? 200 : (result.needToken ? 403 : 500), result);
    } catch (e) {
      return sendJson(res, 500, { success: false, error: e.message });
    }
  }

  // Static files serving
  let filePath = path.join(PUBLIC_DIR, pathname === "/" ? "index.html" : pathname);
  if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
    const ext = path.extname(filePath);
    const mimeTypes = {
      ".html": "text/html",
      ".css": "text/css",
      ".js": "application/javascript",
      ".json": "application/json",
      ".svg": "image/svg+xml",
      ".png": "image/png"
    };
    res.writeHead(200, { "Content-Type": mimeTypes[ext] || "text/plain" });
    return fs.createReadStream(filePath).pipe(res);
  }

  // 404
  sendJson(res, 404, { error: "Not Found" });
});

server.listen(PORT, HOST, () => {
  console.log(`\n\x1b[32m🚀 RenaArena Web Dashboard aktif di http://${HOST}:${PORT}\x1b[0m`);
  console.log(`Buka di browser untuk mengelola akun dan chat Agent Mode secara visual.\n`);
});
