import { directoryBatch, getDirectoryProducts } from "@/lib/server/productDirectory";

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const query = params.get("q") ?? "";
  const category = params.get("category") ?? "";
  const after = params.get("after") ?? "";
  if (query.length > 256 || category.length > 64 || (after && !/^-?\d{1,16}:.{1,256}$/.test(after))) {
    return Response.json({ error: "Invalid directory request." }, { status: 400 });
  }
  try {
    return Response.json(directoryBatch(await getDirectoryProducts(), query, category, after), {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch {
    return Response.json({ error: "Directory temporarily unavailable." }, { status: 503 });
  }
}
