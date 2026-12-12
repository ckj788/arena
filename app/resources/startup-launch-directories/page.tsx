import type { Metadata } from "next";
import LaunchGuideSections from "../LaunchGuideSections";
import Link from "@/app/components/NavigationLink";
import PublicSiteHeader from "@/app/components/PublicSiteHeader";
import InteractiveGrid from "@/app/components/InteractiveGrid";
import ResourceDirectory from "../ResourceDirectory";
import { LAUNCH_RESOURCES, RESOURCE_PATH, RESOURCE_CONTENT_UPDATED_AT } from "@/lib/launchResources";
import { absoluteUrl, serializeJsonLd } from "@/lib/site";

const title = `${LAUNCH_RESOURCES.length} Startup Directories: Free & Paid Launch Platforms`;
export const revalidate = 3600;
const description = "Compare startup directories and startup listing sites by submission cost, audience and timing. Find free options, product launch platforms and Product Hunt alternatives.";
export const metadata: Metadata = {
  title, description, alternates: { canonical: RESOURCE_PATH },
  openGraph: { title, description, url: RESOURCE_PATH, type: "article", images: ["/og-image.png"] },
  twitter: { card: "summary_large_image", title, description, images: ["/og-image.png"] },
};

export default function LaunchDirectoriesPage() {
  const canonical = absoluteUrl(RESOURCE_PATH);
  return <div className="arena-app relative min-h-screen overflow-x-hidden bg-[#fafafa] text-zinc-950 antialiased selection:bg-zinc-900 selection:text-white">
    <InteractiveGrid />
    <PublicSiteHeader activePage="resources" />
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd({
      "@context": "https://schema.org", "@graph": [
        { "@type": "CollectionPage", "@id": canonical, name: title, description, url: canonical, dateModified: RESOURCE_CONTENT_UPDATED_AT, mainEntity: { "@type": "ItemList", numberOfItems: LAUNCH_RESOURCES.length, itemListElement: LAUNCH_RESOURCES.map((item, index) => ({ "@type": "ListItem", position: index + 1, name: item.name, url: item.url.startsWith("/") ? absoluteUrl(item.url) : item.url })) } },
        { "@type": "BreadcrumbList", itemListElement: [
          { "@type": "ListItem", position: 1, name: "Indie Clash", item: absoluteUrl("/") },
          { "@type": "ListItem", position: 2, name: "Resources", item: absoluteUrl("/resources") },
          { "@type": "ListItem", position: 3, name: "Startup launch directories", item: canonical },
        ] },
      ],
    }) }} />
    <main className="relative z-10 mx-auto max-w-6xl px-5 py-8 sm:py-10">
      <nav aria-label="Breadcrumb" className="mb-7 flex flex-wrap gap-2 text-xs text-zinc-500"><Link href="/">Indie Clash</Link><span>/</span><Link href="/resources">Resources</Link><span>/</span><span aria-current="page">Launch directories</span></nav>
      <header className="exhibition-resource-hero mb-7 max-w-4xl">
        <p className="exhibition-kicker">A practical launch shortlist</p>
        <h1 className="mt-4 text-4xl font-semibold tracking-tight sm:text-5xl">Startup launch directories.</h1>
        <p className="mt-4 text-lg leading-8 text-zinc-600">Compare {LAUNCH_RESOURCES.length} directories, launch platforms and communities by audience, cost and submission requirements.</p>
        <p className="mt-5 text-xs leading-6 text-zinc-500">Guide updated <time dateTime={RESOURCE_CONTENT_UPDATED_AT}>{new Date(RESOURCE_CONTENT_UPDATED_AT).toLocaleDateString("en-US", { dateStyle: "long", timeZone: "UTC" })}</time> · Check individual entries for review dates · Maintained by Indie Clash · No affiliate links</p>
      </header>
      <nav aria-label="On this page" className="mb-7 flex flex-wrap gap-1 border-y border-zinc-200 py-2">
        {[["compare-platforms", "Compare platforms"], ["free-directories", "Free options"], ["product-hunt-alternatives", "Product Hunt alternatives"], ["launch-by-stage", "Choose by stage"], ["startup-listing-sites", "Submission checklist"], ["launch-faq", "Questions"]].map(([id, label]) => <a key={id} href={`#${id}`} className="inline-flex min-h-11 items-center rounded-lg px-3 text-sm text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-950">{label} ↓</a>)}
      </nav>
      <section aria-labelledby="compare-platforms"><h2 id="compare-platforms" className="mb-5 scroll-mt-24 text-2xl font-semibold">Compare {LAUNCH_RESOURCES.length} places to launch your startup</h2><ResourceDirectory /></section>
      <LaunchGuideSections />
      <section className="mt-12 rounded-2xl border border-zinc-200 bg-white p-6 sm:p-8" aria-labelledby="startup-listing-sites">
        <h2 id="startup-listing-sites" className="text-2xl font-semibold">How to choose startup listing sites</h2>
        <p className="mt-3 text-sm leading-7 text-zinc-600">Choose a channel your customers already use. Software buyers often compare tools in review directories. Local customers look up business profiles, while early adopters may try a demo in a maker community. Check the eligibility notes before you sign in. Some sites also require browser verification.</p>
        <p className="mt-3 text-sm leading-7 text-zinc-600">Before submitting, check whether the platform accepts a beta or requires released software. Prepare an accurate product description, a working website and a real screenshot. Track when you submitted and which questions visitors ask. A listing is a distribution channel, not evidence that your idea has been validated.</p>
        <div className="mt-5 flex flex-wrap gap-5 text-sm font-semibold">
          <Link href="/resources/how-to-launch-a-product" className="text-violet-700 hover:underline">How to launch a product →</Link>
          <Link href="/resources/find-beta-testers" className="text-violet-700 hover:underline">Find beta testers and useful feedback →</Link>
        </div>
      </section>
      <section id="launch-sequence" className="mt-12 scroll-mt-28 border-y border-[#ded9cf] py-8" aria-labelledby="submission-workbook">
        <h2 id="submission-workbook" className="text-2xl font-semibold">Your directory submission checklist</h2>
        <ol className="mt-5 grid gap-6 text-sm leading-7 text-stone-700 md:grid-cols-3">
          <li>Before submitting, check access, redirects and the final URL with the <Link href="/resources/launch-page-seo-checklist" className="catalogue-link underline underline-offset-4">launch page SEO checklist</Link>.</li>
          <li>When the listing goes live, save the public link and adapt the <Link href="/resources/product-launch-announcement#community-post" className="catalogue-link underline underline-offset-4">community announcement template</Link> for one relevant audience.</li>
          <li>After a week, compare visits and completed tasks using the <Link href="/resources/product-launch-retrospective#review-template" className="catalogue-link underline underline-offset-4">launch review worksheet</Link>.</li>
        </ol>
      </section>
      <section className="mt-12 max-w-3xl text-sm leading-7 text-zinc-600" aria-labelledby="research-notes">
        <h2 id="research-notes" className="text-xl font-semibold text-zinc-950">How this list is maintained</h2>
        <p className="mt-3">We read the linked official pages for submission rules and costs. We have not purchased every plan or completed every submission. “Check plans” means a current price or free tier could not be confirmed. Backlink claims are attributed to the platform unless verified in our own code.</p>
        <p className="mt-3">Policies and queues change. Follow the source links before submitting. Indie Clash is included as our own service and follows the same alphabetical ordering. A product profile can remain available after launch, but every platform can remove content under its rules.</p>
      </section>
      <div className="mt-12 flex flex-wrap gap-5 border-t border-zinc-200 pt-8"><Link href="/submit" className="rounded-lg bg-amber-400 px-5 py-3 font-semibold hover:bg-amber-300">Submit on Indie Clash →</Link><Link href="/resources" className="self-center text-sm text-zinc-600">All launch resources and guides →</Link></div>
    </main>
  </div>;
}
