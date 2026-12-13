import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "./NavigationLink";
import PublicSiteHeader from "./PublicSiteHeader";
import DirectoryCard from "./DirectoryCard";
import type { Product } from "@/lib/mockData";
import { absoluteUrl, serializeJsonLd } from "@/lib/site";
import { directoryCard } from "@/lib/server/productDirectory";

type Entry = { name: string; path: string };
type Collection = Entry & { description: string };

export function collectionMetadata({ name, description, path }: Collection): Metadata {
  return {
    title: name, description, alternates: { canonical: path },
    openGraph: {
      title: name, description, url: path, type: "website", siteName: "Indie Clash",
      images: [{ url: "/og-image.png", width: 1200, height: 630 }],
    },
    twitter: { card: "summary_large_image", title: name, description, images: ["/og-image.png"] },
  };
}

export function DirectoryCollection({ collection, parents, heading, entries, children }: {
  collection: Collection; parents: Entry[]; heading: ReactNode; entries: Entry[]; children: ReactNode;
}) {
  const trail = [{ name: "Indie Clash", path: "/" }, { name: "Products", path: "/products" }, ...parents];
  const url = absoluteUrl(collection.path);
  const schema = {
    "@context": "https://schema.org", "@type": "CollectionPage", "@id": url,
    name: collection.name, description: collection.description, url,
    breadcrumb: {
      "@type": "BreadcrumbList",
      itemListElement: [...trail, collection].map((item, index) => ({
        "@type": "ListItem", position: index + 1, name: item.name, item: absoluteUrl(item.path),
      })),
    },
    mainEntity: {
      "@type": "ItemList", numberOfItems: entries.length,
      itemListElement: entries.map((item, index) => ({
        "@type": "ListItem", position: index + 1, name: item.name, url: absoluteUrl(item.path),
      })),
    },
  };
  return <div className="catalogue product-directory">
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(schema) }} />
    <PublicSiteHeader activePage="discover" />
    <main className="catalogue-page">
      <header className="catalogue-heading">
        <div>
          <nav aria-label="Breadcrumb" className="exhibition-kicker flex-wrap">
            {trail.map(item => <span key={item.path}><Link href={item.path}>{item.name}</Link> / </span>)}
            <span aria-current="page">{collection.name}</span>
          </nav>
          <h1>{heading}</h1>
          <p className="max-w-3xl">{collection.description}</p>
        </div>
        <Link href="/products" className="catalogue-link">Search all products →</Link>
      </header>
      {children}
    </main>
  </div>;
}

export function productEntries(products: Product[]) {
  return products.map(item => ({ name: item.title, path: `/products/${encodeURIComponent(item.id)}` }));
}

export function CollectionGrid({ products }: { products: Product[] }) {
  return <div className="directory-grid">
    {products.map((item, index) => <DirectoryCard key={item.id} product={directoryCard(item)} eager={index < 3} />)}
  </div>;
}
