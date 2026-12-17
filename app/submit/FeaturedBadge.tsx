import { useEffect, useRef, useState } from "react";
import { BADGES, badgeHomepage, badgeHtml, badgeIssues, isHostedBadgeUrl, type BadgeIssue } from "@/lib/featuredBadge";
import { ApiRequestError, authenticatedJson } from "@/lib/arenaApi";
import styles from "./FeaturedBadge.module.css";

export type BadgeCheck = { key: string; proof?: string; pending?: boolean; error?: string; issue?: BadgeIssue };

const checks = [
  "Public homepage",
  "Badge image",
  "Link to Indie Clash",
  "Visible",
] as const;

// Stop at the first failure. A network error leaves the remaining checks unknown.
const failures = {
  BADGE_DOMAIN: ["fail"],
  BADGE_UNREACHABLE: ["fail"],
  BADGE_HOMEPAGE: ["fail"],
  BADGE_CODE: ["pass", "fail"],
  BADGE_LINK: ["pass", "pass", "fail"],
  BADGE_ASSET: ["pass", "pass", "pass", "fail"],
  BADGE_IMAGE: ["pass", "pass", "pass", "fail"],
  BADGE_DESKTOP: ["pass", "pass", "pass", "fail"],
} satisfies Record<BadgeIssue, ("pass" | "fail")[]>;

function CheckIcon({ failed = false }: { failed?: boolean }) {
  return <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor"
    strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={failed ? "M4 4l8 8M12 4l-8 8" : "M2.5 8l3.5 3.5 7.5-7.5"} />
  </svg>;
}

function VerificationChecklist({ check }: { check: BadgeCheck }) {
  const results = check.issue ? failures[check.issue] : [];
  return <ul aria-label="Badge checks" aria-busy={!!check.pending} className={styles.checklist}>
    {checks.map((label, index) => {
      const state = check.proof ? "pass" : check.pending ? "pending" : results[index] ?? "unknown";
      return <li key={label} data-state={state}>
        <span className={styles.icon} aria-hidden="true">
          {(state === "pass" || state === "fail") && <CheckIcon failed={state === "fail"} />}
        </span>
        {label}
        <span className="sr-only">{state === "pass" ? "Passed" : state === "fail" ? "Failed" : state === "pending" ? "Checking" : "Not confirmed"}</span>
      </li>;
    })}
  </ul>;
}

export default function FeaturedBadge({ website, checkKey, check, onChange, disabled, required, paymentConfirmed = false }: {
  paymentConfirmed?: boolean;
  required: boolean | null;
  website?: string; checkKey: string; check?: BadgeCheck;
  onChange: (value: BadgeCheck | null) => void; disabled: boolean;
}) {
  const code = useRef<HTMLElement>(null);
  const request = useRef<symbol | null>(null);
  useEffect(() => {
    return () => { request.current = null; };
  }, [checkKey]);
  const [copied, setCopied] = useState("");
  const [badge, setBadge] = useState(BADGES[0]);
  const hosted = isHostedBadgeUrl(website);
  const homepage = hosted ? undefined : badgeHomepage(website);
  const html = badgeHtml(badge);
  async function copy() {
    try {
      await navigator.clipboard.writeText(html);
      setCopied(html);
      setTimeout(() => setCopied(""), 2400);
    } catch {
      if (code.current) window.getSelection()?.selectAllChildren(code.current);
    }
  }
  async function verify() {
    if (!homepage || !website) {
      onChange({ key: checkKey, error: "Enter your public HTTPS product website above first." });
      return;
    }
    const attempt = Symbol();
    request.current = attempt;
    onChange({ key: checkKey, pending: true });
    try {
      const { proof } = await authenticatedJson<{ proof: string }>("/api/arena/badge", { url: website }, "POST", 40_000);
      if (!proof) throw new Error("Could not verify the badge. Please try again.");
      if (attempt === request.current) onChange({ key: checkKey, proof });
    } catch (e) {
      if (attempt !== request.current) return;
      const issue = e instanceof ApiRequestError && e.code && Object.hasOwn(badgeIssues, e.code)
        ? e.code as BadgeIssue : undefined;
      onChange({ key: checkKey, issue, error: e instanceof Error ? e.message : "Verification failed. Please retry." });
    }
  }
  if (hosted && paymentConfirmed) return null;
  if (hosted) return <section aria-label="Website badge" className="rounded-xl border border-[#e6dbca] bg-[#fbf8f2] p-4 sm:p-5">
    <h3 className="text-[17px] font-semibold tracking-tight text-[#27231e]">Indie Clash badge</h3>
    <p role="status" className="mt-1 text-[13px] leading-5 text-[#655e55]">{badgeIssues.BADGE_DOMAIN}{" "}
      {required === true ? "You can still publish for $5.99 without a badge." : required === false ? "You can still submit for free without a badge." : null}
    </p>
  </section>;
  return <section aria-label={required === null ? "Website badge" : required ? "Required website badge" : "Optional website badge"} className="rounded-xl border border-[#e6dbca] bg-[#fbf8f2] p-4 sm:p-5">
    <h3 className="text-[17px] font-semibold tracking-tight text-[#27231e]">Indie Clash badge</h3>
    <p className="mt-1 text-[13px] leading-5 text-[#655e55]">{paymentConfirmed
      ? "Your payment includes a backlink. You can submit now or copy a badge for your homepage."
      : required
      ? "Verify your homepage badge to publish for free, or pay $5.99 to publish automatically without a badge. Both options include a backlink to your website."
      : "Add a badge to your homepage and verify it to get a backlink from your product profile."}</p>
    <div role="group" aria-label="Badge color" className="mt-4 grid grid-cols-[repeat(auto-fit,minmax(min(100%,216px),1fr))] gap-3">
      {BADGES.map(option => <button key={option.name} type="button" aria-label={option.name + " badge"} aria-pressed={option === badge}
        disabled={disabled || check?.pending} onClick={() => {
          if (option === badge) return;
          setBadge(option);
          setCopied("");
          onChange(null);
        }}
        className="flex cursor-pointer flex-col items-center gap-2.5 rounded-lg border border-[#e3dace] bg-white px-2 py-3 hover:border-[#bd9d76] aria-pressed:border-[#956027] aria-pressed:ring-1 aria-pressed:ring-[#956027] disabled:cursor-default">
        <img src={option.path} width="188" height="56" alt="Featured on Indie Clash" className="max-w-full" />
        <span className="flex items-center gap-1.5 text-xs font-medium text-[#473c2c]">
          <span aria-hidden="true" className={option === badge ? "size-3.5 rounded-full border-4 border-[#956027]" : "size-3.5 rounded-full border border-[#bdb2a3]"} />
          {option.name}
        </span>
      </button>)}
    </div>
    <div className="mt-4 min-w-0 rounded-lg border border-[#e2d9cc] bg-white">
      <div className="flex items-center justify-between gap-2 border-b border-[#f1ebe2] p-1.5 pl-3">
        <span className="text-xs font-medium text-[#655e55]">{badge.name} badge · HTML</span>
        <button type="button" onClick={copy} className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-md bg-[#f4efe7] px-3 py-2 text-xs font-medium text-[#473c2c] hover:bg-[#ebe2d6]">
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" aria-hidden="true"><rect x="5.5" y="5.5" width="9" height="9" rx="2"/><path d="M10.5 3.5v-.3a1.7 1.7 0 0 0-1.7-1.7H3.2a1.7 1.7 0 0 0-1.7 1.7v5.6a1.7 1.7 0 0 0 1.7 1.7h.3"/></svg>
          {copied === html ? "Copied!" : "Copy HTML"}
        </button>
      </div>
      <code ref={code} aria-label="Badge HTML"
        className="block select-all p-3 font-mono text-[11px] leading-[1.7] text-zinc-600 [overflow-wrap:anywhere]">
        {html}
      </code>
    </div>
    {check && <VerificationChecklist check={check} />}
    {!paymentConfirmed && <div className="mt-3 flex flex-wrap items-center justify-end gap-3">
      {!check?.proof && <div className="flex-1 basis-64 text-xs leading-5 text-[#655e55]" aria-live="polite">
        {check?.error ? <p role="alert" className="text-red-700">{check.error}</p>
          : !homepage ? <span>Enter your HTTPS website above to verify the badge.</span>
          : <span>Paste this code into the homepage HTML at <strong className="break-all">{homepage}</strong> and publish it. The footer is fine. Keep the badge visible and clickable on desktop.</span>}
      </div>}
      <button type="button" disabled={disabled || check?.pending || !!check?.proof || !homepage} onClick={verify}
        aria-busy={!!check?.pending} aria-live="polite" className={styles.action} data-verified={!!check?.proof}>
        {check?.proof ? <><CheckIcon />Verified</> : check?.error ? "Verify again" : "Verify"}
      </button>
    </div>}
  </section>;
}
