import { authenticateRequest, jsonError, readJsonRequest } from "@/lib/server/auth";
import { checkBadge } from "@/lib/server/badgeCheck";

export const maxDuration = 40;

export async function POST(request: Request) {
  const started = performance.now();
  const timings: Record<string, number> = {};
  try {
    const { user } = await authenticateRequest(request);
    timings.auth = performance.now() - started;
    const body = await readJsonRequest(request, 4096) as { url?: unknown } | null;
    const proof = await checkBadge(user.id, body?.url, timings);
    timings.total = performance.now() - started;
    const timing = Object.entries(timings).map(([name, ms]) => name + ";dur=" + Math.round(ms)).join(", ");
    return Response.json({ proof }, { headers: { "Cache-Control": "private, no-store", "Server-Timing": timing } });
  } catch (error) { return jsonError(error); }
  finally {
    const total = performance.now() - started;
    // Keep slow attempts diagnosable without logging websites, users or proofs.
    if (total >= 4000) console.info("[badge] slow verification (ms)", { ...timings, total });
  }
}
