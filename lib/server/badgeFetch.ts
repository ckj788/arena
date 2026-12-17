import { resolve4 } from "node:dns/promises";
import { request, type Agent } from "node:https";
import { gunzipSync } from "node:zlib";
import ipaddr from "ipaddr.js";
import { publicHttpUrl } from "@/lib/site";
import { BADGES, badgeHomepage } from "@/lib/featuredBadge";

// Only fetch our two fixed public assets. Never follow a redirect or forward
// the submitting site's headers. The local SVG is only a visual reference.
export async function fetchPublishedBadge(src: string, signal: AbortSignal) {
  const badge = BADGES.find(item => item.url === src);
  if (!badge) throw new Error("Unknown badge");
  const response = await fetch(badge.url, {
    redirect: "error", cache: "no-store",
    signal: AbortSignal.any([signal, AbortSignal.timeout(5000)]),
  });
  if (response.status !== 200 || response.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "image/svg+xml") {
    await response.body?.cancel();
    throw new Error("Badge image unavailable");
  }
  return Buffer.from(await response.arrayBuffer());
}

export function publicBadgeAddress(address: string) {
  return address !== "168.63.129.16" && ipaddr.IPv4.isValid(address) && ipaddr.IPv4.parse(address).range() === "unicast";
}

export function badgeTarget(raw: string) {
  const safe = raw.length <= 2048 && publicHttpUrl(raw);
  if (!safe || !badgeHomepage(safe)) throw new Error("Invalid URL");
  return new URL(safe);
}

const resourceTypes = {
  document: ["text/html"],
  stylesheet: ["text/css"],
  script: ["text/javascript", "application/javascript", "application/ecmascript", "text/ecmascript"],
};

// Chromium has no direct network access. Pin a public IPv4 address on every
// hop and keep TLS checks and the Host header bound to the original hostname.
export async function fetchBadgeAsset(url: URL, kind: keyof typeof resourceTypes, signal: AbortSignal, agent: Agent) {
  const addresses = await resolve4(url.hostname);
  if (!addresses.length || !addresses.every(publicBadgeAddress)) throw new Error("Not a public address");
  const limit = kind === "stylesheet" ? 768_000 : 2_500_000;
  const types = resourceTypes[kind];
  return new Promise<{body: Buffer; type: string; location?: string; csp?: string}>((resolve, reject) => {
    const req = request({
      hostname: addresses[0], servername: url.hostname, path: url.pathname + url.search,
      agent, signal, maxHeaderSize: 32768,
      headers: { Host: url.hostname, Accept: types.join(", "),
        "Accept-Encoding": "gzip", "User-Agent": "IndieClash-BadgeCheck/1.0 (+https://www.indieclash.com/)" },
    }, res => {
      const status = res.statusCode || 0;
      const type = res.headers["content-type"] || "";
      if ([301,302,303,307,308].includes(status) && res.headers.location) {
        resolve({ body: Buffer.alloc(0), type, location: res.headers.location });
        res.destroy();
        return;
      }
      const encoding = res.headers["content-encoding"]?.toLowerCase() || "identity";
      if (status !== 200 || !types.includes(type.split(";")[0].trim().toLowerCase()) ||
          (encoding !== "identity" && encoding !== "gzip")) {
        reject(new Error("Unexpected site response"));
        res.destroy();
        return;
      }
      let size = 0;
      const chunks: Buffer[] = [];
      res.on("data", (chunk: Buffer) => {
        size += chunk.length;
        if (size > limit) res.destroy(new Error("Document too large"));
        else chunks.push(chunk);
      });
      res.on("error", reject);
      const csp = res.headers["content-security-policy"];
      res.on("end", () => {
        try {
          const raw = Buffer.concat(chunks);
          const body = encoding === "gzip" ? gunzipSync(raw, { maxOutputLength: limit }) : raw;
          resolve({ body, type, csp: Array.isArray(csp) ? csp.join(", ") : csp });
        } catch (error) { reject(error); }
      });
    });
    req.on("error", reject);
    req.end();
  });
}
