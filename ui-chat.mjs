import puppeteer from "puppeteer";
import fs from "fs";

async function uiChat(cookieStr, message){
  const browser = await puppeteer.launch({headless:true, args:["--no-sandbox"]});
  try{
    const page = await browser.newPage();
    // capture requests
    const reqs=[];
    page.on('request', r=>{
      const url=r.url();
      if(url.includes("create-chat") || url.includes("api/") || url.includes("recaptcha")){
        reqs.push({url: url.slice(0,200), method:r.method()});
        console.log(`REQ ${r.method()} ${url.slice(0,200)}`);
      }
    });
    page.on('response', async r=>{
      const url=r.url();
      if(url.includes("create-chat")){
        console.log(`RES ${r.status()} ${url.slice(0,200)}`);
        try{
          const txt=await r.text();
          console.log(` body ${txt.slice(0,1000)}`);
        }catch{}
      }
    });

    const cookies = cookieStr.split(";").map(s=>{
      const idx=s.indexOf("=");
      if(idx<=0) return null;
      const n=s.slice(0,idx).trim();
      const v=s.slice(idx+1).trim();
      if(!n||!v) return null;
      if(n==="provisional_user_id" && !v) return null;
      return {name:n, value:v, domain:".arena.ai", path:"/"};
    }).filter(Boolean);
    await page.setCookie(...cookies);
    await page.goto("https://arena.ai/agent", {waitUntil:"networkidle2", timeout:60000});
    console.log("loaded", await page.url());
    // wait a bit for page to hydrate
    await new Promise(r=>setTimeout(r,5000));
    // try to find textarea
    const html = await page.content();
    fs.writeFileSync("/tmp/page.html", html);
    console.log("html saved length", html.length);
    // search for textarea placeholder
    const found = await page.evaluate(()=>{
      const ta = document.querySelector("textarea");
      const btn = document.querySelector("button[type='submit']") || document.querySelector("button");
      return {ta: !!ta, btn: !!btn, taPlaceholder: ta?.placeholder, btnText: btn?.innerText?.slice(0,100)};
    });
    console.log("found", found);

    // try typing
    await page.type("textarea", message, {delay:50}).catch(e=>console.log("type err", e.message));
    await new Promise(r=>setTimeout(r,1000));
    // try click send
    await page.click("button[type='submit']").catch(async e=>{
      console.log("click submit fail, try other");
      const clicked = await page.evaluate(()=>{
        const btns = Array.from(document.querySelectorAll("button"));
        const b = btns.find(b=>b.textContent.toLowerCase().includes("send") || b.innerHTML.includes("svg"));
        if(b){ b.click(); return true; }
        return false;
      });
      console.log("clicked via eval", clicked);
    });
    await new Promise(r=>setTimeout(r,10000));
    console.log("done waiting, reqs:", reqs);
    const finalUrl = page.url();
    console.log("final url", finalUrl);
    return finalUrl;
  }finally{
    await browser.close();
  }
}

const j = JSON.parse(fs.readFileSync("auto-temp-final.json","utf8"));
await uiChat(j.cookie, "halo buat pantun kopi");
