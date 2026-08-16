import puppeteer from "puppeteer";

const browser = await puppeteer.launch({headless:true, args:["--no-sandbox","--disable-setuid-sandbox"]});
const page = await browser.newPage();
await page.setRequestInterception(true);
page.on('request', req=>{
  const url=req.url();
  if(url.includes("generator.email") || url.includes("api") || url.includes("fboxmail") || url.includes("inbox")){
    console.log(`REQ ${req.method()} ${url}`);
    if(req.method()==="POST") console.log(`  postData ${req.postData()?.slice(0,1000)}`);
  }
  req.continue();
});
page.on('response', async res=>{
  const url=res.url();
  if(url.includes("generator.email")){
    try{
      const txt = await res.text();
      if(txt.includes("fboxmail") || txt.includes("inbox") || txt.includes("monicamabar10") || txt.length<2000){
        // console.log(`\nRES ${res.status()} ${url}\n${txt.slice(0,2000)}\n`);
      }
    }catch{}
  }
});

await page.goto("https://generator.email/inbox9/", {waitUntil:"networkidle2", timeout:60000});
await new Promise(r=>setTimeout(r,5000));

const email = await page.evaluate(()=>document.body.innerHTML.slice(0,5000));
console.log("page snippet", email.slice(0,2000));

await browser.close();
