import type { Product } from "@/lib/mockData";

const label = "This website displayed the Indie Clash badge when verified.";

type Verification = Pick<Product, "verifiedBadge" | "websiteDofollow" | "moderationStatus">;

export default function ProfileVerification({ product, compact = false }: { product: Verification; compact?: boolean }) {
  // A paid link alone is not proof. Hide the seal after a manual nofollow review.
  if (!product.verifiedBadge || product.websiteDofollow === false || product.moderationStatus === "restricted") return null;

  return (
    <span className={compact ? "profile-verified profile-verified--compact" : "profile-verified"} role="img" aria-label={label} title={label}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path fill="currentColor" d="M12 1q2 0 3.5 2.1Q21 2.8 21 8.5 25 12 21 15.5 21 21.2 15.5 21 12 25 8.5 21 3 21.2 3 15.5 -1 12 3 8.5 3 2.8 8.5 3.1 10 1 12 1Z" />
        <path d="m7.5 12.2 3 3 6-6.4" fill="none" stroke="white" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  );
}
