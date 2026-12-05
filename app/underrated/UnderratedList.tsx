"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "@/app/components/NavigationLink";
import { trustedProductImageUrl } from "@/lib/site";
import type { UnderratedBatch } from "@/lib/server/underratedFeed";

function ProductMark({ product }: { product: UnderratedBatch["cards"][number] }) {
  const image = trustedProductImageUrl(product.logo);
  if (image) return <img src={image} alt={`${product.title} logo`} className="h-9 w-9 rounded-md object-contain bg-white" />;
  const compactSymbol = product.logo && product.logo.length <= 8 && !product.logo.includes(":") && !product.logo.includes("/") ? product.logo : "🚀";
  return <span className="text-2xl" aria-hidden="true">{compactSymbol}</span>;
}

export default function UnderratedList({ initial, seed }: { initial: UnderratedBatch; seed: string }) {
  const [cards, setCards] = useState(initial.cards);
  const [next, setNext] = useState(initial.next);
  const [status, setStatus] = useState<"idle" | "loading" | "error">("idle");
  const more = useRef<HTMLButtonElement>(null);
  const inFlight = useRef<AbortController | null>(null);
  useEffect(() => () => inFlight.current?.abort(), []);

  const loadMore = useCallback(async () => {
    if (!next || inFlight.current) return;
    const controller = new AbortController();
    inFlight.current = controller;
    setStatus("loading");
    try {
      const params = new URLSearchParams({ seed, after: next });
      const response = await fetch("/api/underrated?" + params, { signal: controller.signal });
      if (!response.ok) throw new Error("Unable to load products.");
      const batch: UnderratedBatch = await response.json();
      if (controller.signal.aborted) return;
      setCards(previous => [...previous, ...batch.cards]);
      setNext(batch.next);
      setStatus("idle");
    } catch {
      if (!controller.signal.aborted) setStatus("error");
    } finally {
      inFlight.current = null;
    }
  }, [next, seed]);

  useEffect(() => {
    if (!more.current || status !== "idle" || !next || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) void loadMore();
    }, { rootMargin: "200px 0px" });
    observer.observe(more.current);
    return () => observer.disconnect();
  }, [loadMore, next, status]);

  return (
    <>
      <div className="grid gap-4 md:grid-cols-2">
        {cards.map((product) => {
          const { website, categoryName: category, boosted } = product;
          return (
            <article key={product.id} className="product-card relative flex flex-col rounded-xl border border-zinc-200/80 bg-white p-5 shadow-xs transition hover:-translate-y-0.5 hover:border-zinc-300 hover:shadow-sm">
              <div className="flex items-start gap-4">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-zinc-200/80 bg-white shadow-2xs">
                  <ProductMark product={product} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-bold text-zinc-950">
                      <Link href={`/products/${encodeURIComponent(product.id)}`} className="card-primary-link transition hover:text-amber-600">{product.title}</Link>
                    </h3>
                    {boosted ? <span className="rounded border border-violet-200/80 bg-violet-50 px-1.5 py-0.5 font-mono text-[8px] font-bold uppercase tracking-wider text-violet-700">Peer boost</span> : null}
                    {category && product.category ? <Link href={`/categories/${product.category}`} className="card-secondary-link font-mono text-[9px] uppercase tracking-wider text-violet-700 hover:text-violet-800">{category}</Link> : null}
                  </div>
                  <p className="mt-1 line-clamp-2 text-sm leading-6 text-zinc-600">{product.tagline}</p>
                </div>
              </div>
              <div className="mt-5 flex items-center justify-between border-t border-zinc-100 pt-4 text-xs text-zinc-500">
                <span>By {product.makerName}</span>
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-2 text-xs font-semibold">
                <span aria-hidden="true" className="inline-flex min-h-11 items-center text-zinc-700">View product →</span>
                {website ? (
                  <a href={website} target="_blank" rel={product.rel} className="card-secondary-link px-3 py-2 text-amber-600 hover:text-amber-700 transition">
                    Visit website ↗
                  </a>
                ) : null}
              </div>
            </article>
          );
        })}
      </div>
      {next && <div className="mt-6 text-center">
        <button ref={more} type="button" disabled={status === "loading"} onClick={loadMore}
          aria-label={status === "error" ? "Retry loading products" : status === "loading" ? "Loading products" : "Load more products"}
          aria-busy={status === "loading"}
          className="group inline-flex min-h-11 min-w-12 items-center justify-center gap-1.5 rounded-full text-violet-600 focus-visible:outline-2 focus-visible:outline-offset-2">
          {status === "error" ? (
            <svg aria-hidden="true" className="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
              <path d="M20 7v5h-5M19.7 11a8 8 0 1 0-2 6.5" />
            </svg>
          ) : [0, 1, 2].map(dot => (
            <span key={dot} aria-hidden="true" className="size-1.5 rounded-full bg-current motion-safe:group-aria-busy:animate-pulse" style={{ animationDelay: `${dot * 160}ms` }} />
          ))}
        </button>
      </div>}
    </>
  );
}
