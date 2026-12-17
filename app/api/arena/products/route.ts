import { NextResponse } from "next/server";
import { createProductForUser } from "@/lib/server/arenaAdmin";
import { authenticateRequest, consumeUserRateLimit, jsonError, readJsonRequest } from "@/lib/server/auth";
import { invalidateProductCatalogue } from "@/lib/server/cache";
import { parseProductInput } from "@/lib/server/productInput";
import { badgeVerifiedAt } from "@/lib/server/badgeReceipt";

export const dynamic = "force-dynamic";
export const maxDuration = 45;

export async function POST(request: Request) {
  try {
    const { user, client } = await authenticateRequest(request);
    const body = await readJsonRequest(request);
    const badgeProof = (body as { badgeProof?: unknown } | null)?.badgeProof;
    if (badgeProof === undefined) await consumeUserRateLimit(client, "product_submit");
    const input = parseProductInput(body);
    const verifiedAt = badgeProof === undefined ? null : await badgeVerifiedAt(user.id, input.url, badgeProof);
    if (verifiedAt) await consumeUserRateLimit(client, "product_submit");
    const product = await createProductForUser(user, input, verifiedAt);
    invalidateProductCatalogue(product.id);
    return NextResponse.json({ product }, { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
