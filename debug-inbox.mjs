const address = process.argv[2];
const password = process.argv[3];
if(!address){ console.error("need email pass"); process.exit(1); }
const MAIL="https://api.mail.tm";
const tRes = await fetch(`${MAIL}/token`, {method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({address,password})});
console.log("token status",tRes.status);
const j = await tRes.json(); console.log(j);
const token=j.token;
const mRes = await fetch(`${MAIL}/messages`, {headers:{Authorization:`Bearer ${token}`}});
console.log("messages",mRes.status);
console.log(await mRes.text().then(t=>t.slice(0,2000)));
