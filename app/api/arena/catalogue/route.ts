import { getCataloguePage } from "@/lib/server/cataloguePages";
import { getLivePreviews } from "@/lib/server/cataloguePreview";

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const after = params.get("after") ?? "";
  if (after.length > 200) return new Response(null, { status: 400 });
  try {
    const view = params.get("view");
    if (view === "discover" || view === "arena") {
      const preview = (await getLivePreviews())[view];
      const headers = { ETag: preview.etag, "Cache-Control": "public, max-age=0, must-revalidate" };
      if (request.headers.get("if-none-match") === preview.etag) return new Response(null, { status: 304, headers });
      return Response.json(preview, { headers });
    }
    // Proxies can strip custom headers from a 304. Use a separate, bounded
    // version check and reserve 204 for a fully verified chain of pages.
    const check = params.get("check") ?? "";
    if (/^[\w-]{43}(?:\.[\w-]{43}){1,3}$/.test(check)) {
      const headers = { "Cache-Control": "no-store" };
      let cursor = after;
      let checked = 0;
      const hashes = check.split(".");
      for (const hash of hashes) {
        const page = await getCataloguePage(cursor);
        if (page.etag !== `"${hash}"`) return Response.json({ checked, page }, { headers });
        checked++;
        if (!page.next) break;
        cursor = page.next;
      }
      if (checked === hashes.length) return new Response(null, { status: 204, headers });
      return new Response(null, { status: 400, headers });
    }

    const page = await getCataloguePage(after);
    const headers = { ETag: page.etag, "Cache-Control": "public, max-age=0, must-revalidate" };
    if (page.etag && request.headers.get("if-none-match") === page.etag) {
      return new Response(null, { status: 304, headers });
    }
    return Response.json(page, { headers });
  } catch {
    return new Response(null, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
