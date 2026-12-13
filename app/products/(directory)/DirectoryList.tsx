"use client";

import { memo, useEffect, useRef, useState, type ReactNode } from "react";
import DirectoryCard from "@/app/components/DirectoryCard";
import type { DirectoryBatch } from "@/lib/server/productDirectory";

const CardBatch = memo(function CardBatch({ cards, first }: { cards: DirectoryBatch["cards"]; first: boolean }) {
  return (
    <div className="directory-grid">
      {cards.map((product, i) => <DirectoryCard key={product.id} product={product} eager={first && i < 6} />)}
    </div>
  );
});

function firstPage({ cards, next, total }: DirectoryBatch) {
  return { batches: [cards], next, total };
}

export default function DirectoryList({ initial, groups, children }: {
  initial: DirectoryBatch; groups: string[]; children: ReactNode;
}) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [results, setResults] = useState(() => firstPage(initial));
  const [request, setRequest] = useState<{ after: string } | null>(null);
  const [failed, setFailed] = useState(false);
  const list = useRef<HTMLDivElement>(null);

  function filter(text: string, group: string) {
    setQuery(text);
    setCategory(group);
    setFailed(false);
    if (!text.trim() && !group) {
      setResults(firstPage(initial));
      setRequest(null);
    } else {
      setRequest({ after: "" });
    }
  }

  useEffect(() => {
    if (!request || failed) return;
    const controller = new AbortController();
    const { after } = request;
    const timer = window.setTimeout(async () => {
      try {
        const params = new URLSearchParams({ q: query.trim(), category, after });
        // Start fetching immediately. Give the loading dots time to show even
        // for cached batches, without delaying searches or slower responses.
        const [response] = await Promise.all([
          fetch("/api/products?" + params, { signal: controller.signal }),
          after && !window.matchMedia("(prefers-reduced-motion: reduce)").matches
            ? new Promise(resolve => window.setTimeout(resolve, 320)) : null,
        ]);
        if (!response.ok) throw new Error("Directory unavailable");
        const batch: DirectoryBatch = await response.json();
        if (controller.signal.aborted) return;
        if (after && batch.cards.length && list.current) {
          // After a fling into the footer, don't skip the first new rows
          // above the viewport or under the sticky navigation.
          const top = document.querySelector(".product-directory > header")?.getBoundingClientRect().bottom ?? 0;
          const overshoot = list.current.getBoundingClientRect().bottom - top;
          if (overshoot < 0) window.scrollBy(0, overshoot);
        }
        setResults(previous => after ? {
          batches: batch.cards.length ? [...previous.batches, batch.cards] : previous.batches,
          next: batch.next,
          total: batch.total,
        } : firstPage(batch));
        setRequest(null);
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      }
    }, !after && query ? 180 : 0);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [request, failed, query, category]);

  useEffect(() => {
    const after = results.next;
    const grid = list.current;
    if (!after || request || !grid) return;
    // Measure the actual last row, including wrapped titles and responsive
    // columns. Wait for the drag to end before extending the scroll range.
    const startY = window.scrollY;
    const onEnd = () => {
      if (window.scrollY <= startY || grid.getBoundingClientRect().bottom > window.innerHeight + 1) return;
      setRequest({ after });
    };
    if ("onscrollend" in document) {
      document.addEventListener("scrollend", onEnd);
      return () => document.removeEventListener("scrollend", onEnd);
    }
    let timer: number;
    const onScroll = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(onEnd, 140);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.clearTimeout(timer);
    };
  }, [results.next, request]);

  const searching = request?.after === "";
  return (
    <section aria-labelledby="product-directory-heading">
      <div className="directory-tools">
        <h2 id="product-directory-heading">{query.trim() ? "Search results" : "Latest launches"}</h2>
        <span className="directory-count" role="status">
          {!searching && `${results.total} ${results.total === 1 ? "product" : "products"}`}
        </span>
        <div role="search" className="directory-search">
          <label>
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
              <circle cx="10" cy="10" r="7" /><path d="m15 15 6 6" />
            </svg>
            <input type="search" maxLength={256} aria-label="Search products" placeholder="Search products" value={query} onChange={event => filter(event.target.value, category)} />
          </label>
          {groups.length > 0 && <select aria-label="Filter by category" value={category} onChange={event => filter(query, event.target.value)}>
            <option value="">All categories</option>
            {groups.map(group => <option key={group}>{group}</option>)}
          </select>}
        </div>
      </div>
      {results.batches[0].length > 0 && !(searching && failed) ? <div ref={list} className="directory-batches" aria-busy={!!request && !failed}>
        {results.batches.map((cards, i) => <CardBatch key={cards[0].id} cards={cards} first={i === 0} />)}
      </div> : !searching && <div className="directory-empty">
        <p>No products match these filters.</p>
        <button type="button" className="exhibition-button" onClick={() => filter("", "")}>Clear filters</button>
      </div>}
      {(results.next || request) && <button type="button" className="directory-more"
        aria-label={failed ? "Retry loading products" : request ? "Loading products" : "Load more products"}
        aria-busy={!!request && !failed} disabled={!!request && !failed}
        onClick={() => {
          if (failed) setFailed(false);
          else if (results.next) setRequest({ after: results.next });
        }}>
        {failed ? <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M20 7v5h-5M19.7 11a8 8 0 1 0-2 6.5" />
        </svg> : <><span /><span /><span /></>}
      </button>}
      {!query.trim() && !category && children}
    </section>
  );
}
