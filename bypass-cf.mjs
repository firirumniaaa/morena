import puppeteer from "puppeteer";
const browser = await puppeteer.launch({headless:true, args:["--no-sandbox","--disable-setuid-sandbox","--disable-dev-shm-usage"]});
const page = await browser.newPage();
await page.setUserAgent("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36");
await page.goto("https://arena.ai/agent", {waitUntil:"domcontentloaded", timeout:60000});
console.log("initial url", page.url());
// wait 15 sec for cf challenge to solve
for(let i=0;i<15;i++){
  await new Promise(r=>setTimeout(r,2000));
  const content = await page.content();
  const hasChallenge = content.includes("challenge-platform") || content.includes("cf-challenge");
  const has404 = content.includes("cannot find the page");
  const hasAgent = content.toLowerCase().includes("agent mode") || content.includes("agentic_chat_submit") || content.includes("textarea");
  console.log(`[${i}] challenge=${hasChallenge} 404=${has404} agentHint=${hasAgent} url=${page.url()}`);
  if(!hasChallenge && !has404){
    console.log("appears to bypass");
    break;
  }
}
const cookies = await page.cookies();
console.log("cookies", cookies.map(c=>c.name).join(","));
await browser.close();
