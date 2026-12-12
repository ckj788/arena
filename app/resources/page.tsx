import type { Metadata } from "next";
import Link from "@/app/components/NavigationLink";
import PublicSiteHeader from "@/app/components/PublicSiteHeader";
import { RESOURCE_PATH, LAUNCH_RESOURCES } from "@/lib/launchResources";
import { absoluteUrl, serializeJsonLd } from "@/lib/site";
import { GUIDE_TOPICS, RESOURCE_GUIDES } from "@/lib/resourceGuides";
import GuidePrint from "./GuidePrint";
import LibraryMotion from "./LibraryMotion";
import styles from "./library.module.css";

const title = "Launch Resources for Indie Makers";
const description = "Plan your product launch with Indie Clash guides, announcement templates, a launch page SEO checklist and a comparison of startup directories.";
export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/resources" },
  openGraph: { title, description, url: "/resources", images: ["/og-image.png"] },
  twitter: { card: "summary_large_image", title, description, images: ["/og-image.png"] },
};

const shortcuts = [
  ["Tagline formulas", "how-to-write-a-product-tagline#tagline-formulas", "M4 8V5h16v3M12 5v14M9 19h6"],
  ["Beta tester invitation", "find-beta-testers#invite-template", "M5 5h14q2 0 2 2v10q0 2-2 2H5q-2 0-2-2V7q0-2 2-2ZM3 7l9 7 9-7"],
  ["Launch announcement", "product-launch-announcement#community-post", "M8 15H6a3 3 0 0 1 0-6h2l10-5v16ZM8 9v6l2 5H7l-2-5m16-5v4"],
  ["First-week review", "product-launch-retrospective#review-template", "M4 4v16h17M8 15v-4m5 4V6m5 9V9"],
];

function Arrow({ direction = "right" }: { direction?: "right" | "up" | "down" }) {
  return <svg className={styles.arrow} aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
    <path transform={`rotate(${direction === "down" ? 90 : direction === "up" ? -45 : 0} 12 12)`} d="M4 12h16m-7-7 7 7-7 7" />
  </svg>;
}

export default function ResourcesPage() {
  return <div className="arena-app catalogue">
    <PublicSiteHeader activePage="resources" />
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd({
      "@context": "https://schema.org", "@type": "CollectionPage", name: title, description, url: absoluteUrl("/resources"),
      hasPart: [
        { "@type": "WebPage", name: "Startup launch directories", url: absoluteUrl(RESOURCE_PATH) },
        ...RESOURCE_GUIDES.map(guide => ({
          "@type": "Article", headline: guide.title, url: absoluteUrl(`/resources/${guide.slug}`),
          "@id": absoluteUrl(`/resources/${guide.slug}#article`),
        })),
      ],
    }) }} />
    <LibraryMotion>
      <header className="catalogue-heading">
        <div>
          <nav data-route-enter="left" className="exhibition-kicker" aria-label="Breadcrumb"><Link href="/">Indie Clash</Link> / <span aria-current="page">Resources</span></nav>
          <h1 data-route-enter="up">Product launch <em>resources.</em></h1>
          <p data-route-enter="up">Practical guides and templates for indie makers, from a first draft to a first-week review.</p>
        </div>
        <a href="#guides" data-route-enter="up" className={styles.jump}>Browse all {RESOURCE_GUIDES.length} guides <Arrow direction="down" /></a>
      </header>
      <div className={styles.featureRow}>
        <Link href={RESOURCE_PATH} data-home-reveal="directory" data-route-enter="left" className={styles.feature}>
          <span className="exhibition-kicker">Directory · {LAUNCH_RESOURCES.length} platforms</span>
          <h2>Where to launch your startup</h2>
          <p>Compare free and paid launch platforms by audience, submission requirements and waiting time.</p>
          <span className={styles.action}>Compare launch platforms <Arrow /></span>
        </Link>
        <nav aria-label="Launch templates" data-home-reveal="templates" data-route-enter="up" className={styles.templates}>
          <h2>Ready-to-use templates</h2>
          {shortcuts.map(([name, path, icon]) => <Link prefetch={false} key={path} href={`/resources/${path}`}>
            <svg className={styles.icon} aria-hidden="true" width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d={icon} /></svg>
            {name}<Arrow direction="up" />
          </Link>)}
        </nav>
      </div>
      <section id="guides" aria-labelledby="practical-guides" className={styles.index}>
        <div className={styles.indexTop} data-home-reveal="guide-index" data-route-enter="up">
          <h2 id="practical-guides">Launch guides</h2>
          <nav aria-label="Guide topics">
            {GUIDE_TOPICS.map(topic => <a key={topic.id} href={`#${topic.id}`}>{topic.title}</a>)}
          </nav>
        </div>
        {GUIDE_TOPICS.map((topic, i) => <section key={topic.id} id={topic.id} className={styles.chapter} aria-labelledby={`heading-${topic.id}`}>
          <div className={styles.chapterHeading} data-home-reveal={topic.id} data-route-enter="left">
            <h3 id={`heading-${topic.id}`}><span>0{i + 1}</span> {topic.title}</h3>
            <p>{topic.summary}</p>
          </div>
          <div className={styles.cards}>
            {RESOURCE_GUIDES.filter(guide => guide.topic === topic.id).map(guide => <Link key={guide.slug} prefetch={false}
              data-home-reveal={guide.slug} data-route-enter="up" href={`/resources/${guide.slug}`}>
              <GuidePrint slug={guide.slug} />
              <div>
                <span className={styles.category}>{guide.category}<Arrow direction="up" /></span>
                <h4>{guide.title}</h4>
                <p>{guide.description}</p>
              </div>
            </Link>)}
          </div>
        </section>)}
      </section>
      <footer className={styles.end} data-home-reveal="credits" data-route-enter="up">
        <span>Written by Indie Clash · No affiliate links</span>
        <Link href="/submit" className={styles.action}>Submit your product →</Link>
      </footer>
    </LibraryMotion>
  </div>;
}
