import type { Product } from "./mockData";

export interface CataloguePage {
  products: Product[];
  next: string | null;
  etag: string;
  fetchedAt?: number;
}

export const CATALOGUE_REFRESH_SECONDS = 30;

export function isFreshCatalogue(pages: CataloguePage[], now: number) {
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
    const following = cached?.etag ? previous.slice(pages.length + 1, pages.length + 4) : [];
    if (cached?.etag) headers["If-None-Match"] = cached.etag;
    if (following.length) headers["X-Catalogue-Following"] = following.map(p => p.etag).join(",");
    const response = await fetch(url, { signal, cache: "no-store", headers });
    if (response.status === 304 && cached) {
      // Older servers only confirm one page. Resume normally at the first
      // unverified cursor, including after an insertion or a deletion.
      const checked = Number(response.headers.get("X-Catalogue-Checked"));
      const count = Number.isInteger(checked) && checked > 1 && checked <= following.length + 1 ? checked : 1;
      pages.push(cached, ...following.slice(0, count - 1));
    } else {
      if (!response.ok) throw new Error("Unable to refresh products.");
      pages.push(await response.json());
    }
    cursor = pages[pages.length - 1].next ?? "";
  } while (cursor);
  return pages.length === previous.length && pages.every((page, i) => page === previous[i]) ? previous : pages;
}
