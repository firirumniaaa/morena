import { ProxyAgent, fetch as undiciFetch } from "undici";

let r = await fetch("https://www.gmailnator.com/", {headers:{"User-Agent":"Mozilla/5.0"}});
let txt = await r.text();
console.log(`status ${r.status} len ${txt.length}`);
console.log(txt.slice(0,3000));
