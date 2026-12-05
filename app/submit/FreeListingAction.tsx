"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import useSWR from "swr";
import { authenticatedJson } from "@/lib/arenaApi";
import { useSubmissionAccess } from "@/app/components/SubmissionAccess";
import ClashLogo from "@/app/components/ClashLogo";
import useModalAccessibility from "@/app/components/useModalAccessibility";
import { useDirectoryCheckout } from "./DirectoryCheckout";

export function ListingSlotDialog({ onClose }: { onClose: () => void }) {
  const dialog = useRef<HTMLDivElement>(null);
  const slot = useDirectoryCheckout().forPlan("slot");
  const close = () => { if (!slot.busy) onClose(); };
  useModalAccessibility(true, dialog, close);
  return createPortal(
    <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/45 backdrop-blur-sm" onClick={close} />
      <div ref={dialog} role="dialog" aria-modal="true" aria-labelledby="slot-title" tabIndex={-1}
        className="product-form-dialog auth-dialog relative z-10 w-full max-w-sm rounded-2xl border border-zinc-200/90 bg-white p-8 text-zinc-900 shadow-xl">
        <button type="button" aria-label="Close listing options" onClick={close} disabled={slot.busy}
          className="auth-close absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full text-zinc-500 hover:bg-zinc-100">×</button>
        <div className="flex flex-col items-center text-center">
          <ClashLogo size="md" />
          <h2 id="slot-title" className="mt-5 text-2xl font-semibold tracking-tight">One extra directory listing</h2>
          <p className="mt-3 text-sm leading-6 text-zinc-500">Add one more product for $5.99 and get a permanent SEO backlink from its Indie Clash profile to your website.</p>
        </div>
        <div className="mt-7 space-y-3">
          <button className="auth-provider" type="button" disabled={slot.disabled} aria-busy={slot.busy} onClick={slot.start}>Add one listing · $5.99</button>
        </div>
        <p className="mt-3 text-center text-xs leading-5 text-zinc-500">Any Promote plan unlocks unlimited free listings for your account.</p>
        {slot.error && <p role="alert" className="mt-4 text-sm text-red-700">{slot.error}</p>}
      </div>
    </div>, document.body);
}

const detailsPath = "/submit/details?plan=free";

export function useListingAllowance(userId: string | null) {
  return useSWR(
    userId ? ["/api/arena/free-listing", userId] : null,
    ([path]) => authenticatedJson<{ used: boolean }>(path, undefined, "GET"),
    { shouldRetryOnError: false },
  );
}

export default function FreeListingAction() {
  const router = useRouter();
  const { userId, status, requestSubmission } = useSubmissionAccess();
  const [requestedBy, setRequestedBy] = useState<string | null>(null);
  const { data, mutate } = useListingAllowance(userId);
  const [dialogFor, setDialogFor] = useState<string | null>(null);
  const [failedFor, setFailedFor] = useState<string | null>(null);
  const requested = Boolean(userId && requestedBy === userId);

  useEffect(() => {
    if (!requested || !userId) return;
    let active = true;
    void mutate().then(result => {
      if (!active) return;
      if (result?.used === true) setDialogFor(userId);
      else if (result?.used === false) router.push(detailsPath);
      else setFailedFor(userId);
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

  return <>
    <button type="button" className="launch-card-choice" disabled={status === "checking" || requested} onClick={submit}>
      Submit for Free <span aria-hidden="true">→</span>
    </button>
    {userId && failedFor === userId && <p role="alert">Couldn’t check your free listing. Please try again.</p>}
    {userId && dialogFor === userId && data?.used && <ListingSlotDialog onClose={() => setDialogFor(null)} />}
  </>;
}
