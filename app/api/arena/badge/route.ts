import { authenticateRequest, jsonError, readJsonRequest } from "@/lib/server/auth";
import { checkBadge } from "@/lib/server/badgeCheck";

export const maxDuration = 40;

export async function POST(request: Request) {
  try {
    const { user } = await authenticateRequest(request);
    const body = await readJsonRequest(request, 4096) as { url?: unknown } | null;
    const proof = await checkBadge(user.id, body?.url);
    return Response.json({ proof }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) { return jsonError(error); }
}
