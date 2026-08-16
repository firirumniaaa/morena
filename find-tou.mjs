import puppeteer from "puppeteer";
const proxy = "http://38.180.9.158:4422";
const browser = await puppeteer.launch({headless:true, args:[`--proxy-server=${proxy}`,"--no-sandbox"]});
const page = await browser.newPage();
await page.goto("https://arena.ai/agent", {waitUntil:"networkidle2", timeout:60000});
await new Promise(r=>setTimeout(r,5000));
const content = await page.content();
console.log(content.includes("tou")? "has tou" : "no tou");
const matches = content.match(/.{0,50}tou.{0,50}/gi);
console.log(matches?.slice(0,20));
// also try to fetch JS files
const scripts = await page.evaluate(()=>Array.from(document.scripts).map(s=>s.src).filter(s=>s.includes("agent")));
console.log(scripts.slice(0,10));
await browser.close();
