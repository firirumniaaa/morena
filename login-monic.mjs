import { ProxyAgent, fetch as undiciFetch } from "undici";
const OWL_PROXY = "http://34F0U1duq790_custom_zone_SG_st__city_sid_65229887_time_0:2633659@change5.owlproxy.com:7778";
const agent = new ProxyAgent(OWL_PROXY);
const BASE="https://arena.ai";

async function login(email, password){
  const res = await undiciFetch(`${BASE}/nextjs-api/sign-in/email`, {
    dispatcher:agent,
    method:"POST",
    headers:{"Content-Type":"application/json","User-Agent":"Mozilla/5.0", Origin:BASE, Referer:BASE+"/agent"},
    body: JSON.stringify({email,password})
  });
  const txt = await res.text();
  console.log(`login ${email} status ${res.status} body ${txt.slice(0,800)}`);
  const setCookie = res.headers.getSetCookie?.() || [];
  console.log(`cookies ${setCookie.join("; ").slice(0,800)}`);
  // build jar header
  let jar = [];
  for(const c of setCookie){
    jar.push(c.split(";")[0]);
  }
  return {ok: res.status===200, cookie: jar.join("; "), body: txt};
}

const res = await login("monicamabar10@fboxmail.com", "Ppsm@1919");
console.log(res);
