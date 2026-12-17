"use client";

import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import ProductMark from "./ProductMark";
import ProfileVerification from "./ProfileVerification";
import Link from "@/app/components/NavigationLink";
import { gsap } from "gsap";
import type { Product } from "@/lib/mockData";
import { DISCOVERY_PREVIEW_SIZE } from "@/lib/cataloguePages";
import { recordQualifiedExposure } from "@/lib/arenaApi";
import { compareLaunchDate, hasActiveDiscoveryBoost } from "@/lib/discoveryRanking";
import { observeQualifiedExposures } from "@/lib/qualifiedExposure";

const BATCH_SIZE = 6;

interface FairDiscoverySectionProps {
  products: Product[];
  total: number;
  onExpand: () => void;
  onAdvance?: () => void;
}

function FairDiscoverySection({ products, total, onExpand, onAdvance }: FairDiscoverySectionProps) {
  const [batchIndex, setBatchIndex] = useState(0);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [gridHeight, setGridHeight] = useState<number>();
  const sectionRef = useRef<HTMLElement | null>(null);
  const gridRef = useRef<HTMLDivElement | null>(null);
  const isTransitioningRef = useRef(false);
  const recordedExposureIdsRef = useRef<Set<string>>(new Set());

  const sequence = useMemo(() => [...products].sort(compareLaunchDate), [products]);
  const batchCount = Math.ceil(total / BATCH_SIZE);
  const activeBatchIndex = batchCount ? batchIndex % batchCount : 0;
  const visibleProducts = useMemo(() => {
    const start = activeBatchIndex * BATCH_SIZE;
    return sequence.slice(start, start + BATCH_SIZE);
  }, [activeBatchIndex, sequence]);
  // Page progress is independent of the visibility-based impression tracking below.
  const seenCount = activeBatchIndex * BATCH_SIZE + visibleProducts.length;
  const partial = total > products.length;
  // Deep browsing uses the original complete catalogue. Start it four
  // transitions early, without fetching it for visitors who only see the grid.
  const requested = useRef(false);
  useEffect(() => {
    if (partial && !requested.current && seenCount >= DISCOVERY_PREVIEW_SIZE - BATCH_SIZE * 4) {
      requested.current = true;
      onExpand();
    }
  }, [partial, seenCount, onExpand]);
  const deferredAdvance = useRef(false);
  useEffect(() => {
    if (!partial && deferredAdvance.current) {
      deferredAdvance.current = false;
      setBatchIndex(index => batchCount ? (index + 1) % batchCount : 0);
    }
  }, [partial, batchCount]);

  useLayoutEffect(() => {
    const grid = gridRef.current;
    if (!grid || !isTransitioningRef.current) return;
    const media = gsap.matchMedia(sectionRef);
    media.add("(prefers-reduced-motion: no-preference)", () => {
      gsap.fromTo(grid, { opacity: 0, x: 14, willChange: "transform,opacity" }, {
        opacity: 1, x: 0, duration: 0.36, ease: "power3.out",
        clearProps: "transform,opacity,visibility,willChange",
        onComplete: () => { isTransitioningRef.current = false; setIsTransitioning(false); },
      });
    });
    // Also release the button if reduced motion is enabled mid-transition.
    const release = window.setTimeout(() => {
      isTransitioningRef.current = false;
      setIsTransitioning(false);
    }, 500);
    return () => { media.revert(); gsap.set(grid, { clearProps: "transform,opacity,visibility,willChange" }); window.clearTimeout(release); };
  }, [activeBatchIndex]);

  useEffect(() => {
    const grid = gridRef.current;
    const onResize = () => setGridHeight(undefined);
    window.addEventListener("resize", onResize);
    return () => { if (grid) gsap.killTweensOf(grid); window.removeEventListener("resize", onResize); };
  }, []);

  useEffect(() => {
    if (!visibleProducts.length || typeof IntersectionObserver === "undefined") return;
    const elements = Array.from(gridRef.current?.querySelectorAll<HTMLElement>("[data-qualified-exposure-id]") || []);
    return observeQualifiedExposures(elements, recordedExposureIdsRef.current, recordQualifiedExposure);
  }, [visibleProducts]);

  const showNext = () => {
    if (batchCount <= 1 || isTransitioningRef.current) return;
    if (partial && seenCount >= DISCOVERY_PREVIEW_SIZE) {
      deferredAdvance.current = true;
      onExpand();
      return;
    }
    isTransitioningRef.current = true;
    setIsTransitioning(true);
    if (gridRef.current) setGridHeight(gridRef.current.getBoundingClientRect().height);
    onAdvance?.();

    const swapBatch = () => setBatchIndex((activeBatchIndex + 1) % batchCount);

    const grid = gridRef.current;
    if (!grid || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      swapBatch();
      isTransitioningRef.current = false;
      setIsTransitioning(false);
      return;
    }

    // Finish fading before changing text. Swapping a half-visible grid looks
    // like a flash even when every frame is fast. No layout properties animate.
    gsap.to(grid, {
      x: -10,
      opacity: 0,
      duration: 0.12,
      ease: "power2.in",
      willChange: "transform,opacity",
      force3D: true,
      overwrite: true,
      onComplete: swapBatch,
    });
  };

  return (
    <section ref={sectionRef} id="new-and-unseen-section" data-home-reveal="discovery" className="exhibition-discovery border-t py-12 md:py-16">
      <div className="mb-7 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-2xl">
          <div className="exhibition-section-heading"><span className="exhibition-index" aria-hidden="true">02 /</span><h2 className="exhibition-section-title">Worth a closer look</h2></div>
        </div>
        <div className="flex shrink-0 flex-col items-start gap-2 sm:items-end">
          <Link href="/products" prefetch={false} className="inline-flex min-h-11 items-center text-sm font-medium text-zinc-600 hover:text-zinc-950">Explore all {total} products →</Link>
          {batchCount > 1 && <div className="flex items-center gap-4">
            <span className="text-xs tabular-nums text-zinc-500">{seenCount} of {total} explored</span>
            <button type="button" onClick={showNext} disabled={isTransitioning} aria-controls="discovery-grid" aria-busy={isTransitioning}
              className="min-h-11 min-w-36 rounded-md border border-[#dfcfb4] bg-[#faf3e7]/80 px-4 text-sm font-medium text-[#89591e] shadow-2xs transition-colors hover:bg-[#f6e8cf] disabled:cursor-wait">
              {isTransitioning ? "Changing products…" : activeBatchIndex >= batchCount - 1 ? "Explore again ↻" : `Next ${Math.min(BATCH_SIZE, total - ((activeBatchIndex + 1) * BATCH_SIZE))} products →`}
            </button>
          </div>}
        </div>
      </div>

      {visibleProducts.length ? (
        <div
          id="discovery-grid"
          ref={gridRef}
          style={{ minHeight: gridHeight }}
          className="grid gap-px overflow-hidden rounded-xl border border-zinc-200/90 bg-zinc-200/60 shadow-xs md:grid-cols-2 lg:grid-cols-3"
          aria-label="Products to discover"
        >
          {visibleProducts.map((product) => (
            <article
              key={product.id}
              data-qualified-exposure-id={product.id}
              data-discovery-card
              className="product-card group relative flex h-80 flex-col bg-white p-5 transition-colors duration-150 hover:bg-zinc-50/90"
            >
              <div className="flex items-start justify-between gap-4">
                <ProductMark logo={product.logo} title={product.title} size="small" />
                {hasActiveDiscoveryBoost(product) && <span className="rounded border border-[#dfcfb4]/80 bg-[#faf3e7] px-2 py-0.5 text-xs font-medium text-[#89591e]">Peer contributor</span>}
              </div>
              <div className="mt-5 flex-1">
                <Link href={`/products/${encodeURIComponent(product.id)}`} prefetch className="card-primary-link line-clamp-2 text-lg font-semibold text-zinc-950 transition-colors group-hover:text-amber-600">
                  {product.title}
                  <ProfileVerification product={product} compact />
                </Link>
                <p className="mt-2 line-clamp-3 text-sm leading-6 text-zinc-600">{product.tagline}</p>
              </div>
              <div className="mt-5 flex items-center justify-between gap-3 border-t border-zinc-100 pt-4 text-xs text-zinc-500">
                <span className="min-w-0 truncate">By {product.makerName}</span>
                <span className="shrink-0 font-medium text-zinc-700 transition-colors group-hover:text-zinc-950" aria-hidden="true">View product ↗</span>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="rounded-md border border-dashed border-zinc-300 p-10 text-center font-mono text-xs text-zinc-500">
          [ Discovery queue is waiting for its first launch. ]
        </div>
      )}
      {batchCount > 1 && <div className="mt-5 flex justify-center md:hidden">
        <button type="button" disabled={isTransitioning} aria-controls="discovery-grid" aria-busy={isTransitioning}
          onClick={() => {
            showNext();
            sectionRef.current?.scrollIntoView({ block: "start", behavior: "auto" });
            sectionRef.current?.querySelector<HTMLButtonElement>("button[aria-controls='discovery-grid']")?.focus({ preventScroll: true });
          }}
          className="min-h-11 rounded-md border border-[#dfcfb4] bg-[#faf3e7] px-5 text-sm font-medium text-[#89591e]">
          {isTransitioning ? "Changing products…" : activeBatchIndex >= batchCount - 1 ? "Explore again ↑" : "See the next products ↑"}
        </button>
      </div>}
    </section>
  );
}

// The Arena clock updates the parent every second. Discovery only needs to
// render again when its own state or the product collection changes.
export default React.memo(
  FairDiscoverySection,
  (previous, next) => previous.products === next.products && previous.total === next.total &&
    previous.onExpand === next.onExpand && previous.onAdvance === next.onAdvance,
);
