import { getCataloguePage } from "@/lib/server/cataloguePages";

export async function GET(request: Request) {
  const after = new URL(request.url).searchParams.get("after") ?? "";
  if (after.length > 200) return new Response(null, { status: 400 });
  try {
    const page = await getCataloguePage(after);
    const headers = { ETag: page.etag, "Cache-Control": "public, max-age=0, must-revalidate" };
    if (page.etag && request.headers.get("if-none-match") === page.etag) {
      // Each ETag covers both the cards and the next cursor. Only follow a
      // verified chain, and never take extra database cursors from the client.
      const following = request.headers.get("x-catalogue-following") ?? "";
      if (!following) return new Response(null, { status: 304, headers });
      let cursor = page.next;
      let checked = 1;
      for (const etag of following.split(",", 3)) {
        if (!cursor || cursor.length > 200 || request.signal.aborted || !etag) break;
        const next = await getCataloguePage(cursor);
        if (next.etag !== etag) break;
        checked++;
        cursor = next.next;
      }
      return new Response(null, { status: 304, headers: {
        ...headers, "Cache-Control": "no-store", "X-Catalogue-Checked": String(checked),
      } });
    }
    return Response.json(page, { headers });
  } catch {
    return new Response(null, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
