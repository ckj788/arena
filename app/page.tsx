import type { Metadata } from "next";
import ArenaClient from "./ArenaClient";
import { initialCataloguePages } from "@/lib/server/cataloguePages";
import { cataloguePreview } from "@/lib/server/cataloguePreview";
import { catalogueProducts } from "@/lib/cataloguePages";
import { isVisibleProduct } from "@/lib/productSafety";
import { absoluteUrl, serializeJsonLd, SITE_DESCRIPTION } from "@/lib/site";

export const revalidate = 3600;

export const metadata: Metadata = {
  title: { absolute: "Discover New Indie Products & Launch Yours | Indie Clash" },
  description: SITE_DESCRIPTION,
  alternates: { canonical: "/" },
  openGraph: {
    title: "Discover New Indie Products & Launch Yours | Indie Clash",
    description: SITE_DESCRIPTION,
    url: "/",
    type: "website",
    images: ["/og-image-v2.png"],
  },
  twitter: {
    card: "summary_large_image",
    title: "Discover New Indie Products & Launch Yours | Indie Clash",
    description: SITE_DESCRIPTION,
    images: ["/og-image-v2.png?v=5686c83c"],
  },
};

export default async function Page() {
  const initialPages = await initialCataloguePages();
  const initialProducts = catalogueProducts(initialPages).filter(isVisibleProduct);
  const latestProducts = initialProducts
    .slice()
    .sort((a, b) => new Date(b.publishedAt || b.submittedAt).getTime() - new Date(a.publishedAt || a.submittedAt).getTime())
    .slice(0, 50);

  const homeJsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${absoluteUrl("/")}#organization`,
        name: "Indie Clash",
        url: absoluteUrl("/"),
        logo: absoluteUrl("/og-image.png"),
      },
      {
        "@type": "WebSite",
        "@id": `${absoluteUrl("/")}#website`,
        name: "Indie Clash",
        url: absoluteUrl("/"),
        description: SITE_DESCRIPTION,
        publisher: { "@id": `${absoluteUrl("/")}#organization` },
      },
      {
        "@type": "CollectionPage",
        "@id": absoluteUrl("/"),
        name: "Discover New Indie Products",
        description: SITE_DESCRIPTION,
        isPartOf: { "@id": `${absoluteUrl("/")}#website` },
        mainEntity: {
          "@type": "ItemList",
          itemListElement: latestProducts.map((product, index) => ({
            "@type": "ListItem",
            position: index + 1,
            url: absoluteUrl(`/products/${encodeURIComponent(product.id)}`),
            name: product.title,
          })),
        },
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(homeJsonLd) }}
      />
      <ArenaClient
        initialPreview={cataloguePreview(initialPages, "discover")}
        initialProducts={[]}
        initialPastChampions={[]}
        initialBracket={null}
      />
    </>
  );
}
