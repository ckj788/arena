// Run against a local production build. Only follow same-site links on localhost.
import assert from "node:assert/strict";

const base = new URL(process.env.UI_TEST_URL || "http://127.0.0.1:3000");
assert(["localhost", "127.0.0.1"].includes(base.hostname));
const origin = "https://www.indieclash.com";
async function read(path) {
  const target = new URL(path, base);
  assert.equal(target.origin, base.origin);
  return fetch(target, { redirect: "manual", signal: AbortSignal.timeout(30000) });
}
const sitemap = await read("/sitemap.xml");
assert.equal(sitemap.status, 200);
const paths = [...(await sitemap.text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, link]) => {
  const url = new URL(link);
  assert.equal(url.origin, origin);
  return url.pathname;
});
assert.equal(new Set(paths).size, paths.length);
const products = paths.filter(path => /^\/products\/[^/]+$/.test(path));
const pages = Math.ceil(products.length / 24);
const errors = [];
const links = new Map();
const ids = new Map();
const titles = new Map();
const descriptions = new Map();
const batches = new Map();
const incoming = new Set();
let schemas = 0;
function check(condition, message) {
  if (!condition) errors.push(message);
}
function unique(map, value, path, label) {
  const key = value?.trim().toLowerCase();
  check(key && !map.has(key), `${path}: missing or duplicate ${label} (${map.get(key)})`);
  map.set(key, path);
}

async function audit(path) {
  const response = await read(path);
  check(response.status === 200, `${path}: status ${response.status}`);
  const source = await response.text();
  const graph = [];
  for (const [, json] of source.matchAll(/<script[^>]+type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)) {
    const data = JSON.parse(json);
    check(data["@context"] === "https://schema.org", path + ": schema context");
    graph.push(...(data["@graph"] || [data]));
    schemas++;
  }
  const html = source.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "");
  ids.set(path, new Set([...html.matchAll(/\sid="([^"]+)"/g)].map(m => m[1])));
  if (!paths.includes(path)) return;
  unique(titles, html.match(/<title>([^<]+)<\/title>/)?.[1], path, "title");
  unique(descriptions, html.match(/<meta name="description" content="([^"]+)"/)?.[1], path, "description");
  const canonical = html.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
  check(canonical && new URL(canonical).href === origin + path, path + ": canonical");
  check(!/<meta name="robots" content="[^"]*noindex/i.test(html), path + ": noindex");
  const hrefs = new Set();
  for (const [, href] of html.matchAll(/<a\b[^>]*?\shref="([^"]+)"/g)) {
    const url = new URL(href.replaceAll("&amp;", "&"), origin + path);
    if (url.origin !== origin) continue;
    hrefs.add(url.pathname);
    if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/auth/")) continue;
    links.set(url.pathname + url.hash, path);
  }
  if (products.includes(path)) {
    const page = graph.find(item => item["@type"] === "WebPage");
    check(page?.url === origin + path && page?.name && page?.description && page?.mainEntity, path + ": WebPage");
    check(graph.some(item => item["@type"] === "BreadcrumbList"), path + ": breadcrumbs");
    const related = html.match(/<section[^>]*aria-labelledby="related-heading"[^>]*>([\s\S]*?)<\/section>/)?.[1] || "";
    const recommendations = [...related.matchAll(/href="(\/products\/[^"]+)"/g)].map(m => m[1]);
    check(recommendations.length <= 6 && new Set(recommendations).size === recommendations.length &&
      recommendations.every(target => target !== path && products.includes(target)), path + ": invalid recommendations");
    for (const target of recommendations) incoming.add(target);
  }
  const page = path === "/products" ? 1 : Number(path.match(/^\/products\/page\/(\d+)$/)?.[1]);
  if (page || path.startsWith("/categories")) {
    const collection = graph.find(item => item["@type"] === "CollectionPage");
    check(collection?.url === origin + path && collection.breadcrumb?.["@type"] === "BreadcrumbList", path + ": collection");
    const list = collection?.mainEntity;
    const items = list?.itemListElement || [];
    check(items.length > 0 && items.length === list?.numberOfItems &&
      items.every((item, i) => item.position === i + 1 && item.name && hrefs.has(new URL(item.url).pathname)), path + ": ItemList");
    if (page) {
      const cards = [...html.matchAll(/<article class="product-card directory-card"[\s\S]*?<\/article>/g)]
        .map(m => m[0].match(/href="(\/products\/[^"]+)"/)?.[1]);
      check(cards.length <= 24 && cards.length === items.length &&
        cards.every((url, i) => items[i].url === origin + url), path + ": card mismatch");
      batches.set(page, cards);
      if (page < pages) check(hrefs.has("/products/page/" + (page + 1)), path + ": next page missing");
      if (page > 1) check(hrefs.has(page === 2 ? "/products" : "/products/page/" + (page - 1)), path + ": previous page missing");
    } else if (path !== "/categories") check(items.length >= 8, path + ": too few products");
  }
}
async function inspect(routes) {
  const queue = [...routes];
  await Promise.all(Array.from({ length: 4 }, async () => {
    while (queue.length) {
      const path = queue.shift();
      try { await audit(path); } catch (error) { errors.push(path + ": " + error.message); }
    }
  }));
}
await inspect(paths);
await inspect(new Set([...links.keys()].map(link => link.split("#")[0]).filter(path => !ids.has(path))));
for (const [link, path] of links) {
  const [route, id] = link.split("#");
  if (id) check(ids.get(route)?.has(decodeURIComponent(id)), path + ": missing anchor " + link);
}
if (products.length > 1) check(incoming.size === products.length, "Some products have no peer links");
const directory = Array.from({ length: pages }, (_, index) => batches.get(index + 1) || []).flat();
check(batches.size === pages && directory.length === products.length &&
  products.every(item => directory.includes(item)), "Pagination has gaps or duplicates");
for (const path of ["/products/page/0", "/products/page/02", "/products/page/" + (pages + 1), "/categories/not-a-category"]) {
  check((await read(path)).status === 404, path + ": expected 404");
}
const first = await read("/products/page/1");
check(first.status === 308 && new URL(first.headers.get("location"), base).pathname === "/products", `Page 1 redirect: ${first.status} ${first.headers.get("location")}`);
console.log({ sitemap: paths.length, internalTargets: links.size, schemas, products: products.length, pages,
  categories: paths.filter(path => path.startsWith("/categories/")).length,
  productsWithPeerLinks: incoming.size, errors: errors.length });
if (errors.length) {
  console.error(errors.slice(0, 25));
  process.exitCode = 1;
}
