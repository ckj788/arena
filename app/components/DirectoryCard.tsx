import { memo } from "react";
import Link from "./NavigationLink";
import ProductMark from "./ProductMark";
import ProfileVerification from "./ProfileVerification";
import { feedCategoryLabel } from "@/lib/productTaxonomy";
import type { DirectoryBatch } from "@/lib/server/productDirectory";

type DirectoryItem = DirectoryBatch["cards"][number];

const dateFormat = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

function DirectoryCard({ product, eager }: { product: DirectoryItem; eager: boolean }) {
  const date = product.submittedAt && new Date(product.submittedAt);
  const category = feedCategoryLabel(product.category);
  return (
    <article className="product-card directory-card">
      <div className="directory-byline">
        <ProductMark logo={product.logo} title={product.title} eager={eager} />
        <div className="min-w-0">
          <h3>
            <Link href={`/products/${encodeURIComponent(product.id)}`} prefetch={false} className="card-primary-link">
              {product.title}
              {product.website && <ProfileVerification product={product} compact />}
            </Link>
          </h3>
          <p className="truncate">By {product.makerName}</p>
        </div>
      </div>
      <p className="directory-summary line-clamp-2">{product.tagline}</p>
      <div className="directory-meta">
        {product.categoryName && product.category
          ? <Link href={`/categories/${product.category}`} className="card-secondary-link">{product.categoryName}</Link>
          : category && <span>{category}</span>}
        {date && Number.isFinite(date.getTime()) && <time dateTime={date.toISOString()}>{dateFormat.format(date)}</time>}
        {!!product.votesCount && <span>{product.votesCount} {product.votesCount === 1 ? "vote" : "votes"}</span>}
      </div>
      <div className="directory-links">
        <span aria-hidden="true">View product <span>→</span></span>
        {product.website && <a className="card-secondary-link" href={product.website} target="_blank" rel={product.rel}
          aria-label={`Visit ${product.title} official website`}>Visit website ↗</a>}
      </div>
    </article>
  );
}

export default memo(DirectoryCard);
