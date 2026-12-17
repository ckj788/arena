import "server-only";
import { badgeUrlHash } from "./badgeReceipt";
import { publicHttpUrl } from "@/lib/site";
import { badgeHomepage, badgeIssues, isHostedBadgeUrl } from "@/lib/featuredBadge";
import { DB_PREFIX } from "@/lib/supabaseClient";
import { HttpError, getAdminClient } from "./auth";

async function inspect(homepage: string, timings: Record<string, number>) {
  try {
    const start = performance.now();
    const { verifyVisibleBadge } = await import("./badgeRenderer");
    timings.module = performance.now() - start;
    return await verifyVisibleBadge(homepage, timings);
  } catch {
    throw new HttpError(503, "We couldn’t check your site. Check that the URL and its styles load publicly, then try again.");
  }
}

export async function checkBadge(userId: string, value: unknown, timings: Record<string, number> = {}) {
  const url = typeof value === "string" && value.length <= 500 ? publicHttpUrl(value) : undefined;
  if (isHostedBadgeUrl(url)) throw new HttpError(422, badgeIssues.BADGE_DOMAIN, "BADGE_DOMAIN");
  const homepage = badgeHomepage(url);
  if (!url || !homepage) {
    throw new HttpError(400, "Enter a public HTTPS product URL with no custom port.");
  }
  const admin = getAdminClient();
  const hash = badgeUrlHash(url);
  const begin = performance.now();
  const { data: proof, error } = await admin.rpc(DB_PREFIX + "begin_badge_check", {
    p_user_id: userId, p_url_hash: hash,
  });
  timings.begin = performance.now() - begin;
  if (error) throw new HttpError(503, "Badge verification is temporarily unavailable. Please try again later.");
  if (!proof) throw new HttpError(429, "Please wait 15 seconds before verifying again.");
  const issue = await inspect(homepage, timings);
  if (issue) throw new HttpError(issue === "BADGE_UNREACHABLE" || issue === "BADGE_ASSET" ? 503 : 422, badgeIssues[issue], issue);
  // A newer attempt may have replaced this one while Chromium was running.
  const save = performance.now();
  const saved = await admin.from(DB_PREFIX + "badge_checks")
    .update({ verified_at: new Date().toISOString() })
    .eq("user_id", userId).eq("url_hash", hash).eq("proof", proof).select("proof").maybeSingle();
  timings.save = performance.now() - save;
  if (saved.error) throw new HttpError(503, "Couldn’t save your verification. Please try again.");
  if (!saved.data) throw new HttpError(409, "A newer verification replaced this one. Please try again.");
  return proof as string;
}
