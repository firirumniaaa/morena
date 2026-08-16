import puppeteer from "puppeteer";
const browser = await puppeteer.launch({headless:true, args:["--no-sandbox"]});
const page = await browser.newPage();
await page.goto("https://arena.ai/agent", {waitUntil:"networkidle2"});
const keys = await page.evaluate(()=>{
  return document.documentElement.innerHTML.slice(0,10000);
});
console.log(keys.slice(0,2000));
const scripts = await page.evaluate(()=>{
  return Array.from(document.scripts).map(s=>s.src).slice(0,20);
});
console.log(scripts);
await browser.close();
