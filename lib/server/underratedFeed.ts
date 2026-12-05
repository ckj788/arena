import "server-only";
import { createHash } from "node:crypto";
import { categoryLabel } from "@/lib/productTaxonomy";
import { hasActiveDiscoveryBoost } from "@/lib/discoveryRanking";
import { productLinkRel } from "@/lib/productSafety";
import { publicHttpUrl } from "@/lib/site";
import { getPublicProductIds, getPublicCardsById } from "./cataloguePages";

const batchSize = 20;

export async function getUnderratedBatch(seed: string, after = "") {
  const ids = await getPublicProductIds();
  // A product's position depends only on its ID and the visit seed. Removing
  // a listing between requests cannot shift another card across the cursor.
  const ranked = ids.map(id => ({
    id, rank: createHash("sha256").update(seed).update(":").update(id).digest("hex"),
  })).filter(entry => entry.rank > after).sort((a, b) => a.rank < b.rank ? -1 : a.rank > b.rank ? 1 : 0);
  const batch = ranked.slice(0, batchSize);
  const byId = new Map((await getPublicCardsById(batch.map(entry => entry.id))).map(product => [product.id, product]));
  const cards = batch.flatMap(({ id }) => {
    const product = byId.get(id);
    if (!product) return [];
    return [{
      id, title: product.title, logo: product.logo, tagline: product.tagline, makerName: product.makerName,
      category: product.category, categoryName: categoryLabel(product.category), boosted: hasActiveDiscoveryBoost(product),
      website: publicHttpUrl(product.url), rel: productLinkRel(product),
    }];
  });
  return { cards, next: ranked.length > batchSize ? batch[batch.length - 1].rank : null, total: ids.length };
}

export type UnderratedBatch = Awaited<ReturnType<typeof getUnderratedBatch>>;
