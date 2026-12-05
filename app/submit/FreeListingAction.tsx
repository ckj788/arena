"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import useSWR from "swr";
import { authenticatedJson } from "@/lib/arenaApi";
import { useSubmissionAccess } from "@/app/components/SubmissionAccess";
import type { useDirectoryCheckout } from "./DirectoryCheckout";

type SlotCheckout = ReturnType<ReturnType<typeof useDirectoryCheckout>["forPlan"]>;

const detailsPath = "/submit/details?plan=free";

export function useListingAllowance(userId: string | null) {
  return useSWR(
    userId ? ["/api/arena/free-listing", userId] : null,
    ([path]) => authenticatedJson<{ used: boolean }>(path, undefined, "GET"),
    { shouldRetryOnError: false },
  );
}

export default function FreeListingAction({ slot }: { slot: SlotCheckout }) {
  const router = useRouter();
  const { userId, status, requestSubmission } = useSubmissionAccess();
  const [requestedBy, setRequestedBy] = useState<string | null>(null);
  const { data, error, mutate } = useListingAllowance(userId);
  const [failedFor, setFailedFor] = useState<string | null>(null);
  const requested = Boolean(userId && requestedBy === userId);

  useEffect(() => {
    if (!requested || !userId) return;
    let active = true;
    void mutate().then(result => {
      if (!active) return;
      if (result?.used === false) router.push(detailsPath);
      if (!result) setFailedFor(userId);
      setRequestedBy(null);
    }).catch(() => {
      if (!active) return;
      setFailedFor(userId);
      setRequestedBy(null);
    });
    return () => { active = false; };
  }, [requested, userId, mutate, router]);

  function submit() {
    if (!userId) { void requestSubmission(detailsPath); return; }
    setFailedFor(null);
    setRequestedBy(userId);
  }

  if (userId && data?.used === true) {
    return <>
      <div className="launch-free-copy">
        <h2 id="free-listing-title">Extra listing</h2>
        <p>List another product for $5.99 with a permanent SEO boost.</p>
      </div>
      <div className="launch-free-action">
        <button type="button" className="launch-card-choice" disabled={slot.disabled} aria-busy={slot.busy} onClick={slot.start}>Add one listing · $5.99</button>
        {slot.error && <p className="launch-plan-error" role="alert">{slot.error}</p>}
      </div>
    </>;
  }

  const checking = status === "checking" || Boolean(userId && !data && !error && failedFor !== userId);
  const failed = Boolean(userId && (failedFor === userId || (!data && error)));

  return <>
    <div className="launch-free-copy">
      <h2 id="free-listing-title">{checking || failed ? "Product listing" : "Free Product Listing"}</h2>
      {failed
        ? <p role="alert">Couldn’t check your free listing. Please try again.</p>
        : <p>Get your product on IndieClash, join the Arena, and get community feedback.</p>}
    </div>
    <div className="launch-free-action">
      <button type="button" className="launch-card-choice" disabled={checking || requested} onClick={submit}>
        {checking || requested ? "Checking listing…" : failed ? "Retry" : <>Submit for Free <span aria-hidden="true">→</span></>}
      </button>
    </div>
  </>;
}
