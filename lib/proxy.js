/**
 * Proxy Helper - Mendukung OwlProxy Residential & Custom Proxy
 */

import { ProxyAgent } from "undici";

const DEFAULT_OWL_PROXY = "http://34F0U1duq790_custom_zone_ID_st__city_sid_65229887_time_0:2633659@change5.owlproxy.com:7778";

export function getProxyAgent() {
  const proxyUrl = process.env.PROXY_URL || process.env.OWL_PROXY || DEFAULT_OWL_PROXY;
  if (proxyUrl && proxyUrl !== "none" && proxyUrl !== "false") {
    try {
      return new ProxyAgent(proxyUrl);
    } catch (e) {
      console.warn("Gagal inisialisasi proxy agent:", e.message);
    }
  }
  return undefined;
}

export function getProxyUrl() {
  return process.env.PROXY_URL || process.env.OWL_PROXY || DEFAULT_OWL_PROXY;
}
