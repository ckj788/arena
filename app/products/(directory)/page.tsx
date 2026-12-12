import type { Metadata } from "next";
import Link from "@/app/components/NavigationLink";
import PublicSiteHeader from "@/app/components/PublicSiteHeader";
import DirectoryList from "./DirectoryList";
import { directoryBatch, directoryGroups, getDirectoryProducts } from "@/lib/server/productDirectory";
import { absoluteUrl, serializeJsonLd } from "@/lib/site";
import { RESOURCE_PATH } from "@/lib/launchResources";

export const revalidate = 3600;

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
  const products = await getDirectoryProducts().catch(() => []);
  const initial = directoryBatch(products);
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
      numberOfItems: products.length,
      itemListElement: products.map((product, index) => ({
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
        </header>

        {products.length ? (
          <>
            <DirectoryList initial={initial} groups={directoryGroups(products)} />
            {initial.next && <noscript>
              <ul className="mt-6 space-y-2">
                {products.slice(initial.cards.length).map(product => (
                  <li key={product.id}><a href={`/products/${encodeURIComponent(product.id)}`}>{product.title}</a></li>
                ))}
              </ul>
            </noscript>}
          </>
        ) : (
          <section className="rounded-2xl border border-dashed border-zinc-300 bg-white p-10 text-center text-zinc-500 shadow-2xs">
            Product profiles are temporarily unavailable. Please check back shortly.
          </section>
        )}

        <div className="mt-10 flex flex-wrap gap-x-6 gap-y-3 text-sm text-zinc-600">
          <Link href={RESOURCE_PATH} className="font-medium catalogue-link hover:underline">Compare startup listing sites →</Link>
          <Link href="/resources/how-to-launch-a-product" className="font-medium catalogue-link hover:underline">Plan your product launch →</Link>
          <Link href="/resources/tools-for-solopreneurs" className="font-medium catalogue-link hover:underline">Choose tools for your next launch →</Link>
        </div>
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
