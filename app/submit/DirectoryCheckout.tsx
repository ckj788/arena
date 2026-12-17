"use client";

import { useEffect, useState } from "react";
import { rememberCheckout } from "@/lib/pendingCheckout";
import type { SubmissionPlanId } from "@/lib/submissionPlans";
import { consumePreparedCheckout, prepareCheckout } from "@/lib/preparedCheckout";
import { useSubmissionAccess } from "@/app/components/SubmissionAccess";

type BeforeRedirect = (userId: string, orderId: string) => void;
type Selection = { userId: string; plan: SubmissionPlanId; beforeRedirect?: BeforeRedirect; product?: object };

export function useDirectoryCheckout() {
  const { status, userId, requestSubmission } = useSubmissionAccess();
  const [selection, setSelection] = useState<Selection | null>(null);
  const [failure, setFailure] = useState<(Selection & { message: string }) | null>(null);

  if (selection && (status !== "signed-in" || selection.userId !== userId)) setSelection(null);

  useEffect(() => {
    if (!selection || status !== "signed-in" || selection.userId !== userId) return;
    let active = true;
    const { plan } = selection;
    prepareCheckout(userId, plan, selection.product).then(result => {
      if (!active) return;
      selection.beforeRedirect?.(userId, result.orderId);
      setSelection(null);
      if (result.sessionId) rememberCheckout(userId, result.orderId, result.sessionId);
      window.location.assign(result.url);
      consumePreparedCheckout(userId, plan);
    }).catch(error => {
      if (!active) return;
      setFailure({ userId, plan, message: error instanceof Error ? error.message : "Could not open checkout. Please try again." });
      setSelection(null);
    });
    return () => { active = false; };
  }, [selection, status, userId]);

  function forPlan(plan: SubmissionPlanId, beforeRedirect?: BeforeRedirect, product?: object) {
    return {
      busy: selection?.plan === plan,
      disabled: status === "checking" || selection !== null,
      error: status === "signed-in" && failure?.userId === userId && failure?.plan === plan ? failure.message : "",
      start: () => {
        if (selection || status === "checking") return;
        if (status !== "signed-in" || !userId) return requestSubmission(`/submit?plan=${plan}`);
        setFailure(null);
        setSelection({ userId, plan, beforeRedirect, product });
      },
    };
  }
  return { forPlan };
}
