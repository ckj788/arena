import type { MetadataRoute } from "next";
import { getSitemapRecords, matchSlug } from "@/lib/server/publicSeoData";
import { absoluteUrl } from "@/lib/site";
import { directoryPath, DIRECTORY_PAGE_SIZE, publicCategories } from "@/lib/directoryPages";
import { RESOURCE_PATH, RESOURCE_CONTENT_UPDATED_AT } from "@/lib/launchResources";
import { RESOURCE_GUIDES } from "@/lib/resourceGuides";

// Read the public catalogue at request time. New URLs must not wait for an ISR
// snapshot to expire. Database failures propagate instead of publishing partial XML.
export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const resourcesUpdated = RESOURCE_GUIDES.reduce((latest, guide) =>
    guide.updatedAt > latest ? guide.updatedAt : latest, RESOURCE_CONTENT_UPDATED_AT);
  const entries: MetadataRoute.Sitemap = [
    { url: absoluteUrl("/resources"), lastModified: new Date(resourcesUpdated), changeFrequency: "monthly", priority: 0.7 },
    { url: absoluteUrl(RESOURCE_PATH), lastModified: new Date(RESOURCE_CONTENT_UPDATED_AT), changeFrequency: "monthly", priority: 0.8 },
    ...RESOURCE_GUIDES.map(guide => ({ url: absoluteUrl(`/resources/${guide.slug}`), lastModified: new Date(guide.updatedAt), changeFrequency: "monthly" as const, priority: 0.7 })),
    {
      url: absoluteUrl("/"),
      changeFrequency: "daily",
      priority: 1,
    },
    {
      url: absoluteUrl("/products"),
      changeFrequency: "daily",
      priority: 0.9,
    },
    {
      url: absoluteUrl("/arena"),
      changeFrequency: "daily",
      priority: 0.8,
    },
    {
      url: absoluteUrl("/champions"),
      changeFrequency: "weekly",
      priority: 0.7,
    },
    {
      url: absoluteUrl("/privacy"),
      changeFrequency: "yearly",
      priority: 0.2,
    },
    {
      url: absoluteUrl("/terms"),
      changeFrequency: "yearly",
      priority: 0.2,
    },
  ];
  const { products, matches } = await getSitemapRecords();
  const categories = publicCategories(products);
  const discoveryEntries: MetadataRoute.Sitemap = [];
  if (categories.length) discoveryEntries.push({ url: absoluteUrl("/categories"), changeFrequency: "weekly", priority: 0.7 });
  for (let page = 2; page <= Math.ceil(products.length / DIRECTORY_PAGE_SIZE); page++) {
    discoveryEntries.push({ url: absoluteUrl(directoryPath(page)), changeFrequency: "daily", priority: 0.6 });
  }
  const productEntries = products.map((product) => {
    const timestamp = product.updatedAt || product.submittedAt;
    const submittedAt = timestamp ? new Date(timestamp) : null;
    return {
      url: absoluteUrl(`/products/${encodeURIComponent(product.id)}`),
      lastModified: submittedAt && !Number.isNaN(submittedAt.getTime()) ? submittedAt : undefined,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    };
  });
  const categoryEntries = categories.map(category => {
    const categoryProducts = category.products;
    const latestTimestamp = categoryProducts
      .map((product) => product.updatedAt || product.submittedAt)
      .filter((value): value is string => Boolean(value))
      .sort()
      .at(-1);
    const latestDate = latestTimestamp ? new Date(latestTimestamp) : null;
    return {
      url: absoluteUrl(`/categories/${category.slug}`),
      lastModified: latestDate && !Number.isNaN(latestDate.getTime()) ? latestDate : undefined,
      changeFrequency: "weekly" as const,
      priority: 0.7,
    };
  });
  const seenMatches = new Set<string>();
  const matchEntries = matches.flatMap((match) => {
    const slug = matchSlug(match);
    if (seenMatches.has(slug)) return [];
    seenMatches.add(slug);
    return [{
      url: absoluteUrl(`/versus/${slug}`),
      changeFrequency: "weekly" as const,
      priority: 0.7,
    }];
  });

  return [...entries, ...discoveryEntries, ...categoryEntries, ...productEntries, ...matchEntries];
}
