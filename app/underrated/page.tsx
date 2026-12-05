import type { Metadata } from "next";
import Link from "@/app/components/NavigationLink";
import PublicSiteHeader from "@/app/components/PublicSiteHeader";
import { randomBytes } from "node:crypto";
import { connection } from "next/server";
import { getPublicProductIds } from "@/lib/server/cataloguePages";
import { getUnderratedBatch } from "@/lib/server/underratedFeed";
import { absoluteUrl, serializeJsonLd } from "@/lib/site";
import UnderratedList from "./UnderratedList";

const pageDescription = "Discover independent products in a fresh, random order on every visit.";

export async function generateMetadata(): Promise<Metadata> {
  const productCount = (await getPublicProductIds().catch(() => [])).length;
  return {
    title: "Underrated Indie Products That Deserve More Attention",
    description: pageDescription,
    alternates: { canonical: "/underrated" },
    robots: productCount >= 6 ? { index: true, follow: true } : { index: false, follow: true },
    openGraph: {
      title: "Underrated Indie Products",
      description: pageDescription,
      url: "/underrated",
      siteName: "Indie Clash",
      type: "website",
    },
  };
}

export default async function UnderratedPage() {
  await connection();
  const seed = randomBytes(16).toString("hex");
  const initial = await getUnderratedBatch(seed);
  const canonicalUrl = absoluteUrl("/underrated");
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    "@id": canonicalUrl,
    name: "Underrated Indie Products",
    description: pageDescription,
    url: canonicalUrl,
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: initial.total,
      itemListElement: initial.cards.map((product, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: product.title,
        url: absoluteUrl(`/products/${encodeURIComponent(product.id)}`),
      })),
    },
  };

  return (
    <div className="min-h-screen bg-[#fafafa] text-zinc-900 antialiased selection:bg-zinc-900 selection:text-white">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }} />
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-violet-100/40 via-[#fafafa] to-[#fafafa]" />
      <PublicSiteHeader actionHref="/products" actionLabel="All products" />
      <main className="relative mx-auto max-w-6xl px-4 py-12 sm:py-16">
        <nav aria-label="Breadcrumb" className="mb-8 flex items-center gap-2 font-mono text-xs text-zinc-500">
          <Link href="/" className="transition hover:text-zinc-900">Indie Clash</Link>
          <span className="text-zinc-300">/</span>
          <span className="text-zinc-700 font-medium">Underrated</span>
        </nav>
        <section className="mb-12 max-w-4xl">
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-violet-700 font-medium">Fair discovery</p>
          <h1 className="mt-3 text-4xl font-bold tracking-tight text-zinc-950 sm:text-6xl">Underrated indie products</h1>
          <p className="mt-5 max-w-3xl text-base leading-7 text-zinc-600 sm:text-lg">Discover products in a different order on every visit. Nobody can buy this position, and popularity never locks a new maker out.</p>
        </section>

        {initial.total ? (
          <section aria-labelledby="underrated-list-heading">
            <div className="mb-5 border-b border-zinc-200/80 pb-4">
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500 font-medium">New &amp; unseen</p>
              <h2 id="underrated-list-heading" className="mt-1 text-2xl font-bold text-zinc-950">Products that need more eyes</h2>
            </div>
            <UnderratedList key={seed} seed={seed} initial={initial} />
          </section>
        ) : (
          <section className="rounded-xl border border-dashed border-zinc-300 bg-zinc-50/50 p-10 text-center text-zinc-500">The discovery queue is waiting for its first launch.</section>
        )}
      </main>
    </div>
  );
}
