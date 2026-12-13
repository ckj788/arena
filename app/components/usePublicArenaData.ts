"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Bracket, Match, Product } from "@/lib/mockData";
import { catalogueProducts, isFreshCatalogue, refreshCatalogue, type CataloguePage, type CataloguePreview } from "@/lib/cataloguePages";
import { getActiveRound, getBracketSize, getInitialRoundNumber, getRoundMatches, loadBracket, loadProducts } from "@/lib/arenaStore";
import { supabase } from "@/lib/supabaseClient";

export function firstOpenBracketMatch(bracket: Bracket): Match | null {
  const round = bracket.status === "active"
    ? getActiveRound(bracket)
    : getInitialRoundNumber(getBracketSize(bracket));
  const matches = getRoundMatches(bracket, round);
  return matches.find((match) => !match.winnerId) || matches[0] || null;
}

type Scope = "discover" | "arena" | "champions" | "console" | "free" | "paid";

async function refreshPreview(previous: CataloguePreview, signal: AbortSignal) {
  const response = await fetch("/api/arena/catalogue?view=" + previous.view, {
    signal, cache: "no-store", headers: { "If-None-Match": previous.etag },
  });
  if (response.status === 304) return previous;
  if (!response.ok) throw new Error("Unable to refresh products.");
  const data: CataloguePreview | CataloguePage = await response.json();
  if ("view" in data && data.view === previous.view) return data;
  // During rolling deploys the older endpoint may return the first full page.
  if ("next" in data && !data.next) return [data];
  return refreshCatalogue([], signal);
}

export default function usePublicArenaData(
  scope: Scope, initialPreview: CataloguePreview | undefined, initialProducts: Product[],
  initialPastChampions: Product[], initialBracket: Bracket | null,
) {
  const [products, setProducts] = useState(initialPreview?.products ?? initialProducts);
  const [preview, setPreview] = useState(initialPreview);
  const [pastChampions, setPastChampions] = useState(initialPastChampions);
  const [bracket, setBracket] = useState(initialBracket);
  const [activeMatch, setActiveMatch] = useState(() => initialBracket && firstOpenBracketMatch(initialBracket));
  const [publicSyncError, setPublicSyncError] = useState<string | null>(null);
  const [isPublicSyncPending, setIsPublicSyncPending] = useState(false);
  const pages = useRef<CataloguePage[]>([]);
  const previewRef = useRef(initialPreview);
  const [expanded, setExpanded] = useState(false);
  const pending = useRef<AbortController | null>(null);
  const lastSuccess = useRef(0);
  const isResettingRef = useRef(false);
  const isSyncLockedRef = useRef(false);
  const votePendingRef = useRef(false);
  const publicRevisionRef = useRef(0);

  const syncCloudData = useCallback(async (initialRefresh = false) => {
    if (scope === "paid" || isResettingRef.current || isSyncLockedRef.current || votePendingRef.current || pending.current) return;
    if (!supabase) {
      previewRef.current = undefined;
      setPreview(undefined);
      setProducts(loadProducts());
      const saved = loadBracket();
      setBracket(saved);
      setActiveMatch(saved && firstOpenBracketMatch(saved));
      return;
    }
    if (Date.now() - lastSuccess.current < 1000) return;
    const controller = new AbortController();
    pending.current = controller;
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(15_000)]);
    const revision = publicRevisionRef.current;
    setIsPublicSyncPending(true);
    try {
      const activityView = scope === "discover" || scope === "console" ? "bracket" : scope;
      const activity = scope === "free" ? Promise.resolve({}) : fetch("/api/arena/activity?view=" + activityView, { signal })
        .then(async response => {
          if (!response.ok) throw new Error("Unable to refresh the Arena.");
          return response.json();
        });
      const current = previewRef.current;
      const compact = current?.view === scope && !expanded;
      const reuse = scope === "discover" && initialRefresh && !expanded &&
        isFreshCatalogue(current ? [current] : pages.current, Date.now());
      const [updated, live]: [CataloguePage[] | CataloguePreview, { bracket?: Bracket | null; champions?: Product[] }] = await Promise.all([
        scope === "champions" || reuse ? current ?? pages.current
          : compact && current ? refreshPreview(current, signal) : refreshCatalogue(pages.current, signal), activity,
      ]);
      if (controller.signal.aborted || isSyncLockedRef.current || votePendingRef.current || revision !== publicRevisionRef.current) return;
      if (!Array.isArray(updated)) {
        if (updated !== current) {
          previewRef.current = updated;
          setPreview(updated);
          setProducts(updated.products);
        }
      } else if (updated !== pages.current) {
        previewRef.current = undefined;
        setPreview(undefined);
        pages.current = updated;
        setProducts(catalogueProducts(updated));
      }
      if (live.champions) setPastChampions(live.champions);
      if (live.bracket !== undefined) {
        const next = live.bracket;
        setBracket(next);
        setActiveMatch(current => next && (getRoundMatches(next, getActiveRound(next)).find(match => match.id === current?.id) ?? firstOpenBracketMatch(next)));
      }
      lastSuccess.current = Date.now();
      setPublicSyncError(null);
    } catch (failure) {
      if (!controller.signal.aborted) setPublicSyncError(failure instanceof Error && failure.message.startsWith("Unable to refresh")
        ? failure.message : "Unable to refresh products.");
    } finally {
      if (pending.current === controller) {
        pending.current = null;
        setIsPublicSyncPending(false);
      }
    }
  }, [scope, expanded]);

  useEffect(() => {
    if (scope === "paid") return;
    lastSuccess.current = 0;
    const frame = requestAnimationFrame(() => void syncCloudData(true));
    const refresh = () => { if (supabase && document.visibilityState === "visible") void syncCloudData(); };
    const timer = window.setInterval(refresh, 60_000);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      pending.current?.abort();
      pending.current = null;
      cancelAnimationFrame(frame);
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [scope, syncCloudData]);

  // Switching mode also cancels any older compact refresh. A late preview
  // must never replace the complete list while the user is paging through it.
  const expandCatalogue = useCallback(() => {
    if (expanded) void syncCloudData();
    else setExpanded(true);
  }, [expanded, syncCloudData]);
  return { products, setProducts, preview, expandCatalogue, pastChampions, setPastChampions, bracket, setBracket, activeMatch, setActiveMatch,
    publicSyncError, isPublicSyncPending, syncCloudData, isResettingRef, isSyncLockedRef, votePendingRef, publicRevisionRef };
}
