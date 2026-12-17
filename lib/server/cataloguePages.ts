import "server-only";
import { createHash } from "node:crypto";
import { cache } from "react";
import { unstable_cache } from "next/cache";
import { fromDbProduct } from "@/lib/arenaStore";
import { CATALOGUE_REFRESH_SECONDS, catalogueProducts, type CataloguePage } from "@/lib/cataloguePages";
import { SEED_PRODUCTS, type Product } from "@/lib/mockData";
import { DB_PREFIX, publicArenaTable, supabase } from "@/lib/supabaseClient";
import { isVisibleProduct } from "@/lib/productSafety";
import { catalogueRevision, CATALOGUE_SECONDS, CATALOGUE_TAG } from "./cachePolicy";
import { withPublicImageUrls } from "./productImages";

// Public cards and discovery ranking share these columns. Full profiles and
// original edit/upload values are loaded separately by their existing routes.
const columns = ["id", "title", "tagline", "url", "maker_name", "maker_twitter", "maker_avatar", "logo",
  "submitted_at", "published_at", "category", "queue_status", "arena_enqueued", "arena_enqueued_at",
  "votes_count", "qualified_impressions", "last_exposed_at", "exposure_status", "discovery_boost_until",
  "moderation_status", "link_trust", "verified_badge", "website_dofollow"].map(column => DB_PREFIX + column).join(",");
const pageSize = 96;

// Share only concurrent public reads. Next still checks the tags for each
// request, including requests from different routes on the same worker.
const pending = new Map<string, Promise<CataloguePage[]>>();
function readPages(after: string, limit: number) {
  const key = `${catalogueRevision}:${limit}:${after}`;
  const existing = pending.get(key);
  if (existing) return existing;
  const job = fetchPages(after, limit).finally(() => pending.delete(key));
  pending.set(key, job);
  return job;
}

async function fetchPages(after: string, limit: number): Promise<CataloguePage[]> {
  if (!supabase) return [{ products: [], next: null, etag: "" }];
  const id = DB_PREFIX + "id";
  const database = supabase;
  function fetchRows() {
    let query = database.from(publicArenaTable("products")).select(columns).order(id).limit(limit + 1);
    if (after) query = query.gt(id, after);
    return query.abortSignal(AbortSignal.timeout(8000));
  }
  let response = await fetchRows();
  if (response.error && /fetch failed|timeout|aborted|network/i.test(response.error.message)) response = await fetchRows();
  const { data, error } = response;
  if (error || !data) throw new Error("Public product catalogue unavailable.");
  const pages: CataloguePage[] = [];
  const fetchedAt = Date.now();
  const end = Math.max(1, Math.min(limit, data.length)); // Preserve the empty catalogue page.
  for (let start = 0; start < end; start += pageSize) {
    const products = data.slice(start, start + pageSize).map(row => withPublicImageUrls(fromDbProduct(row as unknown as Record<string, unknown>)));
    const next = data.length > start + pageSize ? products[products.length - 1].id : null;
    const hash = createHash("sha256").update(JSON.stringify([products, next])).digest("base64url");
    pages.push({ products, next, etag: '"' + hash + '"', fetchedAt });
  }
  return pages;
}

// Browser polling and ISR have separate freshness budgets. Both expire on publication or moderation.
async function loadPage(after: string) { return (await readPages(after, pageSize))[0]; }
export const getCataloguePage = unstable_cache(loadPage, ["live-card-page-v2"], { revalidate: CATALOGUE_REFRESH_SECONDS, tags: [CATALOGUE_TAG] });
// Fetch four browser pages in one round trip, retaining the original 96-card
// boundaries, cursors and ETags for existing clients.
const readBlock = (after: string) => readPages(after, pageSize * 4);
const getInitialBlock = unstable_cache(readBlock, ["initial-card-block-v3"], { revalidate: CATALOGUE_SECONDS, tags: [CATALOGUE_TAG] });

async function collectPages(read: typeof readBlock) {
  const pages: CataloguePage[] = [];
  let cursor = "";
  do {
    const block = await read(cursor);
    pages.push(...block);
    cursor = block[block.length - 1].next ?? "";
  } while (cursor);
  return pages;
}
export const getCataloguePages = cache(() => collectPages(getInitialBlock));
// An expired preview can be revalidated concurrently by multiple requests.
// Join the entire cursor walk, not just requests that hit the same block.
let refreshing: { revision: number; result: Promise<CataloguePage[]> } | undefined;
export function readLiveCatalogue() {
  if (refreshing && refreshing.revision === catalogueRevision) return refreshing.result;
  const result = collectPages(readBlock).finally(() => {
    if (refreshing?.result === result) refreshing = undefined;
  });
  refreshing = { revision: catalogueRevision, result };
  return result;
}

export async function initialCataloguePages() {
  try { return await getCataloguePages(); }
  catch {
    const fallback = process.env.NODE_ENV !== "production" || process.env.NEXT_PHASE === "phase-production-build";
    return fallback ? [{ products: SEED_PRODUCTS, next: null, etag: "" }] : [];
  }
}

// Reuse only the last public snapshot on this worker. Always read the tagged
// pages first so publication, moderation and expiry still take effect normally.
function productLists(products: Product[]) {
  return { all: products, visible: products.filter(isVisibleProduct) };
}

let latest: { version: string; lists: ReturnType<typeof productLists> } | undefined;
const getProductLists = cache(async () => {
  try {
    const pages = await getCataloguePages();
    const version = pages.every(page => page.etag) ? pages.map(page => page.etag).join(",") : "";
    if (version && latest?.version === version) return latest.lists;
    const lists = productLists(catalogueProducts(pages));
    if (version) latest = { version, lists };
    return lists;
  }
  catch (error) {
    if (process.env.NODE_ENV !== "production" || process.env.NEXT_PHASE === "phase-production-build") return productLists(SEED_PRODUCTS);
    throw error;
  }
});
export const getArenaProducts = cache(async () => (await getProductLists()).all);
export const getPublicProducts = cache(async () => (await getProductLists()).visible);

// Share the public ID index between visitors. Each random batch reads only
// its own cards; per-visitor permutations do not fill the shared data cache.
export const getPublicProductIds = unstable_cache(
  async () => (await getPublicProducts()).map(product => product.id),
  ["public-discovery-ids-v1"], { revalidate: CATALOGUE_SECONDS, tags: [CATALOGUE_TAG] },
);

export async function getPublicCardsById(ids: string[]) {
  if (!supabase || !ids.length) return [];
  const { data, error } = await supabase.from(publicArenaTable("products")).select(columns)
    .in(DB_PREFIX + "id", ids).abortSignal(AbortSignal.timeout(8000));
  if (error) {
    if (process.env.NODE_ENV === "development" && ids.every(id => SEED_PRODUCTS.some(product => product.id === id))) {
      return SEED_PRODUCTS.filter(product => ids.includes(product.id) && isVisibleProduct(product));
    }
    throw new Error("Public product cards unavailable.");
  }
  return data.map(row => withPublicImageUrls(fromDbProduct(row as unknown as Record<string, unknown>))).filter(isVisibleProduct);
}
