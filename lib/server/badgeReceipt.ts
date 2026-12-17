import "server-only";
import { createHash } from "node:crypto";
import { badgeIssues, isHostedBadgeUrl } from "@/lib/featuredBadge";
import { DB_PREFIX } from "@/lib/supabaseClient";
import { HttpError, getAdminClient } from "./auth";

// Earlier checks on arbitrary paths must not qualify under the homepage policy.
export const badgeUrlHash = (url: string) => createHash("sha256").update("homepage-v1\n" + url).digest("hex");

// Publishing only reads the successful Verify record. No remote page fetch.
export async function badgeVerifiedAt(userId: string, url: string, proof: unknown): Promise<string> {
  if (isHostedBadgeUrl(url)) throw new HttpError(409, badgeIssues.BADGE_DOMAIN, "BADGE_RECHECK");
  const expired = "Badge verification has expired or changed. Verify your badge again.";
  if (typeof proof !== "string" || !/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(proof)) {
    throw new HttpError(400, expired, "BADGE_RECHECK");
  }
  const { data, error } = await getAdminClient().from(DB_PREFIX + "badge_checks")
    .select("verified_at")
    .eq("user_id", userId).eq("url_hash", badgeUrlHash(url)).eq("proof", proof)
    .gte("verified_at", new Date(Date.now() - 3600_000).toISOString()).maybeSingle();
  if (error) throw new HttpError(503, "Couldn’t load your badge verification. Please retry publishing.");
  if (!data?.verified_at) throw new HttpError(409, expired, "BADGE_RECHECK");
  return data.verified_at;
}
