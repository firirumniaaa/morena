import { ProxyAgent, fetch as undiciFetch } from "undici";
import { CookieJar } from "./cookieJar.mjs";

const proxyUrl = "http://34F0U1duq790_custom_zone_SG_st__city_sid_65229887_time_0:2633659@change5.owlproxy.com:7778";
const agent = new ProxyAgent(proxyUrl);

class Jar extends CookieJar {}
async function fetchWithJar(jar, url, init={}){
  const headers = new Headers(init.headers);
  const c = jar.header();
  if(c && !headers.has("cookie")) headers.set("Cookie", c);
  const res = await undiciFetch(url, {...init, headers, dispatcher:agent, redirect:"manual"});
  jar.mergeResponse(res);
  return res;
}

async function gen(variant){
  const jar = new Jar();
  let r = await fetchWithJar(jar, "https://www.emailnator.com/", {headers:{"User-Agent":"Mozilla/5.0"}});
  let xsrf = jar.get("XSRF-TOKEN");
  const decoded = decodeURIComponent(xsrf);
  let r2 = await fetchWithJar(jar, "https://www.emailnator.com/generate-email", {
    method:"POST",
    headers:{"Content-Type":"application/json","User-Agent":"Mozilla/5.0","X-XSRF-TOKEN":decoded,"X-Requested-With":"XMLHttpRequest",Origin:"https://www.emailnator.com",Referer:"https://www.emailnator.com/"},
    body: JSON.stringify({email:[variant]})
  });
  let txt = await r2.text();
  console.log(`\n${variant} => ${r2.status} ${txt.slice(0,500)}`);
}

await gen("domain");
await gen("plusGmail");
await gen("dotGmail");
await gen("googleMail");
