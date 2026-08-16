import puppeteer from "puppeteer";

const browser = await puppeteer.launch({headless:true, args:["--no-sandbox"]});
const page = await browser.newPage();
await page.goto("https://tempgbox.net/", {waitUntil:"networkidle2", timeout:60000});
await new Promise(r=>setTimeout(r,5000));

const data = await page.evaluate(()=>{
  return {
    localStorage: Object.fromEntries(Object.entries(localStorage)),
    sessionStorage: Object.fromEntries(Object.entries(sessionStorage)),
    html: document.documentElement.innerHTML.slice(0,5000)
  };
});
console.log(JSON.stringify(data, null,2).slice(0,10000));

// try to find email in localStorage
for(const [k,v] of Object.entries(data.localStorage)){
  console.log(`LS ${k}: ${v.slice(0,500)}`);
}

// check network for email generation - intercept fetch
await page.evaluate(()=>{
  window._emails=[];
  const origFetch = window.fetch;
  window.fetch = async (...args)=>{
    const url = args[0];
    const res = await origFetch(...args);
    const clone = res.clone();
    try{
      const txt = await clone.text();
      if(txt.includes("@gmail.com") || txt.includes("googlemail.com") || txt.includes("base_email") || txt.includes("inbox")){
        window._emails.push({url, txt: txt.slice(0,2000)});
      }
    }catch{}
    return res;
  };
});

// click Generate button
await page.click("button:has-text('Generate')").catch(()=>{});
await page.evaluate(()=>{
  const btns = Array.from(document.querySelectorAll("button"));
  const gen = btns.find(b=>b.textContent.toLowerCase().includes("generate"));
  if(gen) gen.click();
});
await new Promise(r=>setTimeout(r,5000));
const emails = await page.evaluate(()=>window._emails);
console.log("intercepted", JSON.stringify(emails, null,2).slice(0,5000));

await browser.close();
