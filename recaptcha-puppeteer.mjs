import puppeteer from "puppeteer";

const SITE_KEY = "6LeTGMcsAAAAALuIlkVwIxaAuZA8VledA6d3Nnb0";
const ACTION = "agentic_chat_submit";

export async function getTokenViaBrowser(cookieString){
  console.log("🌐 Launch headless browser...");
  const browser = await puppeteer.launch({
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage"]
  });
  try{
    const page = await browser.newPage();
    // parse cookieString "a=1; b=2"
    const cookies = cookieString.split(";").map(s=>{
      const [name,...rest]=s.trim().split("=");
      return {name:name.trim(), value:rest.join("=").trim(), domain:".arena.ai", path:"/"};
    }).filter(c=>c.name && c.value);

    await page.setCookie(...cookies);
    console.log(`  set ${cookies.length} cookies`);

    await page.goto("https://arena.ai/agent", {waitUntil:"networkidle2", timeout:30000});
    console.log("  page loaded", await page.url());

    // wait for grecaptcha
    await page.waitForFunction(() => window.grecaptcha && window.grecaptcha.enterprise, {timeout:15000}).catch(()=>{});
    const has = await page.evaluate(()=>!!(window.grecaptcha && window.grecaptcha.enterprise));
    console.log(`  grecaptcha ready: ${has}`);

    if(!has){
      // inject recaptcha script if not present
      await page.addScriptTag({url:`https://www.google.com/recaptcha/enterprise.js?render=${SITE_KEY}`});
      await new Promise(r=>setTimeout(r,3000));
    }

    const token = await page.evaluate(async (key, action)=>{
      try{
        return await new Promise((resolve, reject)=>{
          if(!window.grecaptcha || !window.grecaptcha.enterprise) return reject("no grecaptcha");
          window.grecaptcha.enterprise.ready(async ()=>{
            try{
              const t = await window.grecaptcha.enterprise.execute(key, {action});
              resolve(t);
            }catch(e){ reject(e.message); }
          });
        });
      }catch(e){ return "ERR:"+e.message; }
    }, SITE_KEY, ACTION);

    console.log(`  token result: ${token?.slice(0,40)}... len=${token?.length}`);
    return token && token.startsWith("0") ? token : null;
  }finally{
    await browser.close();
  }
}

// if run directly
if(import.meta.url.endsWith(process.argv[1]) || process.argv[1].includes("recaptcha-puppeteer")){
  const cookie = process.argv[2] || process.env.ARENA_COOKIE;
  if(!cookie){ console.error("need cookie"); process.exit(1); }
  const t = await getTokenViaBrowser(cookie);
  console.log("FINAL TOKEN", t);
}
