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
  if(!m) throw new Error("no data-x");
  const json = JSON.parse(Buffer.from(m[1], 'base64').toString());
  return {email: json.alias.alias, base: json.alias.base_email, deviceId, aliasId: json.alias.id};
}

async function getInbox(email){
  let r = await undiciFetch("https://tempgbox.net/api/proxy?route=inbox", {
    dispatcher:agent,
    method:"POST",
    headers:{"Content-Type":"application/json"},
    body: JSON.stringify({email})
  });
  let txt = await r.text();
  const m = txt.match(/data-x="([^"]+)"/);
  if(m){
    try{
      const json = JSON.parse(Buffer.from(m[1], 'base64').toString());
      return json;
    }catch(e){
      console.log("decode fail", txt.slice(0,500));
      return null;
    }
  }
  console.log("no data-x in inbox", txt.slice(0,1000));
  return null;
}

const {email, base, deviceId} = await genEmail();
console.log(`Generated ${email} base ${base} device ${deviceId.slice(0,10)}...`);

console.log("\nPoll inbox initially...");
let inbox = await getInbox(email);
console.log(JSON.stringify(inbox, null,2).slice(0,2000));

// Now we need to simulate arena sending email? We can send test via maybe not.
// Instead we can just wait and show inbox empty.

console.log("\nFull flow would now use this email for arena magic link");
