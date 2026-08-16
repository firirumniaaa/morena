import { ProxyAgent, fetch as undiciFetch } from "undici";
const proxyUrl = "http://34F0U1duq790_custom_zone_SG_st__city_sid_65229887_time_0:2633659@change5.owlproxy.com:7778";
const agent = new ProxyAgent(proxyUrl);

const endpoints = [
  "/nextjs-api/sign-in",
  "/nextjs-api/sign-in/email",
  "/nextjs-api/auth/sign-in",
  "/nextjs-api/auth/login",
  "/nextjs-api/login",
  "/api/sign-in",
  "/api/auth/sign-in",
  "/api/auth/callback",
  "/nextjs-api/auth/callback",
  "/nextjs-api/sign-up",
  "/nextjs-api/sign-up/magic-link",
  "/nextjs-api/auth/set-password",
  "/nextjs-api/callback/email"
];

for(const ep of endpoints){
  let r = await undiciFetch(`https://arena.ai${ep}`, {dispatcher:agent, method:"GET", headers:{"User-Agent":"Mozilla/5.0"}});
  console.log(`${ep} GET ${r.status}`);
}

for(const ep of endpoints){
  let r = await undiciFetch(`https://arena.ai${ep}`, {dispatcher:agent, method:"POST", headers:{"Content-Type":"application/json","User-Agent":"Mozilla/5.0"}, body: JSON.stringify({})});
  let txt = await r.text();
  console.log(`\n${ep} POST ${r.status} ${txt.slice(0,500)}`);
}
