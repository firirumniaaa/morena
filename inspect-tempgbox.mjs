import puppeteer from "puppeteer";

const browser = await puppeteer.launch({headless:true, args:["--no-sandbox","--disable-setuid-sandbox"]});
const page = await browser.newPage();
await page.setRequestInterception(true);
let apis=[];
page.on('request', req=>{
  const url=req.url();
  if(url.includes("tempgbox") || url.includes("api") || url.includes("gmail") || url.includes("email")){
    console.log(`REQ ${req.method()} ${url}`);
    apis.push(url);
  }
  req.continue();
});
page.on('response', async res=>{
  const url=res.url();
  if(url.includes("tempgbox") && (url.includes("api") || url.includes("inbox") || url.includes("generate"))){
    try{
      const txt=await res.text();
      console.log(`\nRES ${res.status()} ${url}\n${txt.slice(0,1000)}\n`);
    }catch{}
  }
});

await page.goto("https://tempgbox.net/", {waitUntil:"networkidle2", timeout:60000});
await new Promise(r=>setTimeout(r,5000));
const email = await page.evaluate(()=>{
  // try to find email display
  const body = document.body.innerHTML;
  const m = body.match(/[a-zA-Z0-9._%+-]+@googlemail\.com/);
  return m?m[0]:document.body.innerText.slice(0,2000);
});
console.log("\nEMAIL FOUND:", email);

await browser.close();
