"use client";

import ArenaClient from "@/app/ArenaClient";
import { useSubmissionAccess } from "@/app/components/SubmissionAccess";
import { useEffect, useState } from "react";
import { authenticatedJson } from "@/lib/arenaApi";

type ListingStatus = { userId: string; used: boolean | null };

export default function FreeListingGate() {
  const { userId } = useSubmissionAccess();
  const [status, setStatus] = useState<ListingStatus | null>(null);
  const [attempt, setAttempt] = useState(0);
  if (status && status.userId !== userId) setStatus(null);

  // Only this form visit owns the result. A prior visit may have used the
  // first listing or purchased Promote, so never paint cached actions.
  useEffect(() => {
    if (!userId) return;
    let active = true;
    queueMicrotask(async () => {
      if (!active) return;
      try {
        const { used } = await authenticatedJson<{ used: boolean }>("/api/arena/free-listing", undefined, "GET");
        if (active) setStatus({ userId, used: typeof used === "boolean" ? used : null });
      } catch {
        if (active) setStatus({ userId, used: null });
      }
    });
    return () => { active = false; };
  }, [userId, attempt]);

  return <ArenaClient key={userId} submissionPlan="free" badgeRequired={status?.used ?? null}
    listingError={status?.used === null ? <div role="alert" className="text-sm text-red-700">
      We couldn’t check your listing options.{" "}
      <button type="button" className="cursor-pointer underline underline-offset-4" onClick={() => {
        setStatus(null);
        setAttempt(n => n + 1);
      }}>Retry</button>
    </div> : null}
    initialProducts={[]} initialPastChampions={[]} initialBracket={null} />;
}
