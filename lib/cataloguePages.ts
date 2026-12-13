import type { Product } from "./mockData";

export interface CataloguePage {
  products: Product[];
  next: string | null;
  etag: string;
  fetchedAt?: number;
}

export interface CataloguePreview {
  view: "discover" | "arena";
  products: Product[];
  total: number;
  queueIds: string[];
  etag: string;
  fetchedAt: number;
}

export const CATALOGUE_REFRESH_SECONDS = 30;
export const DISCOVERY_PREVIEW_SIZE = 60;

export function isFreshCatalogue(pages: Pick<CataloguePage, "etag" | "fetchedAt">[], now: number) {
  return pages.length > 0 && pages.every(({ etag, fetchedAt }) =>
    Boolean(etag) && fetchedAt !== undefined && fetchedAt <= now && now - fetchedAt < CATALOGUE_REFRESH_SECONDS * 1000);
}

export function catalogueProducts(pages: CataloguePage[]) {
  return pages.flatMap(page => page.products).sort((a, b) => Date.parse(a.submittedAt) - Date.parse(b.submittedAt));
}

export async function refreshCatalogue(previous: CataloguePage[], signal: AbortSignal) {
  const pages: CataloguePage[] = [];
  let cursor = "";
  do {
    const cached: CataloguePage | undefined = pages.length === 0 || previous[pages.length - 1]?.next === cursor
      ? previous[pages.length] : undefined;
    const url = "/api/arena/catalogue" + (cursor ? "?after=" + encodeURIComponent(cursor) : "");
    const headers: Record<string, string> = {};
    const batch = cached ? previous.slice(pages.length, pages.length + 4) : [];
    const check = batch.length > 1 && batch.every(p => /^"[\w-]{43}"$/.test(p.etag))
      ? batch.map(p => p.etag.slice(1, -1)).join(".") : "";
    if (!check && cached?.etag) headers["If-None-Match"] = cached.etag;
    const target = check ? url + (cursor ? "&" : "?") + "check=" + check : url;
    const response = await fetch(target, { signal, cache: "no-store", headers });
    if (response.status === 204 && check) pages.push(...batch);
    else if (response.status === 304 && cached) pages.push(cached);
    else {
      if (!response.ok) throw new Error("Unable to refresh products.");
      const result: CataloguePage | { checked: number; page: CataloguePage } = await response.json();
      // An older deployment ignores the check and returns a normal page.
      if ("page" in result) pages.push(...batch.slice(0, result.checked), result.page);
      else pages.push(result);
    }
    cursor = pages[pages.length - 1].next ?? "";
  } while (cursor);
  return pages.length === previous.length && pages.every((page, i) => page === previous[i]) ? previous : pages;
}
