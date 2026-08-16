/**
 * CookieJar - Manajemen Cookie & Session untuk Arena.ai
 */

import { fetch as undiciFetch } from "undici";
import { getProxyAgent } from "./proxy.js";

export class CookieJar {
  constructor(initial = {}) {
    this.cookies = new Map();
    if (typeof initial === "string") {
      this.mergeHeader(initial);
    } else if (typeof initial === "object" && initial !== null) {
      for (const [k, v] of Object.entries(initial)) {
        if (v !== undefined && v !== null) {
          this.cookies.set(k, String(v));
        }
      }
    }
  }

  static empty() {
    return new CookieJar();
  }

  get(name) {
    return this.cookies.get(name);
  }

  set(name, value) {
    if (value === undefined || value === null) {
      this.cookies.delete(name);
    } else {
      this.cookies.set(name, String(value));
    }
  }

  has(name) {
    return this.cookies.has(name);
  }

  delete(name) {
    this.cookies.delete(name);
  }

  names() {
    return Array.from(this.cookies.keys());
  }

  toObject() {
    return Object.fromEntries(this.cookies.entries());
  }

  header() {
    const parts = [];
    for (const [k, v] of this.cookies.entries()) {
      parts.push(`${k}=${v}`);
    }
    return parts.join("; ");
  }

  mergeHeader(cookieHeader) {
    if (!cookieHeader) return;
    const items = cookieHeader.split(";");
    for (const item of items) {
      const idx = item.indexOf("=");
      if (idx > 0) {
        const key = item.slice(0, idx).trim();
        const val = item.slice(idx + 1).trim();
        if (key) this.cookies.set(key, val);
      }
    }
  }

  mergeResponse(response) {
    if (!response || !response.headers) return;
    let setCookies = [];
    if (typeof response.headers.getSetCookie === "function") {
      setCookies = response.headers.getSetCookie();
    } else if (response.headers.raw && response.headers.raw()["set-cookie"]) {
      setCookies = response.headers.raw()["set-cookie"];
    } else {
      const sc = response.headers.get("set-cookie");
      if (sc) setCookies = [sc];
    }

    for (const cookieStr of setCookies) {
      const parts = cookieStr.split(";");
      const first = parts[0];
      const idx = first.indexOf("=");
      if (idx > 0) {
        const key = first.slice(0, idx).trim();
        const val = first.slice(idx + 1).trim();
        if (val === "" || /expires=Thu, 01 Jan 1970/i.test(cookieStr) || /max-age=0/i.test(cookieStr)) {
          this.cookies.delete(key);
        } else {
          this.cookies.set(key, val);
        }
      }
    }
  }
}

export async function fetchWithJar(jar, url, init = {}) {
  const headers = new Headers(init.headers || {});
  const cookieStr = jar.header();
  if (cookieStr && !headers.has("Cookie")) {
    headers.set("Cookie", cookieStr);
  }

  const agent = getProxyAgent();
  const fetchOptions = {
    ...init,
    headers,
    redirect: "manual",
    ...(agent ? { dispatcher: agent } : {})
  };

  const res = await undiciFetch(url, fetchOptions);
  jar.mergeResponse(res);
  return res;
}

export async function followRedirectsWithJar(jar, url, init = {}, maxHops = 8) {
  const REDIRECT_STATUSES = [301, 302, 303, 307, 308];
  let currentUrl = url;
  const hops = [];
  const agent = getProxyAgent();

  for (let i = 0; i < maxHops; i++) {
    const headers = new Headers(init.headers || {});
    const cookieStr = jar.header();
    if (cookieStr && !headers.has("Cookie")) {
      headers.set("Cookie", cookieStr);
    }

    const fetchOptions = {
      ...init,
      headers,
      redirect: "manual",
      ...(agent ? { dispatcher: agent } : {})
    };

    const res = await undiciFetch(currentUrl, fetchOptions);
    jar.mergeResponse(res);
    const location = res.headers.get("location");
    hops.push({ status: res.status, location });

    if (!location || !REDIRECT_STATUSES.includes(res.status)) {
      return { response: res, finalUrl: currentUrl, hops };
    }

    currentUrl = new URL(location, currentUrl).toString();
  }

  const finalRes = await fetchWithJar(jar, currentUrl, init);
  return { response: finalRes, finalUrl: currentUrl, hops };
}
