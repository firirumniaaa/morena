export function splitSetCookieString(input) {
  if (!input) return [];
  const parts = [];
  let current = "";
  let i = 0;
  while (i < input.length) {
    const ch = input[i];
    if (ch === ",") {
      const tail = current.slice(current.lastIndexOf(";") + 1).trim();
      if (!/^expires=/i.test(tail)) {
        parts.push(current.trim());
        current = "";
        i++;
        continue;
      }
    }
    current += ch;
    i++;
  }
  if (current.trim()) parts.push(current.trim());
  return parts;
}
export function getSetCookies(headers) {
  const h = headers;
  if (typeof h.getSetCookie === "function") {
    const list = h.getSetCookie();
    if (Array.isArray(list)) return list;
  }
  if (typeof h.raw === "function") {
    try {
      const raw = h.raw()["set-cookie"];
      if (Array.isArray(raw) && raw.length > 0) return raw;
    } catch {}
  }
  const single = headers.get("set-cookie");
  return single ? splitSetCookieString(single) : [];
}
export function parseSetCookie(setCookie) {
  const firstSemi = setCookie.indexOf(";");
  const pair = (firstSemi === -1 ? setCookie : setCookie.slice(0, firstSemi)).trim();
  const eq = pair.indexOf("=");
  if (eq <= 0) return null;
  const name = pair.slice(0, eq).trim();
  const value = pair.slice(eq + 1).trim();
  if (!name) return null;
  return { name, value };
}
export class CookieJar {
  constructor() { this.cookies = new Map(); }
  static empty() { return new CookieJar(); }
  set(name, value) { if (name) this.cookies.set(name, value); return this; }
  get(name) { return this.cookies.get(name); }
  has(name) { return this.cookies.has(name); }
  names() { return Array.from(this.cookies.keys()); }
  size() { return this.cookies.size; }
  header() {
    return Array.from(this.cookies.entries()).map(([k,v])=>`${k}=${v}`).join("; ");
  }
  mergeHeaders(headers) {
    for (const raw of getSetCookies(headers)) {
      const parsed = parseSetCookie(raw);
      if (parsed) this.cookies.set(parsed.name, parsed.value);
    }
    return this;
  }
  mergeResponse(response) { return this.mergeHeaders(response.headers); }
}
export async function fetchWithJar(jar, url, init={}) {
  const headers = new Headers(init.headers);
  const cookie = jar.header();
  if (cookie && !headers.has("cookie")) headers.set("Cookie", cookie);
  const res = await fetch(url, { ...init, headers, redirect: "manual" });
  jar.mergeResponse(res);
  return res;
}
export async function followRedirectsWithJar(jar, url, init={}, maxHops=6){
  const REDIRECT = [301,302,303,307,308];
  const hops=[];
  let current=url;
  const doFetch = async (target)=>{
    const headers = new Headers(init.headers);
    const cookie = jar.header();
    if(cookie && !headers.has("cookie")) headers.set("Cookie", cookie);
    const res = await fetch(target, { ...init, headers, redirect:"manual" });
    jar.mergeResponse(res);
    return res;
  };
  let lastRes=null;
  for(let hop=0; hop<maxHops; hop++){
    const res = await doFetch(current);
    lastRes=res;
    const location = res.headers.get("location");
    hops.push({hop, status:res.status, location});
    if(!location || !REDIRECT.includes(res.status)){
      return {response:res, finalUrl:current, hops};
    }
    current = new URL(location, current).toString();
  }
  const res = await doFetch(current);
  hops.push({hop:maxHops, status:res.status, location:res.headers.get("location")});
  return {response:res, finalUrl:current, hops};
}
