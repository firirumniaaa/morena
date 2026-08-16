import puppeteer from "puppeteer";

const proxyHost = "change5.owlproxy.com:7778";
const username = "34F0U1duq790_custom_zone_SG_st__city_sid_65229887_time_0";
const password = "2633659";

async function test(proxyUrl, useAuth){
  console.log(`\n=== Testing ${proxyUrl} auth=${useAuth} ===`);
  const browser = await puppeteer.launch({headless:true, args:[`--proxy-server=${proxyUrl}`,"--no-sandbox"]});
  try{
    const page = await browser.newPage();
    if(useAuth){
      await page.authenticate({username, password});
      console.log("  authenticated");
    }
    await page.goto("https://api.ipify.org?format=json", {waitUntil:"networkidle2", timeout:30000});
    const txt = await page.evaluate(()=>document.body.innerText);
    console.log(`  ipify: ${txt.slice(0,200)}`);
    await page.goto("https://arena.ai/cdn-cgi/trace", {waitUntil:"networkidle2", timeout:30000});
    const trace = await page.evaluate(()=>document.body.innerText);
    console.log(`  trace ${trace.slice(0,500)}`);
  }catch(e){
    console.log(`  fail ${e.message.slice(0,500)}`);
  }finally{
    await browser.close();
  }
}

await test(`http://${proxyHost}`, true);
await test(`http://${username}:${password}@${proxyHost}`, false);
await test(`http://${proxyHost}`, false);
