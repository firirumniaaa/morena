#!/usr/bin/env node
/**
 * Arena Coding Agent (butuh repo GitHub terhubung di arena)
 * POST /api/coding-agent/sessions
 */
const BASE="https://arena.ai";
const UA="Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1";
function headers(cookie){
  return { "User-Agent":UA, "Content-Type":"application/json", Accept:"text/event-stream", Origin:BASE, Referer:BASE+"/agent", Cookie:cookie };
}
const cookie = process.argv[2] || process.env.ARENA_COOKIE;
const message = process.argv[3] || "halo";
const owner = process.env.ARENA_REPO_OWNER;
const name = process.env.ARENA_REPO_NAME;
const id = Number(process.env.ARENA_REPO_ID);
if(!cookie||!owner||!name||!id){ console.error("Butuh ARENA_COOKIE, ARENA_REPO_OWNER, ARENA_REPO_NAME, ARENA_REPO_ID"); process.exit(1); }
const res = await fetch(`${BASE}/api/coding-agent/sessions`, { method:"POST", headers:headers(cookie), body:JSON.stringify({repoId:id,repoOwner:owner,repoName:name,baseBranch:"main",message}) });
console.log("Status",res.status);
console.log(await res.text().then(t=>t.slice(0,2000)));
