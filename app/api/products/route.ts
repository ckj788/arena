import { directoryBatch, getDirectoryProducts } from "@/lib/server/productDirectory";
import { catalogueRevision } from "@/lib/server/cachePolicy";

// Coalesce the public snapshot only, never the query, response or user state.
// Keep this outside page rendering so each ISR route still records its own tags.
let flight: { revision: number; result: ReturnType<typeof getDirectoryProducts> } | undefined;
function directorySnapshot() {
  if (flight && flight.revision === catalogueRevision) return flight.result;
  const result = getDirectoryProducts().finally(() => {
    if (flight?.result === result) flight = undefined;
  });
  flight = { revision: catalogueRevision, result };
  return result;
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const query = params.get("q") ?? "";
  const category = params.get("category") ?? "";
  const after = params.get("after") ?? "";
  const cursorPattern = query.trim() ? /^-?\d{1,16}:[0-3]:\d{1,6}:[^:\r\n]{1,256}$/ : /^-?\d{1,16}:.{1,256}$/;
  if (query.length > 256 || category.length > 64 || (after && !cursorPattern.test(after))) {
    return Response.json({ error: "Invalid directory request." }, { status: 400 });
  }
  try {
    return Response.json(directoryBatch(await directorySnapshot(), query, category, after), {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch {
    return Response.json({ error: "Directory temporarily unavailable." }, { status: 503 });
  }
}
