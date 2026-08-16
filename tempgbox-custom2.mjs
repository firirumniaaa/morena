import { ProxyAgent, fetch as undiciFetch } from "undici";
const proxyUrl = "http://34F0U1duq790_custom_zone_SG_st__city_sid_65229887_time_0:2633659@change5.owlproxy.com:7778";
const agent = new ProxyAgent(proxyUrl);

async function tryGen(payload){
  let r = await undiciFetch("https://tempgbox.net/api/proxy?route=generate", {
    dispatcher:agent,
    method:"POST",
    headers:{"Content-Type":"application/json"},
    body: JSON.stringify(payload)
  });
  let txt = await r.text();
  console.log(`\nPayload ${JSON.stringify(payload)} => ${r.status}`);
  try{
    // txt is <div data-x="base64"></div> -> extract
    const m = txt.match(/data-x="([^"]+)"/);
    if(m){
      const b64 = m[1];
      const pad = b64.length%4;
      const json = Buffer.from(b64 + (pad?"=".repeat(4-pad):""), 'base64').toString();
      console.log(json.slice(0,1000));
    }else{
      console.log(txt.slice(0,1000));
    }
  }catch(e){ console.log(txt.slice(0,500)); }
}

await tryGen({variant:"custom", prefix:"budisantoso"});
await tryGen({variant:"custom", custom_username:"budisantoso"});
await tryGen({variant:"custom", prefix:"budisantoso4821"});
await tryGen({variant:"custom", prefix:"aripratama", custom_username:"aripratama"});
await tryGen({variant:"random", prefix:"budisantoso"});
await tryGen({variant:"random"});

// list valid choices: maybe from error message
// try to get openapi?
let r = await undiciFetch("https://api.tempgbox.net/docs", {dispatcher:agent});
console.log(`\n docs ${r.status} ${await r.text().then(t=>t.slice(0,2000))}`);
