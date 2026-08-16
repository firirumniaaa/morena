const MAIL="https://api.mail.tm";
const domainsRes = await fetch(`${MAIL}/domains`);
console.log(await domainsRes.text().then(t=>t.slice(0,1000)));
