"use client";

import { type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useSubmissionAccess } from "@/app/components/SubmissionAccess";
import { ListingSlotDialog, useListingAllowance } from "../FreeListingAction";
import SubmissionPlansScreen from "../SubmissionPlansScreen";
import SubmissionLoading from "../SubmissionLoading";

export default function FreeListingGate({ children }: { children: ReactNode }) {
  const { userId } = useSubmissionAccess();
  const { data, error, mutate, isValidating } = useListingAllowance(userId);
  const router = useRouter();

  if (error) return <main className="payment-result"><p role="alert">We couldn’t check your free listing.</p>
    <button className="exhibition-button" onClick={() => void mutate().catch(() => {})}>Retry</button></main>;
  if (!data || (data.used && isValidating)) return <SubmissionLoading />;
  if (!data.used) return children;
  return <>
    <div inert aria-hidden="true"><SubmissionPlansScreen /></div>
    <ListingSlotDialog onClose={() => router.replace("/submit")} />
  </>;
}
