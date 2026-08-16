#!/usr/bin/env node

/**
 * RenaArena - CLI Toolkit untuk Arena.ai Agent Mode
 */

import readline from "readline";
import { createArenaAccount } from "./lib/account.js";
import { signInWithEmail, validateSession, getActiveAccount, getAllAccounts } from "./lib/auth.js";
import { sendChatMessage, getChatHistory } from "./lib/chat.js";
import { getSessionDetails } from "./lib/session.js";
import { ARENA_RECAPTCHA_BOOKMARKLET } from "./lib/recaptcha.js";

const rl = () => readline.createInterface({ input: process.stdin, output: process.stdout });
const prompt = (query) => {
  const r = rl();
  return new Promise(resolve => r.question(query, ans => { r.close(); resolve(ans.trim()); }));
};

function printBanner() {
  console.log(`
\x1b[36m╔══════════════════════════════════════════════════════════════╗
║               🌟 RenaArena - Arena.ai Toolkit 🌟            ║
║        Auto Account • Session Manager • Agent Mode Chat      ║
╚══════════════════════════════════════════════════════════════╝\x1b[0m
`);
}

function parseArgs() {
  const args = process.argv.slice(2);
  const flags = {};
  let command = null;

  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a.startsWith("--")) {
      const key = a.slice(2);
      const next = args[i + 1];
      if (next && !next.startsWith("--")) {
        flags[key] = next;
        i++;
      } else {
        flags[key] = true;
      }
    } else if (!command) {
      command = a;
    }
  }

  return { command, flags, raw: args };
}

async function handleCreate() {
  console.log("\n\x1b[33m⚡ Memulai pembuatan akun baru Arena.ai secara otomatis...\x1b[0m\n");
  try {
    const account = await createArenaAccount({
      onProgress: (msg) => console.log(`  \x1b[32m>\x1b[0m ${msg}`)
    });
    console.log("\n\x1b[32m══════════════════════════════════════════════════════════════");
    console.log("🎉 Akun Berhasil Dibuat!");
    console.log(`📧 Email    : ${account.email}`);
    console.log(`🔑 Password : ${account.password}`);
    console.log(`👤 Nama     : ${account.fullName}`);
    console.log(`🍪 Sesi     : Tersimpan di active-account.json`);
    console.log("══════════════════════════════════════════════════════════════\x1b[0m");
  } catch (e) {
    console.error(`\n\x1b[31m❌ Gagal membuat akun: ${e.message}\x1b[0m`);
  }
}

async function handleLogin(emailArg, passwordArg) {
  let email = emailArg;
  let password = passwordArg;

  if (!email) email = await prompt("📧 Masukkan Email: ");
  if (!password) password = await prompt("🔑 Masukkan Password: ");

  if (!email || !password) {
    console.error("\x1b[31m❌ Email dan password harus diisi\x1b[0m");
    return;
  }

  console.log("\n\x1b[33m⏳ Memproses login ke Arena.ai...\x1b[0m");
  try {
    const acc = await signInWithEmail(email, password);
    console.log(`\n\x1b[32m✅ Login berhasil! Pengguna: ${acc.user?.email || acc.email}\x1b[0m`);
    console.log("🍪 Sesi diperbarui di active-account.json");
  } catch (e) {
    console.error(`\n\x1b[31m❌ Login gagal: ${e.message}\x1b[0m`);
  }
}

async function handleCheck() {
  const acc = getActiveAccount();
  if (!acc || !acc.cookie) {
    console.log("\x1b[31m❌ Belum ada sesi akun aktif. Buat akun baru atau login terlebih dahulu.\x1b[0m");
    return;
  }

  console.log(`\n\x1b[33m🔍 Memeriksa sesi akun: ${acc.email || "Unknown"}...\x1b[0m`);
  const check = await validateSession(acc.cookie);
  if (check.valid) {
    console.log("\x1b[32m✅ Sesi AKTIF dan Valid!\x1b[0m");
    console.log(`   User ID : ${check.user?.id}`);
    console.log(`   Email   : ${check.user?.email}`);
  } else {
    console.log(`\x1b[31m❌ Sesi tidak valid / expired (${check.message || check.status})\x1b[0m`);
    if (acc.email && acc.password) {
      console.log("💡 Mencoba login ulang otomatis...");
      try {
        await signInWithEmail(acc.email, acc.password);
        console.log("\x1b[32m✅ Berhasil login ulang & sesi diperbarui!\x1b[0m");
      } catch (e) {
        console.log(`\x1b[31m❌ Login ulang gagal: ${e.message}\x1b[0m`);
      }
    }
  }
}

async function handleChat(messageArg, tokenArg) {
  let message = messageArg;
  let token = tokenArg;

  if (!message) {
    message = await prompt("💬 Pesan untuk Agent Mode: ");
  }

  if (!message || !message.trim()) {
    console.log("\x1b[31m❌ Pesan tidak boleh kosong\x1b[0m");
    return;
  }

  console.log(`\n\x1b[33m🚀 Mengirim pesan ke Arena.ai Agent Mode...\x1b[0m`);
  let res = await sendChatMessage({ message, token });

  if (res.success) {
    console.log("\n\x1b[32m══════════════════════════════════════════════════════════════");
    console.log("🎉 CHAT BERHASIL DIBUAT!");
    console.log(`🆔 Session ID : ${res.sessionId}`);
    console.log(`🔗 URL Sesi    : ${res.sessionUrl}`);
    console.log("══════════════════════════════════════════════════════════════\x1b[0m");
    console.log(`\nJalankan 'node cli.js view ${res.sessionId}' untuk membaca respons langsung di terminal.`);
    return;
  }

  if (res.needToken) {
    console.log("\n\x1b[33m⚠️  reCAPTCHA Enterprise memerlukan token dari browser asli.\x1b[0m");
    console.log("📌 Cara mendapatkan token dalam 5 detik:");
    console.log(" 1. Buka https://arena.ai/agent di browser");
    console.log(" 2. Buat bookmark baru dengan URL berikut:");
    console.log(`\x1b[36m${ARENA_RECAPTCHA_BOOKMARKLET}\x1b[0m`);
    console.log(" 3. Klik bookmark di halaman arena.ai/agent (token akan otomatis tercopy)");
    console.log(" 4. Tempelkan token di bawah ini:\n");

    const manualToken = await prompt("🔑 Tempel Token reCAPTCHA: ");
    if (manualToken && manualToken.trim()) {
      console.log("\n⏳ Mencoba mengirim ulang dengan token reCAPTCHA...");
      const retryRes = await sendChatMessage({ message, token: manualToken.trim() });
      if (retryRes.success) {
        console.log("\n\x1b[32m🎉 CHAT BERHASIL DIBUAT!\x1b[0m");
        console.log(`🆔 Session ID : ${retryRes.sessionId}`);
        console.log(`🔗 URL Sesi    : ${retryRes.sessionUrl}`);
        console.log(`\nJalankan 'node cli.js view ${retryRes.sessionId}' untuk membaca isi sesi di terminal.`);
        return;
      } else {
        console.log(`\x1b[31m❌ Gagal: ${retryRes.error}\x1b[0m`);
      }
    }
  } else {
    console.log(`\x1b[31m❌ Error: ${res.error}\x1b[0m`);
  }
}

async function handleViewSession(sessionIdArg) {
  let sessionId = sessionIdArg;
  if (!sessionId) {
    sessionId = await prompt("🆔 Masukkan Session ID (kosongkan untuk sesi terakhir): ");
  }

  console.log(`\n\x1b[33m🔍 Mengambil data sesi langsung dari server tanpa membuka arena.ai...\x1b[0m`);
  try {
    const data = await getSessionDetails(sessionId);
    if (data.success) {
      console.log("\n\x1b[32m══════════════════════════════════════════════════════════════");
      console.log(`📄 Judul Sesi  : ${data.title}`);
      console.log(`🆔 Session ID  : ${data.sessionId}`);
      console.log(`⏰ Diambil     : ${data.fetchedAt}`);
      console.log("══════════════════════════════════════════════════════════════\x1b[0m\n");

      if (data.textParts && data.textParts.length > 0) {
        console.log("\x1b[36m💬 Percakapan & Cuplikan Respons:\x1b[0m");
        data.textParts.forEach((t, i) => {
          console.log(`  [${i + 1}] ${t}`);
        });
      } else {
        console.log("Belum ada respons teks tercatat pada sesi ini.");
      }
    } else {
      console.log(`\x1b[31m❌ ${data.error || "Gagal mengambil sesi."}\x1b[0m`);
    }
  } catch (e) {
    console.error(`\x1b[31m❌ Error: ${e.message}\x1b[0m`);
  }
}

function handleBookmarklet() {
  console.log("\n\x1b[36m══════════ BOOKMARKLET TOKEN RECAPTCHA ══════════\x1b[0m\n");
  console.log("Salin kode di bawah ini lalu jadikan URL bookmark di browser Anda:\n");
  console.log(`\x1b[33m${ARENA_RECAPTCHA_BOOKMARKLET}\x1b[0m\n`);
  console.log("Cara pakai: Buka arena.ai/agent -> klik bookmark -> token tersalin ke clipboard!");
}

function handleAccounts() {
  const accounts = getAllAccounts();
  console.log("\n\x1b[36m══════════ DAFTAR AKUN TERSIMPAN ══════════\x1b[0m\n");
  if (accounts.length === 0) {
    console.log("Belum ada akun tersimpan.");
    return;
  }
  accounts.forEach((acc, i) => {
    console.log(`[${i + 1}] ${acc.email} | Pass: ${acc.password || "N/A"} | Dibuat: ${acc.createdAt || acc.updatedAt || "-"}`);
  });
}

function handleHistory() {
  const history = getChatHistory();
  console.log("\n\x1b[36m══════════ RIWAYAT CHAT AGENT ══════════\x1b[0m\n");
  if (history.length === 0) {
    console.log("Belum ada riwayat chat.");
    return;
  }
  history.slice(0, 15).forEach((h, i) => {
    console.log(`[${i + 1}] ${h.message?.slice(0, 40)}... (ID: ${h.id})`);
    console.log(`    🔗 ${h.url} (${h.createdAt})`);
  });
}

async function interactiveMenu() {
  printBanner();
  while (true) {
    console.log(`
Pilih menu:
  \x1b[32m1.\x1b[0m ⚡ Buat Akun Arena.ai Otomatis (Auto Temp Account)
  \x1b[32m2.\x1b[0m 💬 Kirim Pesan ke Agent Mode (Chat)
  \x1b[32m3.\x1b[0m 🔍 Buka & Baca Sesi di Terminal (Tanpa Buka Arena.ai)
  \x1b[32m4.\x1b[0m 🔍 Cek Status Sesi Aktif (/api/me)
  \x1b[32m5.\x1b[0m 🔐 Login Akun yang Sudah Ada
  \x1b[32m6.\x1b[0m 📋 Lihat Daftar Akun Tersimpan
  \x1b[32m7.\x1b[0m 📜 Lihat Riwayat Chat Session
  \x1b[32m8.\x1b[0m 🔖 Tampilkan Kode Bookmarklet reCAPTCHA
  \x1b[31m0.\x1b[0m Keluar
`);
    const choice = await prompt("Pilihan [0-8]: ");

    if (choice === "1") await handleCreate();
    else if (choice === "2") await handleChat();
    else if (choice === "3") await handleViewSession();
    else if (choice === "4") await handleCheck();
    else if (choice === "5") await handleLogin();
    else if (choice === "6") handleAccounts();
    else if (choice === "7") handleHistory();
    else if (choice === "8") handleBookmarklet();
    else if (choice === "0" || choice.toLowerCase() === "exit") {
      console.log("\nSampai jumpa! 👋\n");
      break;
    } else {
      console.log("\x1b[31mPilihan tidak valid\x1b[0m");
    }
  }
}

async function main() {
  const { command, flags, raw } = parseArgs();

  if (!command || command === "menu" || command === "interactive") {
    await interactiveMenu();
    return;
  }

  if (command === "create" || command === "temp") {
    await handleCreate();
  } else if (command === "login") {
    await handleLogin(raw[1], raw[2]);
  } else if (command === "check") {
    await handleCheck();
  } else if (command === "chat") {
    await handleChat(flags.message || flags.m || raw[1], flags.token || flags.t);
  } else if (command === "view" || command === "read") {
    await handleViewSession(raw[1]);
  } else if (command === "bookmarklet" || command === "token") {
    handleBookmarklet();
  } else if (command === "accounts" || command === "list") {
    handleAccounts();
  } else if (command === "history") {
    handleHistory();
  } else if (command === "help" || flags.help) {
    printBanner();
    console.log(`
Penggunaan:
  node cli.js                     Jalankan menu interaktif
  node cli.js create              Buat akun temp baru otomatis
  node cli.js login <email> <pass> Login akun yang ada
  node cli.js check               Cek validitas sesi aktif
  node cli.js chat --message ".." Kirim chat ke Agent Mode
  node cli.js view [sessionId]    Buka isi sesi di terminal tanpa ke arena.ai
  node cli.js bookmarklet         Tampilkan kode bookmarklet
  node cli.js accounts            Lihat semua akun tersimpan
  node cli.js history             Lihat riwayat sesi chat
`);
  } else {
    console.log(`Perintah '${command}' tidak dikenali. Jalankan 'node cli.js help' untuk bantuan.`);
  }
}

main();
