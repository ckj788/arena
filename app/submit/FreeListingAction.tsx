"use client";

import { useSubmissionAccess } from "@/app/components/SubmissionAccess";

export default function FreeListingAction() {
  const { requestSubmission } = useSubmissionAccess();
  return <>
    <div className="launch-free-copy">
      <h2 id="free-listing-title">Free Product Listing</h2>
      <p>Get your product on IndieClash, join the Arena, and get community feedback.</p>
    </div>
    <div className="launch-free-action">
      <button type="button" className="launch-card-choice" onClick={() => void requestSubmission("/submit/details?plan=free")}>
        Submit for Free <span aria-hidden="true">→</span>
      </button>
    </div>
  </>;
}
