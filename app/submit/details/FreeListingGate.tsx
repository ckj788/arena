"use client";

import { type ReactNode } from "react";
import { useSubmissionAccess } from "@/app/components/SubmissionAccess";
import { useListingAllowance } from "../FreeListingAction";
import SubmissionPlansScreen from "../SubmissionPlansScreen";
import SubmissionLoading from "../SubmissionLoading";

export default function FreeListingGate({ children }: { children: ReactNode }) {
  const { userId } = useSubmissionAccess();
  const { data, error, mutate } = useListingAllowance(userId);

  if (error) return <main className="payment-result"><p role="alert">We couldn’t check your free listing.</p>
    <button className="exhibition-button" onClick={() => void mutate().catch(() => {})}>Retry</button></main>;
  if (!data) return <SubmissionLoading />;
  if (!data.used) return children;
  return <SubmissionPlansScreen />;
}
