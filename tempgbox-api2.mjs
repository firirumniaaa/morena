import puppeteer from "puppeteer";

const browser = await puppeteer.launch({headless:true, args:["--no-sandbox"]});
const page = await browser.newPage();
await page.setRequestInterception(true);
let logs=[];
page.on('request', req=>{
  const url=req.url();
  if(url.includes("api.tempgbox.net") || url.includes("/api/") || url.includes("tempgbox.net/api")){
    console.log(`REQ ${req.method()} ${url}`);
    logs.push(url);
    // try to get post data
    if(req.method()==="POST"){
      console.log(`  postData ${req.postData()?.slice(0,500)}`);
    }
  }
  req.continue();
});
page.on('response', async res=>{
  const url=res.url();
  if(url.includes("api.tempgbox.net")){
    try{
      const txt=await res.text();
      console.log(`\nRES ${res.status()} ${url}\n${txt.slice(0,2000)}\n`);
    }catch{}
  }
});

await page.goto("https://tempgbox.net/", {waitUntil:"networkidle2", timeout:60000});
await new Promise(r=>setTimeout(r,8000));

// try generate new email
await page.evaluate(()=>{
  localStorage.clear();
  sessionStorage.clear();
});
await page.reload({waitUntil:"networkidle2"});
await new Promise(r=>setTimeout(r,8000));

console.log("After reload, localStorage:");
const ls = await page.evaluate(()=>JSON.stringify(localStorage));
console.log(ls.slice(0,5000));

await browser.close();
