import { ProxyAgent, fetch as undiciFetch } from "undici";
const proxyUrl = "http://34F0U1duq790_custom_zone_SG_st__city_sid_65229887_time_0:2633659@change5.owlproxy.com:7778";
const agent = new ProxyAgent(proxyUrl);

function randomDeviceId(){ return [...Array(64)].map(()=>Math.floor(Math.random()*16).toString(16)).join(''); }

async function genEmail(){
  const deviceId = randomDeviceId();
  let r = await undiciFetch("https://tempgbox.net/api/proxy?route=generate", {
    dispatcher:agent,
    method:"POST",
    headers:{"Content-Type":"application/json"},
    body: JSON.stringify({variant:"random", device_id: deviceId})
  });
  let txt = await r.text();
  const m = txt.match(/data-x="([^"]+)"/);
  const json = JSON.parse(Buffer.from(m[1], 'base64').toString());
  return {email: json.alias.alias, base: json.alias.base_email, deviceId, raw: json};
}

async function getInbox(email, deviceId){
  // try with device_id in body
  let r = await undiciFetch("https://tempgbox.net/api/proxy?route=inbox", {
    dispatcher:agent,
    method:"POST",
    headers:{"Content-Type":"application/json"},
    body: JSON.stringify({email, device_id: deviceId})
  });
  let txt = await r.text();
  console.log(`inbox with device_id status ${r.status} body ${txt.slice(0,1500)}`);
  const m = txt.match(/data-x="([^"]+)"/);
  if(m){
    try{
      const j = JSON.parse(Buffer.from(m[1], 'base64').toString());
      console.log(JSON.stringify(j, null,2).slice(0,3000));
      return j;
    }catch{}
  }
  // try without device_id but with cookie? maybe need auth via device_id header?
}

const {email, base, deviceId} = await genEmail();
console.log(`Generated ${email} base ${base}`);

await getInbox(email, deviceId);

// Also try list messages endpoint?
let r = await undiciFetch("https://tempgbox.net/api/proxy?route=messages", {
  dispatcher:agent,
  method:"POST",
  headers:{"Content-Type":"application/json"},
  body: JSON.stringify({email, device_id: deviceId})
});
console.log(`\nmessages route ${r.status} ${await r.text().then(t=>t.slice(0,1000))}`);
