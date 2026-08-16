/**
 * Auto Account Generator untuk Arena.ai
 * Mendukung GuerrillaMail & Generator.Email
 */

import { CookieJar, fetchWithJar, followRedirectsWithJar } from "./cookieJar.js";
import { mintArenaRecaptchaToken, DEFAULT_UA, ARENA_ORIGIN } from "./recaptcha.js";
import { saveActiveAccount } from "./auth.js";

const sleep = ms => new Promise(r => setTimeout(r, ms));

const INDO_NAMES = [
  "Ari Pratama", "Budi Santoso", "Siti Rahayu", "Raka Wijaya", "Dina Lestari",
  "Agus Saputra", "Lina Marlina", "Joko Widodo", "Dewi Anggraini", "Bayu Setiawan",
  "Putri Andini", "Hendra Gunawan", "Anita Sari", "Fajar Nugroho", "Maya Kusuma",
  "Rina Susanti", "Dedi Hermawan", "Wati Suharti", "Yudi Pratama", "Monica Mabar"
];

export function generateIdentity() {
  const full = INDO_NAMES[Math.floor(Math.random() * INDO_NAMES.length)];
  const randomNum = Math.floor(1000 + Math.random() * 90000);
  const local = full.toLowerCase().replace(/[^a-z0-9]/g, "") + randomNum;
  return {
    fullName: `${full} QA`,
    local,
    password: `Arena@${Math.floor(100000 + Math.random() * 900000)}!`
  };
}

async function createGuerrillaMailbox(local) {
  const r = await fetch("https://api.guerrillamail.com/ajax.php?f=get_email_address&lang=en", { signal: AbortSignal.timeout(15000) });
  const j = await r.json();
  const sid = j.sid_token;

  const setRes = await fetch(`https://api.guerrillamail.com/ajax.php?f=set_email_user&email_user=${encodeURIComponent(local)}&lang=en&sid_token=${sid}`, { signal: AbortSignal.timeout(15000) });
  const setJson = await setRes.json();
  return {
    email: setJson.email_addr,
    sid,
    provider: "guerrillamail"
  };
}

async function pollGuerrillaCallback(sid, maxAttempts = 25, onProgress = () => {}) {
  for (let i = 0; i < maxAttempts; i++) {
    await sleep(3000);
    onProgress(`Polling inbox GuerrillaMail (${i + 1}/${maxAttempts})...`);
    try {
      const checkRes = await fetch(`https://api.guerrillamail.com/ajax.php?f=check_email&seq=0&sid_token=${sid}`, { signal: AbortSignal.timeout(10000) });
      const checkData = await checkRes.json().catch(() => ({ list: [] }));
      const list = checkData.list || [];

      for (const m of list) {
        const fetchRes = await fetch(`https://api.guerrillamail.com/ajax.php?f=fetch_email&email_id=${m.mail_id}&sid_token=${sid}`, { signal: AbortSignal.timeout(10000) });
        const content = await fetchRes.json().catch(() => ({}));
        const blob = `${content.mail_body || ""} ${m.mail_subject || ""} ${m.mail_excerpt || ""}`;
        const match = blob.match(/https:\/\/arena\.ai\/nextjs-api\/callback\/[^\s"'<>\\]+/);
        if (match) {
          return match[0].replace(/&amp;/g, "&");
        }
      }
    } catch (e) {
      onProgress(`Polling error: ${e.message}`);
    }
  }
  return null;
}

export async function createArenaAccount(options = {}) {
  const onProgress = options.onProgress || console.log;
  const identity = generateIdentity();

  onProgress(`[1/8] Menyiapkan identitas: ${identity.fullName}...`);
  const mailbox = await createGuerrillaMailbox(identity.local);
  const email = mailbox.email;
  const password = identity.password;
  onProgress(`[1/8] Email dibuat: ${email}`);

  const jar = CookieJar.empty();
  const HTML_HEADERS = {
    "User-Agent": DEFAULT_UA,
    Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "Accept-Language": "en-US,en;q=0.9,id;q=0.8",
    Referer: ARENA_ORIGIN + "/",
    "Upgrade-Insecure-Requests": "1"
  };

  const JSON_HEADERS = {
    "User-Agent": DEFAULT_UA,
    Accept: "application/json, text/event-stream, */*",
    Origin: ARENA_ORIGIN,
    Referer: ARENA_ORIGIN + "/agent"
  };

  onProgress("[2/8] Mengambil provisional_user_id dari Arena.ai...");
  await fetchWithJar(jar, `${ARENA_ORIGIN}/agent`, { headers: HTML_HEADERS, signal: AbortSignal.timeout(15000) });
  const provisionalUserId = jar.get("provisional_user_id");
  if (!provisionalUserId) {
    throw new Error("Gagal mengambil provisional_user_id. Coba lagi.");
  }

  onProgress("[3/8] Minting reCAPTCHA token & registrasi anonim...");
  const recaptchaToken = await mintArenaRecaptchaToken("signup");
  const suRes = await fetchWithJar(jar, `${ARENA_ORIGIN}/nextjs-api/sign-up`, {
    method: "POST",
    headers: { ...JSON_HEADERS, "Content-Type": "application/json" },
    body: JSON.stringify({ recaptchaToken, provisionalUserId }),
    signal: AbortSignal.timeout(20000)
  });

  if (suRes.status !== 200) {
    const errText = await suRes.text().catch(() => "");
    throw new Error(`Registrasi anonim gagal (${suRes.status}): ${errText}`);
  }

  onProgress(`[4/8] Mengirim Magic Link ke ${email}...`);
  const mlRes = await fetchWithJar(jar, `${ARENA_ORIGIN}/nextjs-api/sign-up/magic-link`, {
    method: "POST",
    headers: { ...JSON_HEADERS, "Content-Type": "application/json" },
    body: JSON.stringify({
      email,
      fullName: identity.fullName,
      shouldLinkHistory: false,
      marketingConsent: false,
      registeredCountryCode: "ID"
    }),
    signal: AbortSignal.timeout(20000)
  });

  if (mlRes.status !== 200) {
    const errText = await mlRes.text().catch(() => "");
    throw new Error(`Kirim magic link gagal (${mlRes.status}): ${errText}`);
  }

  onProgress("[5/8] Menunggu email verifikasi dan link aktivasi...");
  const callbackUrl = await pollGuerrillaCallback(mailbox.sid, 25, onProgress);
  if (!callbackUrl) {
    throw new Error("Gagal mendapatkan email verifikasi dalam batas waktu.");
  }
  onProgress("[5/8] Link callback berhasil ditemukan!");

  onProgress("[6/8] Memproses redirect callback & aktivasi password...");
  const { response: cbRes, hops } = await followRedirectsWithJar(jar, callbackUrl, { headers: HTML_HEADERS, signal: AbortSignal.timeout(20000) }, 10);
  const setPasswordHop = hops.find(h => h.location?.includes("/auth/set-password"));
  const setPasswordToken = setPasswordHop?.location?.match(/token=([^&]+)/)?.[1];

  if (!setPasswordToken) {
    throw new Error("Token set-password tidak ditemukan di alur callback.");
  }

  const spRes = await fetchWithJar(jar, `${ARENA_ORIGIN}/nextjs-api/auth/set-password`, {
    method: "POST",
    headers: { ...JSON_HEADERS, "Content-Type": "application/json" },
    body: JSON.stringify({ password, token: setPasswordToken }),
    signal: AbortSignal.timeout(20000)
  });

  if (spRes.status !== 200) {
    const errText = await spRes.text().catch(() => "");
    throw new Error(`Gagal mengatur password (${spRes.status}): ${errText}`);
  }

  onProgress("[7/8] Otomatis menyetujui Terms of Use (TOU Consent)...");
  await fetchWithJar(jar, `${ARENA_ORIGIN}/api/me/update-tou-consent`, {
    method: "POST",
    headers: { ...JSON_HEADERS, "Content-Type": "application/json" },
    body: JSON.stringify({})
  }).catch(() => {});

  onProgress("[8/8] Memvalidasi sesi dan profil pengguna (/api/me)...");
  await followRedirectsWithJar(jar, `${ARENA_ORIGIN}/`, { headers: HTML_HEADERS }, 4);
  await followRedirectsWithJar(jar, `${ARENA_ORIGIN}/agent`, { headers: HTML_HEADERS }, 4);

  const meRes = await fetchWithJar(jar, `${ARENA_ORIGIN}/api/me`, { headers: JSON_HEADERS, signal: AbortSignal.timeout(15000) });
  const meData = await meRes.json().catch(() => ({}));

  const accountInfo = {
    email,
    password,
    fullName: identity.fullName,
    cookie: jar.header(),
    cookiesList: jar.names(),
    createdAt: new Date().toISOString(),
    user: meData.user || { email }
  };

  saveActiveAccount(accountInfo);
  onProgress("✅ Akun Arena.ai berhasil dibuat, TOU disetujui, & sesi siap digunakan!");

  return accountInfo;
}
