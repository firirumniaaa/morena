# 🌟 RenaArena - Arena.ai Agent Mode Toolkit

Toolkit otomatisasi lengkap untuk **Arena.ai (Agent Mode)** yang mendukung pembuatan akun sementara (*Auto Temp Account*), manajemen sesi & *cookies*, antarmuka chat terminal (CLI), serta *Web Dashboard* lokal dengan fitur **Session Viewer** tanpa perlu membuka situs Arena.ai secara manual.

---

## 🚀 Fitur Utama

- ⚡ **Auto Temp Account (100% Otomatis)**: Membuat akun Arena.ai baru dalam hitungan detik tanpa verifikasi manual. Alur registrasi anonim, pengiriman *magic link*, penerimaan email via inbox sementara, penyetelan password, persetujuan Terms of Use (TOU Consent), hingga *session warmup* dilakukan secara terprogram.
- 🔐 **Session & Auth Manager**: Mendukung validasi sesi (`/api/me`), penyimpanan akun di `accounts.json`, dan login ulang otomatis jika *cookies* kedaluwarsa.
- 💬 **Arena Agent Mode Chat**: Mengirim instruksi / tugas ke backend Arena (`/nextjs-api/stream/create-chat`) dan menghasilkan sesi chat interaktif.
- 🔍 **Local Session Viewer (Tanpa Buka Arena.ai)**: Membaca, memparsing, dan menampilkan isi percakapan & cuplikan respons Agent Mode langsung di terminal (`node cli.js view`) atau melalui Web Dashboard lokal.
- 🌐 **Web Dashboard UI**: Antarmuka visual berbasis web lokal (`npm run web`) untuk membuat akun dengan *live progress stream*, mengelola sesi, mengirim prompt, dan membaca percakapan sesi secara visual.
- 🛡️ **reCAPTCHA Enterprise & Bookmarklet Helper**: Dilengkapi *server-side token minter* serta *1-click bookmarklet* untuk mengatasi proteksi reCAPTCHA skor tinggi.

---

## 📦 Instalasi

Pastikan telah menginstal **Node.js (v18+)**:

```bash
# Clone repository
git clone https://github.com/firirumniaaa/renaarena.git
cd renaarena

# Install dependensi
npm install
```

---

## 🎮 Cara Penggunaan

### 1. Menu Interaktif (CLI)
Jalankan menu interaktif dengan perintah:
```bash
npm start
# atau
node cli.js
```

### 2. Buat Akun Arena.ai Baru Otomatis
```bash
npm run create
# atau
node cli.js create
```
Akun dan *session cookies* yang berhasil dibuat akan otomatis tersimpan di `active-account.json`.

### 3. Cek Status Sesi Aktif
```bash
npm run check
# atau
node cli.js check
```

### 4. Login dengan Akun yang Sudah Ada
```bash
npm run login
# atau
node cli.js login email@domain.com Password123!
```

### 5. Chat ke Arena.ai Agent Mode
```bash
npm run chat -- --message "Buatkan aplikasi Todo sederhana dengan HTML dan JS"
# atau
node cli.js chat --message "Analisis tren AI tahun ini"
```

### 6. Buka & Baca Isi Sesi (Tanpa Buka Situs Arena.ai)
```bash
node cli.js view [sessionId]
```
Jika `sessionId` dikosongkan, perintah ini akan otomatis membaca sesi terakhir yang tersimpan di `last-session.json`.

### 7. Jalankan Web Dashboard
```bash
npm run web
```
Buka browser di `http://localhost:3000` untuk mengakses dashboard visual.

---

## 🔑 Mengatasi reCAPTCHA 403 (Bookmarklet)

Arena.ai menggunakan **Google reCAPTCHA Enterprise** dengan verifikasi aksi `agentic_chat_submit`. Jika permintaan chat otomatis ditolak dengan pesan `403 recaptcha validation failed`, gunakan Bookmarklet praktis berikut:

1. Buat bookmark baru di browser (Chrome / Edge / Firefox / Brave).
2. Isi URL bookmark dengan kode berikut:
```javascript
javascript:(async()=>{try{const t=await grecaptcha.enterprise.execute("6LeTGMcsAAAAALuIlkVwIxaAuZA8VledA6d3Nnb0",{action:"agentic_chat_submit"});await navigator.clipboard.writeText(t);alert("✅ Token reCAPTCHA berhasil disalin!\n\nBerlaku ~2 menit. Tempel sekarang di CLI / Web Dashboard.");}catch(e){prompt("Salin token ini:",await grecaptcha.enterprise.execute("6LeTGMcsAAAAALuIlkVwIxaAuZA8VledA6d3Nnb0",{action:"agentic_chat_submit"}))}})()
```
3. Buka halaman `https://arena.ai/agent` di browser (dalam keadaan login).
4. Klik bookmark tersebut. Token reCAPTCHA fresh (skor 0.9) akan **otomatis tersalin ke clipboard**.
5. Tempelkan token tersebut di CLI atau Web Dashboard saat diminta.

---

## 📁 Struktur Proyek

```text
renaarena/
├── lib/
│   ├── account.js      # Auto temp account generator & mailbox poller
│   ├── auth.js         # Session validation (/api/me) & login manager
│   ├── chat.js         # API stream client (/nextjs-api/stream/create-chat)
│   ├── cookieJar.js    # Cookie jar handler & HTTP redirect follower
│   ├── proxy.js        # Residential proxy agent dispatcher
│   ├── recaptcha.js   # reCAPTCHA minter & bookmarklet definition
│   └── session.js      # Local session parser & reader
├── public/
│   └── index.html      # Frontend Web Dashboard (Dark Mode UI)
├── cli.js              # Command Line Interface utama
├── server.js           # Server Web Dashboard lokal (Port 3000)
├── active-account.json # Sesi akun aktif yang sedang digunakan
├── accounts.json       # Database akun tersimpan
├── package.json        # Dependensi & NPM scripts
└── README.md           # Dokumentasi proyek
```

---

## 📄 Lisensi
ISC License.
