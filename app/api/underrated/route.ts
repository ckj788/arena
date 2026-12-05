import { getUnderratedBatch } from "@/lib/server/underratedFeed";

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const seed = params.get("seed") ?? "";
  const after = params.get("after") ?? "";
  if (!/^[a-f0-9]{32}$/.test(seed) || !/^[a-f0-9]{64}$/.test(after)) {
    return Response.json({ error: "Invalid discovery cursor." }, { status: 400 });
  }
  return Response.json(await getUnderratedBatch(seed, after), { headers: { "Cache-Control": "private, no-store" } });
}
