import assert from "node:assert/strict";
import * as crypto from "node:crypto";
import fs from "node:fs";
import vm from "node:vm";
import ts from "typescript";

function load(file, imports = {}) {
  const mod = { exports: {} };
  const source = ts.transpileModule(fs.readFileSync(file, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  vm.runInNewContext(source, { module: mod, exports: mod.exports, require: key => imports[key], URL, Response });
  return mod.exports;
}

const product = (id, title, data = {}) => ({
  id, title, tagline: "", makerName: "Sam", category: "ai-tools",
  submittedAt: "2026-10-10T00:00:00Z", ...data,
});
const products = [
  product("map", "TapMap", { tagline: "Save favourites", category: "productivity" }),
  product("gpu", "FastGPU"),
  product("video", "MakeFacelessVideo"),
  product("notes", "Whisper Notes", { makerName: "Ke Fang" }),
  product("exact", "Fa"),
  product("maber", "FATE", { submittedAt: "2025-01-01T00:00:00Z" }),
];
const directory = load("lib/server/productDirectory.ts", {
  "node:crypto": crypto,
  "@/lib/productTaxonomy": load("lib/productTaxonomy.ts"),
  "@/lib/directoryPages": load("lib/directoryPages.ts"),
  "@/lib/productSafety": { productLinkRel: () => "noopener" },
  "@/lib/site": load("lib/site.ts"),
  "./cataloguePages": { getPublicProducts: async () => products.slice() },
});
const { GET } = load("app/api/products/route.ts", { "@/lib/server/productDirectory": directory, "@/lib/server/cachePolicy": { catalogueRevision: 0 } });
async function search(q, category = "", after = "") {
  const params = new URLSearchParams({ q, category, after });
  const response = await GET({ url: "http://localhost/api/products?" + params });
  assert.equal(response.status, 200);
  return response.json();
}
const ids = batch => batch.cards.map(item => item.id);
assert.deepEqual(ids(await search(" Fa ")), ["exact", "maber", "gpu", "video"]);
assert.deepEqual(ids(await search("fAtE")), ["maber"]);
assert.deepEqual(ids(await search("fa", "PRODUCTIVITY")), []);
assert.deepEqual(ids(await search("map", "PRODUCTIVITY")), ["map"]);
assert.deepEqual(ids(await search("", "PRODUCTIVITY")), ["map"]);
assert.deepEqual(ids(await search("notes   whisper")), ["notes"]);
for (const query of ["fa notes", "Ke Fang", "favourites", "productivity", "AI Tools"]) {
  assert.deepEqual(ids(await search(query)), [], query);
}
assert.deepEqual(ids(await search("no-such-item")), []);
assert.deepEqual(ids(await search("")), ["exact", "gpu", "map", "notes", "video", "maber"]);

// A newer substring match must still be returned after an older
// prefix match. Removing the cursor product must not shift the next page.
for (let i = 0; i < 21; i++) products.push(product("prefix-" + i, "Favorite " + i));
const first = await search("fa");
assert.equal(first.total, 25);
assert.equal(first.cards.length, 24);
const second = await search("fa", "", first.next);
assert.deepEqual(ids(second), ["video"]);
assert.equal(second.next, null);
assert.equal(new Set([...ids(first), ...ids(second)]).size, first.total);
products.splice(products.findIndex(item => item.id === first.cards.at(-1).id), 1);
assert.deepEqual(ids(await search("fa", "", first.next)), ids(second));
console.log("PASS: title-only search, independent category filters, multi-word search, stable pagination and default order.");

const snapshot = await directory.getDirectoryProducts();
const visit = directory.randomDirectoryBatch(snapshot);
assert.equal(visit.cards.length, 24);
assert.notDeepEqual(ids(visit), ids(directory.randomDirectoryBatch(snapshot)));
const more = await search("", "", visit.next);
assert.deepEqual(more, await search("", "", visit.next));
assert.equal(more.next, null);
assert.deepEqual(new Set([...ids(visit), ...ids(more)]), new Set(products.map(p => p.id)));
products.splice(products.findIndex(p => p.id === visit.cards.at(-1).id), 1);
assert.deepEqual(ids(await search("", "", visit.next)), ids(more));
for (const params of [{ after:"r:bad" }, { after:visit.next, q:"fa" }, { after:visit.next, category:"AI" }]) {
  assert.equal((await GET({ url:"http://localhost/api/products?" + new URLSearchParams(params) })).status, 400);
}
console.log("PASS: per-visit random order, stable cursor, no repeats and separate filter cursors.");
