"use client";

import { useEffect, useState } from "react";
import Link from "./NavigationLink";
import { ApiRequestError, AuthSessionExpiredError, authenticatedJson } from "@/lib/arenaApi";
import { getSubmissionPlan } from "@/lib/submissionPlans";
import type { LaunchOrderSummary } from "@/lib/launchOrders";
import { clearDashboardCache, readDashboardCache, writeDashboardCache } from "@/lib/dashboardCache";

import { pendingCheckouts, forgetCheckout } from "@/lib/pendingCheckout";

type Order = LaunchOrderSummary;
const displayDate = (value: string) => new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" }).format(new Date(value));
function accessFailure(error: unknown) {
  return error instanceof AuthSessionExpiredError || (error instanceof ApiRequestError && [401, 403].includes(error.status));
}
export default function LaunchOrders({ userId, focusedOrderId }: { userId: string; focusedOrderId?: string }) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [recoveryIncomplete, setRecoveryIncomplete] = useState(false);
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    if (!userId) return;
    let active = true;
    const cached = readDashboardCache("orders", userId);
    if (cached) { setOrders(cached); setError(""); }
    async function refresh() {
      const path = "/api/payments/orders";
      const result = await authenticatedJson<{ userId: string; orders: Order[] }>(path, undefined, "GET").catch(failure => {
        if (!cached?.length || accessFailure(failure)) throw failure;
        return null;
      });
      if (!active) return;
      if (!result) { setRecoveryIncomplete(true); return; }
      if (result.userId !== userId) throw new ApiRequestError(403, "Account changed. Please refresh.");
      setOrders(result.orders);
      setError("");
      writeDashboardCache("orders", userId, result.orders);
      let incomplete = false;
      for (const { orderId, sessionId } of pendingCheckouts(userId)) {
        if (!active) return;
        if (!result.orders.some(order => order.id === orderId)) {
          try {
            const { order } = await authenticatedJson<{ order: Order }>(path + "/" + orderId + "/reconcile", { sessionId });
            if (!active) return;
            if (order.status === "paid" && order.id === orderId) {
              result.orders = [...result.orders, order].sort((a, b) => (Date.parse(b.created_at ?? "") || 0) - (Date.parse(a.created_at ?? "") || 0)).slice(0, 50);
              setOrders(result.orders);
              writeDashboardCache("orders", userId, result.orders);
            }
          } catch (failure) {
            if (accessFailure(failure)) throw failure;
            if (failure instanceof ApiRequestError && failure.code === "payment_pending") continue;
            if (!(failure instanceof ApiRequestError && [400, 404, 410].includes(failure.status))) {
              incomplete = true;
              continue;
            }
          }
        }
        forgetCheckout(userId, orderId);
      }
      // An email can refer to an older order beyond the recent history limit.
      if (focusedOrderId && !result.orders.some(order => order.id === focusedOrderId)) {
        try {
          const { order } = await authenticatedJson<{ order: Order }>(`/api/payments/orders/${focusedOrderId}`, undefined, "GET");
          if (order.status === "paid") result.orders.unshift(order);
        } catch (failure) {
          if (!(failure instanceof ApiRequestError && failure.status === 404)) throw failure;
        }
      }
      if (active) { setOrders(result.orders); setRecoveryIncomplete(incomplete); setError(""); }
    }
    void refresh().catch(failure => {
      if (!active) return;
      if (accessFailure(failure)) { clearDashboardCache(); setOrders([]); }
      setError(failure instanceof Error ? failure.message : "Could not load your launch orders.");
    })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [userId, focusedOrderId, revision]);
  useEffect(() => {
    if (!focusedOrderId) return;
    const target = document.getElementById(`launch-order-${focusedOrderId}`);
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: "center" });
  }, [focusedOrderId, orders]);
  return <section data-console-section id="order-history" className="glass-panel border border-zinc-200/80 bg-white p-5 md:p-7 space-y-5" aria-label="Order history" aria-busy={loading}>
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div><p className="launch-eyebrow mb-2">Your launch, at a glance</p><h2 className="text-xl font-semibold tracking-tight">Order history</h2></div>
      <button type="button" className="submission-back-link" disabled={loading} onClick={() => { setLoading(true); setRevision(value => value + 1); }}>{loading ? "Loading…" : "Refresh orders"}</button>
    </div>
    <p className="text-sm leading-6 text-zinc-500">Your latest 50 paid orders stay here, including orders awaiting product information. Unpaid checkouts are not shown.</p>
    {recoveryIncomplete && <p role="status" className="text-sm text-stone-600">Recent payments could not all be checked. Use Refresh orders to try again.</p>}
    {!loading && !error && !recoveryIncomplete && focusedOrderId && !orders.some(order => order.id === focusedOrderId) && <p role="status" className="text-sm text-stone-600">This order is unavailable. Sign in with the account used to purchase it.</p>}
    {loading && !orders.length ? <p role="status">Loading orders…</p> : error ? <div role="alert"><p>{error}</p><button type="button" className="submission-back-link mt-3" onClick={() => { setLoading(true); setRevision(value => value + 1); }}>Retry orders</button></div> : !orders.length ? !recoveryIncomplete && <p className="text-sm text-zinc-500">No paid orders yet. Your free product profiles are listed separately.</p> : <ul className="divide-y divide-zinc-200">{orders.map(order => <li key={order.id} id={`launch-order-${order.id}`} tabIndex={order.id === focusedOrderId ? -1 : undefined} className={`flex flex-wrap items-center justify-between gap-4 py-5 ${order.id === focusedOrderId ? "rounded-md bg-amber-50 px-3" : ""}`}>
      <div className="min-w-0 flex-1">
        <strong className="break-words text-base tracking-tight">{order.product_name || (order.plan === "slot" ? "Additional product listing" : `${getSubmissionPlan(order.plan)?.name} directory submissions`)}</strong>
        <p className="mt-1 text-sm text-stone-600">{getSubmissionPlan(order.plan)?.name} · {new Intl.NumberFormat("en-US", { style: "currency", currency: order.currency }).format(order.amount_total / 100)}</p>
        <p className={`mt-2 text-sm font-medium ${order.status === "paid" ? "text-emerald-700" : "text-stone-500"}`}>{order.status === "paid" ? order.details_submitted_at ? "Paid · Details received" : order.draft_saved_at ? "Paid · Draft saved" : "Paid · Awaiting product details" : order.status === "pending" ? "Payment pending" : order.status === "expired" ? "Checkout expired" : "Payment failed"}</p>
        <dl className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-stone-500">
          {order.created_at && <div><dt className="inline">Placed </dt><dd className="inline">{displayDate(order.created_at)}</dd></div>}
          {order.paid_at && <div><dt className="inline">Paid </dt><dd className="inline">{displayDate(order.paid_at)}</dd></div>}
          {order.details_submitted_at && <div><dt className="inline">Details received </dt><dd className="inline">{displayDate(order.details_submitted_at)}</dd></div>}
        </dl>
        <p className="mt-2 break-all font-mono text-[10px] text-stone-400">Order {order.id}</p>
        {order.product_id && <p className="mt-3"><Link href={`/products/${encodeURIComponent(order.product_id)}`} className="submission-back-link">View product profile →</Link></p>}
        {order.status === "paid" && order.details_submitted_at && <p className="mt-3 max-w-xl text-xs leading-5 text-stone-500">{order.plan === "slot" ? "Your product listing has been published." : "Your details are received. Directory submissions will be completed within 10 business days, with the report sent to your delivery email."}</p>}
      </div>
      <Link className={order.status === "paid" && !order.details_submitted_at ? "exhibition-button" : "submission-back-link"} href={order.status === "paid" && !order.details_submitted_at ? `/submit/details?order=${order.id}` : `/submit/result?order=${order.id}`}>{order.status === "paid" && !order.details_submitted_at ? order.draft_saved_at ? "Continue editing →" : "Complete product details →" : "View order →"}</Link>
    </li>)}</ul>}
  </section>;
}
