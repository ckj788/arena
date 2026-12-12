import "server-only";
import type { Product } from "@/lib/mockData";
import { productLinkRel } from "@/lib/productSafety";
import { categoryLabel, feedCategoryLabel, profileCategoryLabel } from "@/lib/productTaxonomy";
import { publicHttpUrl, trustedProductImageUrl } from "@/lib/site";
import { getPublicProducts } from "./cataloguePages";

const batchSize = 24;
const timestamp = (product: Product) => Date.parse(product.submittedAt) || 0;
const sortedSnapshots = new WeakMap<Product[], Product[]>();

export async function getDirectoryProducts() {
  const products = await getPublicProducts();
  const existing = sortedSnapshots.get(products);
  if (existing) return existing;
  const sorted = products.slice().sort((a, b) => timestamp(b) - timestamp(a) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  sortedSnapshots.set(products, sorted);
  return sorted;
}

export function directoryGroups(products: Product[]) {
  return [...new Set(products.map(p => feedCategoryLabel(p.category)).filter((group): group is string => !!group))].sort();
}

export function directoryBatch(products: Product[], query = "", category = "", after = "") {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const matches = !words.length && !category ? products : products.filter(product => {
    const group = feedCategoryLabel(product.category);
    if (category && group !== category) return false;
    if (!words.length) return true;
    const text = [product.title, product.tagline, product.makerName, group, profileCategoryLabel(product.category)]
      .join(" ").toLowerCase();
    return words.every(word => text.includes(word));
  });

  // Keep the boundary stable even if a launch is added or removed while scrolling.
  const separator = after.indexOf(":");
  const time = Number(after.slice(0, separator));
  const id = after.slice(separator + 1);
  let start = 0;
  let end = after ? matches.length : 0;
  while (start < end) {
    const mid = Math.floor((start + end) / 2);
    const submitted = timestamp(matches[mid]);
    if (submitted < time || (submitted === time && matches[mid].id > id)) end = mid;
    else start = mid + 1;
  }
  const page = matches.slice(start, start + batchSize);
  const last = page.at(-1);
  return {
    total: matches.length,
    next: last && start + page.length < matches.length ? `${timestamp(last)}:${last.id}` : null,
    cards: page.map(product => ({
      id: product.id, title: product.title, tagline: product.tagline, makerName: product.makerName,
      logo: trustedProductImageUrl(product.logo) || (product.logo?.length <= 8 ? product.logo : ""),
      category: product.category, categoryName: categoryLabel(product.category),
      website: publicHttpUrl(product.url), rel: productLinkRel(product),
      submittedAt: product.submittedAt, votesCount: product.votesCount,
    })),
  };
}

export type DirectoryBatch = ReturnType<typeof directoryBatch>;
