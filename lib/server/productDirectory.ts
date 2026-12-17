import "server-only";
import { createHash, randomBytes } from "node:crypto";
import type { Product } from "@/lib/mockData";
import { productLinkRel } from "@/lib/productSafety";
import { categoryLabel, feedCategoryLabel } from "@/lib/productTaxonomy";
import { publicHttpUrl, trustedProductImageUrl } from "@/lib/site";
import { getPublicProducts } from "./cataloguePages";
import { DIRECTORY_PAGE_SIZE as batchSize } from "@/lib/directoryPages";

const searchFields = new WeakMap<Product, { time: number; title: string; group: string | undefined }>();
function fields(product: Product) {
  let value = searchFields.get(product);
  if (!value) {
    value = {
      time: Date.parse(product.submittedAt) || 0,
      title: product.title.trim().toLowerCase().replace(/\s+/g, " "),
      group: feedCategoryLabel(product.category) || undefined,
    };
    searchFields.set(product, value);
  }
  return value;
}
const timestamp = (product: Product) => fields(product).time;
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

function searchRank(title: string, phrase: string, words: string[]) {
  if (title === phrase) return 0;
  if (title.startsWith(phrase)) return 1;
  if (title.includes(phrase)) return 2;
  return words.length > 1 && words.every(word => title.includes(word)) ? 3 : null;
}

type SearchKey = { rank: number; length: number; time: number; id: string };

function compareSearchKeys(a: SearchKey, b: SearchKey) {
  return a.rank - b.rank || a.length - b.length || b.time - a.time ||
    (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
}

function searchBatch(products: Product[], phrase: string, after: string) {
  const words = phrase.split(" ");
  // Include the full sort key so the next batch still starts at the right
  // boundary if a newer, less relevant product follows an older title match.
  const [time, rank, length, id] = after.split(":");
  const cursor = { time: Number(time), rank: Number(rank), length: Number(length), id };
  const matches = [];
  let total = 0;
  for (const product of products) {
    const { title, time } = fields(product);
    const rank = searchRank(title, phrase, words);
    if (rank === null) continue;
    total++;
    const length = rank === 1 ? title.length : 0;
    const key = { rank, length, time, id: product.id };
    if (!after || compareSearchKeys(key, cursor) > 0) matches.push({ ...key, product });
  }
  const page = matches.sort(compareSearchKeys).slice(0, batchSize);
  const last = page.at(-1);
  return {
    total,
    next: last && matches.length > batchSize ? `${last.time}:${last.rank}:${last.length}:${last.id}` : null,
    cards: page.map(item => directoryCard(item.product)),
  };
}

// The cursor carries the visit seed and last rank, so later requests can
// reproduce the same order without retaining any per-visitor state.
export function randomDirectoryBatch(products: Product[], seed = randomBytes(16).toString("hex"), after = "") {
  const ranked = products.map(product => ({
    product, rank: createHash("sha256").update(seed).update(":").update(product.id).digest("hex"),
  })).filter(item => item.rank > after).sort((a, b) => a.rank < b.rank ? -1 : a.rank > b.rank ? 1 : 0);
  const page = ranked.slice(0, batchSize);
  return {
    total: products.length,
    next: ranked.length > batchSize ? `r:${seed}:${page[batchSize - 1].rank}` : null,
    cards: page.map(item => directoryCard(item.product)),
  };
}

export function directoryBatch(products: Product[], query = "", category = "", after = "") {
  const matches = category ? products.filter(product => fields(product).group === category) : products;
  const phrase = query.trim().toLowerCase().replace(/\s+/g, " ");
  if (phrase) return searchBatch(matches, phrase, after);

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
    cards: page.map(directoryCard),
  };
}

export function directoryCard(product: Product) {
  return {
    id: product.id, title: product.title, tagline: product.tagline, makerName: product.makerName,
    logo: trustedProductImageUrl(product.logo) || (product.logo?.length <= 8 ? product.logo : ""),
    category: product.category, categoryName: categoryLabel(product.category),
    website: publicHttpUrl(product.url), rel: productLinkRel(product),
    ...(product.verifiedBadge && { verifiedBadge: true, websiteDofollow: product.websiteDofollow }),
    submittedAt: product.submittedAt, votesCount: product.votesCount,
  };
}

export type DirectoryBatch = ReturnType<typeof directoryBatch>;
