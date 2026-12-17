import type { Metadata } from "next";
import { connection } from "next/server";
import Link from "@/app/components/NavigationLink";
import PublicSiteHeader from "@/app/components/PublicSiteHeader";
import { publicCategories } from "@/lib/directoryPages";
import DirectoryList from "./DirectoryList";
import { randomDirectoryBatch, directoryGroups, getDirectoryProducts } from "@/lib/server/productDirectory";
import { absoluteUrl, serializeJsonLd } from "@/lib/site";

const directoryDescription =
  "Explore new indie products and recent product launches. Discover SaaS products, developer tools and creative software, visit official websites, and follow maker profiles and Arena feedback.";

export const metadata: Metadata = {
  title: "New Indie Products & Recent Product Launches",
  description: directoryDescription,
  alternates: { canonical: "/products" },
  openGraph: {
    title: "New Indie Products & Recent Product Launches",
    description: directoryDescription,
    url: "/products",
    siteName: "Indie Clash",
    type: "website",
    images: [{ url: "/og-image.png", width: 1200, height: 630, alt: "New indie products on Indie Clash" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "New Indie Products & Recent Product Launches",
    description: directoryDescription,
    images: ["/og-image.png"],
  },
};

export default async function ProductsPage() {
  // Share the cached catalogue, but generate the first batch per visit.
  await connection();
  const products = await getDirectoryProducts().catch(() => []);
  const initial = randomDirectoryBatch(products);
  const canonicalUrl = absoluteUrl("/products");
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    "@id": canonicalUrl,
    name: "New Indie Products",
    description: directoryDescription,
    url: canonicalUrl,
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: initial.cards.length,
      itemListElement: initial.cards.map((product, index) => ({
        "@type": "ListItem",
        position: index + 1,
        url: absoluteUrl(`/products/${encodeURIComponent(product.id)}`),
        name: product.title,
      })),
    },
    breadcrumb: {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Indie Clash", item: absoluteUrl("/") },
        { "@type": "ListItem", position: 2, name: "Products", item: canonicalUrl },
      ],
    },
  };

  return (
    <div className="catalogue product-directory">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }} />
      <PublicSiteHeader activePage="discover" />
      <main className="catalogue-page">
        <header className="catalogue-heading">
          <div>
            <nav aria-label="Breadcrumb" className="exhibition-kicker">
              <Link href="/">Indie Clash</Link> / <span aria-current="page">Products</span>
            </nav>
            <h1>Indie product <em>directory.</em></h1>
            <p>Explore new indie products, from developer tools to creative software.</p>
          </div>
          {!!publicCategories(products).length && <Link href="/categories" className="catalogue-link">Browse categories →</Link>}
        </header>

        {products.length ? (
          <DirectoryList initial={initial} groups={directoryGroups(products)} />
        ) : (
          <section className="rounded-2xl border border-dashed border-zinc-300 bg-white p-10 text-center text-zinc-500 shadow-2xs">
            Product profiles are temporarily unavailable. Please check back shortly.
          </section>
        )}

        <section className="mt-16 grid gap-5 border-t border-zinc-200/80 pt-10 md:grid-cols-3">
          {[
            ["Permanent product profiles", "Every accepted launch receives a crawlable profile with its maker, official website, launch details, and arena history."],
            ["Useful community signals", "Matchups and critique-locked voting create original feedback instead of a page containing only an outbound link."],
            ["Connected discovery", "Products link to matchups and related profiles so visitors and search crawlers can keep exploring the directory."],
          ].map(([title, body]) => (
            <article key={title} className="rounded-2xl border border-zinc-200/80 bg-white shadow-2xs p-5">
              <h2 className="font-semibold text-zinc-950">{title}</h2>
              <p className="mt-2 text-sm leading-6 text-zinc-600">{body}</p>
            </article>
          ))}
        </section>
      </main>

      <footer className="relative border-t border-zinc-200/80 bg-zinc-50/70 py-10 text-center text-xs text-zinc-500">
        <div className="mb-3 flex justify-center gap-5">
          <Link href="/privacy" className="hover:text-zinc-950">Privacy</Link>
          <Link href="/terms" className="hover:text-zinc-950">Terms</Link>
        </div>
        © 2026 Indie Clash. Discover, compare, and support independent products.
      </footer>
    </div>
  );
}
