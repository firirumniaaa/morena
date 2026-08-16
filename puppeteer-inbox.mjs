import puppeteer from "puppeteer-extra";
import StealthPlugin from "puppeteer-extra-plugin-stealth";
puppeteer.use(StealthPlugin());

const OWL_HOST = "http://change5.owlproxy.com:7778";
const OWL_USER = "34F0U1duq790_custom_zone_ID_st__city_sid_65229887_time_0";
const OWL_PASS = "2633659";

async function getCallbackFromInbox(user, domain, msgId){
  const browser = await puppeteer.launch({headless:true, args:[`--proxy-server=${OWL_HOST}`,"--no-sandbox"]});
  try{
    const page = await browser.newPage();
    await page.authenticate({username:OWL_USER, password:OWL_PASS});
    const url = `https://generator.email/${domain}/${user}/${msgId}`;
    console.log(`Goto ${url}`);
    await page.goto(url, {waitUntil:"networkidle2", timeout:60000});
    await new Promise(r=>setTimeout(r,5000));
    const html = await page.content();
    console.log(`html len ${html.length}`);
    console.log(html.slice(0,5000));
    const cb = html.match(/https:\/\/arena\.ai\/nextjs-api\/callback\/[^\s"'<>\\]+/);
    console.log("callback found", cb?.[0]);
    // also try to get email body via evaluate
    const bodyText = await page.evaluate(()=>document.body.innerText);
    console.log(`bodyText snippet ${bodyText.slice(0,5000)}`);
    const cb2 = bodyText.match(/https:\/\/arena\.ai\/nextjs-api\/callback\/[^\s]+/);
    console.log("callback from bodyText", cb2?.[0]);
    return cb?.[0] || cb2?.[0];
  }finally{
    await browser.close();
  }
}

// test with previous known link
await getCallbackFromInbox("aripratama48388", "fboxmail.com", "be6ba6678c32e59351104be8a761c9db");
