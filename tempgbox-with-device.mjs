import { ProxyAgent, fetch as undiciFetch } from "undici";
const proxyUrl = "http://34F0U1duq790_custom_zone_SG_st__city_sid_65229887_time_0:2633659@change5.owlproxy.com:7778";
const agent = new ProxyAgent(proxyUrl);

function randomDeviceId(){
  return [...Array(64)].map(()=>Math.floor(Math.random()*16).toString(16)).join('');
}

for(let i=0;i<3;i++){
  const deviceId = randomDeviceId();
  console.log(`\nTrying device_id ${deviceId.slice(0,20)}...`);
  let r = await undiciFetch("https://tempgbox.net/api/proxy?route=generate", {
    dispatcher:agent,
    method:"POST",
    headers:{"Content-Type":"application/json", "X-Device-Id": deviceId, "X-Device-ID": deviceId},
    body: JSON.stringify({variant:"random", device_id: deviceId, deviceId: deviceId})
  });
  let txt = await r.text();
  console.log(`status ${r.status} ${txt.slice(0,1000)}`);
}
