import "server-only";
import { createHash } from "node:crypto";
import { unstable_cache } from "next/cache";
import { catalogueProducts, CATALOGUE_REFRESH_SECONDS, DISCOVERY_PREVIEW_SIZE, type CataloguePage, type CataloguePreview } from "@/lib/cataloguePages";
import { compareArenaQueue, compareLaunchDate, waitingForArena } from "@/lib/discoveryRanking";
import { isVisibleProduct } from "@/lib/productSafety";
import { readLiveCatalogue } from "./cataloguePages";
import { CATALOGUE_TAG } from "./cachePolicy";

function prepare(pages: CataloguePage[]) {
  const all = catalogueProducts(pages);
  const queue = all.filter(waitingForArena).sort(compareArenaQueue);
  const visible = all.filter(isVisibleProduct);
  const fetchedAt = pages.length ? Math.min(...pages.map(page => page.fetchedAt ?? 0)) : 0;
  return { queue, visible, fetchedAt };
}

function discoverCards(visible: ReturnType<typeof prepare>["visible"]) {
  // These feeds have different clocks. Keep original order for ties in the
  // submitted-at marquee, and include every card in the first ten grid batches.
  const latest = visible.slice().sort((a, b) => Date.parse(b.submittedAt) - Date.parse(a.submittedAt)).slice(0, 50);
  const grid = visible.slice().sort(compareLaunchDate).slice(0, DISCOVERY_PREVIEW_SIZE);
  return [...new Set([...latest, ...grid])];
}

function project({ queue, visible, fetchedAt }: ReturnType<typeof prepare>, view: CataloguePreview["view"]): CataloguePreview {
  const products = view === "arena" ? queue.slice(0, 16) : discoverCards(visible);
  const queueIds = queue.map(p => p.id);
  const content = { view, products, queueIds, total: visible.length };
  const etag = '"' + createHash("sha256").update(JSON.stringify(content)).digest("base64url") + '"';
  return { ...content, etag, fetchedAt };
}

export function cataloguePreview(pages: CataloguePage[], view: CataloguePreview["view"]) {
  return project(prepare(pages), view);
}

// One short-lived, tagged entry for both public views. Do not nest the hourly
// SSR cache here: focus refresh must still pick up direct database edits.
export const getLivePreviews = unstable_cache(async () => {
  const prepared = prepare(await readLiveCatalogue());
  return { discover: project(prepared, "discover"), arena: project(prepared, "arena") };
}, ["public-previews-v1"], { revalidate: CATALOGUE_REFRESH_SECONDS, tags: [CATALOGUE_TAG] });
