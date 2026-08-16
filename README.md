# Arena Agent - Auto Fboxmail ID Proxy + Full Cookie

Repo ini hasil praktek auto temp account tanpa titik + chat Agent Mode.

## Kenapa email tanpa titik?
Arena nge-normalize Gmail (titik & plus dihapus). Email kayak `marryjems12421@gmail.com` cuma punya 2 base di tempgbox jadi cepet "User already exists".
Solusi: pake `fboxmail.com` dari generator.email yang bisa custom username tanpa titik, contoh: `monicamabar10@fboxmail.com` (work manual bisa chat)

Format: nama Indo asli + angka tanpa titik
Contoh: `putriandini4821@fboxmail.com`, `rakawijaya10612@fboxmail.com`

## Proxy Residential ID
Pake OwlProxy custom_zone_ID biar IP Indonesia (loc=ID, colo=SIN):
- SG: 175.156.84.100 loc=SG
- ID: 103.247.22.224 loc=ID (Magelang area)
```
http://USERNAME_custom_zone_ID_st__city_sid_65229887_time_0:PASS@change5.owlproxy.com:7778
```

## Cookie Lengkap dari arena/agent
Wajib ambil 11 cookies setelah login + goto arena/agent:
```
arena_visit_id, user_country_code, arena-auth-prod-v1.0, arena-auth-prod-v1.1,
_ga, _ga_L5C4D55WJJ, _dd_s, cf_clearance, __cf_bm, ph_phc_..., _ga_DB32ZN1WHB
```

## Flow Auto
1. Generate fboxmail tanpa titik
2. GET /agent via ID proxy -> provisional_user_id
3. Mint recaptcha anchor->reload + anon signup
4. Magic-link -> poll inbox generator.email via WS wss://generator.email/notificon/ws?email=...
5. Follow callback redirect chain (merge Set-Cookie tiap hop) -> set-password Ppsm@xxxx
6. Warmup GET / + /agent -> /api/me -> simpan full cookie

File: `final-auto-fbox.mjs`, `fbox-full.mjs`

## Chat Agent Mode - Kenapa masih 403?
Recaptcha v3 score di headless ke-detect bot walau pake stealth + residential proxy.
Repo asli `firirumniaaa/agent` juga fallback ke bookmarklet manual:
```js
javascript:(async()=>{const t=await grecaptcha.enterprise.execute("6LeTGMcsAAAAALuIlkVwIxaAuZA8VledA6d3Nnb0",{action:"agentic_chat_submit"});await navigator.clipboard.writeText(t);alert("Token tercopy! Berlaku 2 menit")})()
```
Ambil token fresh di browser asli di https://arena.ai/agent (udah login), paste ke CLI.

File: `chat-with-manual-token.mjs`
```bash
node chat-with-manual-token.mjs --cookie-file fbox-final.json --token TOKEN --message "halo"
```
Response 200 {id} -> https://arena.ai/agent/{id}

## Akun yang berhasil (tanpa titik)
- monicamabar10@fboxmail.com / Ppsm@1919 (manual work chat)
- rakawijaya10612@fboxmail.com / Ppsm@4600 (auto via ID proxy)
Cookie ada di fbox-final.json (4208 char)

## Penting
Jangan pernah share PAT di chat. Revoke token yang ke-expose.
Push repo manual via SSH atau via GitHub web, jangan paste token di chat.
