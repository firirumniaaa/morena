import { ProxyAgent, fetch as undiciFetch } from "undici";

const baseUser = "34F0U1duq790";
const pass = "2633659";
const host = "change5.owlproxy.com:7778";

async function test(zone){
  const user = `${baseUser}_custom_zone_${zone}_st__city_sid_65229887_time_0`;
  const proxyUrl = `http://${user}:${pass}@${host}`;
  const agent = new ProxyAgent(proxyUrl);
  try{
    let r = await undiciFetch("https://api.ipify.org?format=json", {dispatcher:agent, signal:AbortSignal.timeout(10000)});
    let txt = await r.text();
    console.log(`${zone} -> ${txt}`);
    let r2 = await undiciFetch("https://arena.ai/cdn-cgi/trace", {dispatcher:agent, signal:AbortSignal.timeout(10000)});
    let txt2 = await r2.text();
    const loc = txt2.split("\n").find(l=>l.startsWith("loc="));
    const colo = txt2.split("\n").find(l=>l.startsWith("colo="));
    const ip = txt2.split("\n").find(l=>l.startsWith("ip="));
    console.log(`  ${ip} ${loc} ${colo}`);
  }catch(e){
    console.log(`${zone} fail ${e.message.slice(0,200)}`);
  }
}

await test("SG");
await test("ID");
await test("US");
await test("GB");
await test("DE");
