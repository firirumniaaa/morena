import puppeteer from "puppeteer";
const proxies = [
  "http://38.180.9.158:4422",
  "http://152.42.167.241:3128",
  "http://43.160.242.118:3128",
  "http://8.219.97.248:80",
  "http://47.84.84.1:3128"
];
for(const proxy of proxies){
  console.log(`\n=== Testing proxy ${proxy} ===`);
  const browser = await puppeteer.launch({headless:true, args:[`--proxy-server=${proxy}`,"--no-sandbox"]});
  try{
    const page = await browser.newPage();
    await page.goto("https://arena.ai/cdn-cgi/trace", {waitUntil:"networkidle2", timeout:30000});
    const txt = await page.evaluate(()=>document.body.innerText);
    console.log(` trace ${txt.slice(0,800)}`);
    await page.goto("https://arena.ai/agent", {waitUntil:"networkidle2", timeout:60000});
    console.log(` agent loaded ${page.url()} len ${(await page.content()).length}`);
  }catch(e){
    console.log(` fail ${e.message.slice(0,500)}`);
  }finally{
    await browser.close();
  }
}
