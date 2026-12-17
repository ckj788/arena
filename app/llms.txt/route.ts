import { PRODUCT_CATEGORIES, PUBLIC_CATEGORIES_ENABLED } from "@/lib/productTaxonomy";
import { SITE_DESCRIPTION, SITE_URL } from "@/lib/site";
import { RESOURCE_GUIDES } from "@/lib/resourceGuides";

export const dynamic = "force-static";

export function GET() {
  const categories = PRODUCT_CATEGORIES
    .map((category) => `- ${category.label}: ${SITE_URL}/categories/${category.value}`)
    .join("\n");
  const body = `# Indie Clash

> ${SITE_DESCRIPTION}

Indie Clash exists to give independent products durable discovery rather than a single popularity-driven launch moment. Product placement cannot be purchased.

## Core pages
- Discover indie products: ${SITE_URL}/
- Live Arena: ${SITE_URL}/arena
- Champions and how Indie Clash works: ${SITE_URL}/champions
- Product directory: ${SITE_URL}/products
- Launch resources: ${SITE_URL}/resources
- Startup launch directories: ${SITE_URL}/resources/startup-launch-directories
${RESOURCE_GUIDES.map(guide => `- ${guide.title}: ${SITE_URL}/resources/${guide.slug}`).join("\n")}
${PUBLIC_CATEGORIES_ENABLED ? `- Product categories: ${SITE_URL}/categories\n` : ""}\
- Sitemap: ${SITE_URL}/sitemap.xml

${PUBLIC_CATEGORIES_ENABLED ? `## Categories\n${categories}\n` : ""}\

## How discovery works
- Each accepted product receives a permanent public profile.
- The Latest Releases stream rotates the newest 50 products.
- Needs More Eyes prioritizes products with fewer qualified views.
- A valid two-sided peer critique can temporarily add 20% Needs More Eyes discovery weight; it never changes Arena FIFO or match results.
- Arena entry follows the time a maker joins the queue. Leftovers keep guaranteed priority for the next run, and ties always settle deterministically.
- Arena voting requires authenticated participants to leave constructive feedback.
- The first listing is free. For each extra listing, verify a homepage badge or pay $5.99. Promote accounts can publish unlimited free listings without a badge.
- Free listings use nofollow by default. Paid listings and listings with a verified badge receive one followed website link on their product profile, subject to review.

## Content notes
Product descriptions and maker stories are submitted by their makers. Arena critiques are community-authored. Check the linked official product website for current product claims, pricing, and availability.
`;

  return new Response(body, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=86400",
    },
  });
}
