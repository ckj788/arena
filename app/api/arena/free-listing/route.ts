import { authenticateRequest, jsonError } from "@/lib/server/auth";
import { listingRequiresPayment } from "@/lib/server/launchPayments";

export async function GET(request: Request) {
  try {
    const { user } = await authenticateRequest(request);
    return Response.json({ used: await listingRequiresPayment(user.id) }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) { return jsonError(error); }
}
