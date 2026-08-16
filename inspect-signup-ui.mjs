import puppeteer from "puppeteer-extra";
import StealthPlugin from "puppeteer-extra-plugin-stealth";
puppeteer.use(StealthPlugin());

const OWL_PROXY_HOST = "http://change5.owlproxy.com:7778";
const OWL_USER = "34F0U1duq790_custom_zone_SG_st__city_sid_65229887_time_0";
const OWL_PASS = "2633659";

const browser = await puppeteer.launch({headless:true, args:[`--proxy-server=${OWL_PROXY_HOST}`,"--no-sandbox"]});
const page = await browser.newPage();
await page.authenticate({username:OWL_USER, password:OWL_PASS});
await page.goto("https://arena.ai/agent", {waitUntil:"networkidle2", timeout:60000});
console.log(`loaded ${page.url()}`);
await new Promise(r=>setTimeout(r,5000));
const html = await page.content();
console.log(html.slice(0,10000));
await browser.close();
