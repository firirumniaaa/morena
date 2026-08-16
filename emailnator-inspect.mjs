import puppeteer from "puppeteer";

const browser = await puppeteer.launch({headless:true, args:["--no-sandbox"]});
const page = await browser.newPage();
await page.setRequestInterception(true);
let logs=[];
page.on('request', req=>{
  const url=req.url();
  if(url.includes("emailnator") || url.includes("api")){
    console.log(`REQ ${req.method()} ${url}`);
    if(req.method()==="POST") console.log(`  postData ${req.postData()?.slice(0,1000)}`);
  }
  req.continue();
});
page.on('response', async res=>{
  const url=res.url();
  if(url.includes("emailnator")){
    try{
      const txt = await res.text();
      if(txt.includes("@gmail") || txt.includes("email") || txt.includes("alias")){
        console.log(`\nRES ${res.status()} ${url}\n${txt.slice(0,2000)}\n`);
      }
    }catch{}
  }
});

await page.goto("https://www.emailnator.com/", {waitUntil:"networkidle2", timeout:60000});
await new Promise(r=>setTimeout(r,8000));

// try click generate
await page.evaluate(()=>{
  const btns = Array.from(document.querySelectorAll("button"));
  const gen = btns.find(b=>b.textContent.toLowerCase().includes("generate") || b.textContent.toLowerCase().includes("go"));
  if(gen) gen.click();
});
await new Promise(r=>setTimeout(r,8000));

await browser.close();
