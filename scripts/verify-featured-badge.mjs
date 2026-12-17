// No external requests. Real Chromium paints fixture HTML at the desktop viewport.
import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";
import { PGlite } from "@electric-sql/pglite";

const require = createRequire(import.meta.url);
function load(file, mocks = {}, fetchImpl = globalThis.fetch, runtime = process) {
  const mod = { exports: {} };
  const { outputText } = ts.transpileModule(fs.readFileSync(file, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true, jsx: ts.JsxEmit.ReactJSX },
  });
  new Function("exports","module","require","fetch","process",outputText)(mod.exports,mod,
    name => name === "server-only" ? {} : mocks[name] ?? require(name), fetchImpl, runtime);
  return mod.exports;
}
const site = load("lib/site.ts");
const badge = load("lib/featuredBadge.ts", { "./site": site });
let imageStatus = 200, imageType = "image/svg+xml", imageRequests = 0;
const network = load("lib/server/badgeFetch.ts", { "@/lib/site": site, "@/lib/featuredBadge": badge }, async (src, options) => {
  imageRequests++;
  const asset = badge.BADGES.find(item => item.url === src);
  assert.ok(asset);
  assert.equal(options.redirect,"error");
  return new Response(imageStatus === 200 ? fs.readFileSync("public" + asset.path) : "Not found",
    {status:imageStatus,headers:{"Content-Type":imageType}});
});
const userId = "00000000-0000-4000-8000-000000000001";
const root = "https://example.com/";
const url = root + "pricing?from=launch#home";
assert.equal(badge.badgeHomepage(url),root);
const [black,white] = badge.BADGES.map(b=>badge.badgeHtml(b));
assert.doesNotMatch(black + white, /data-indie-clash|YOUR_SITE_CODE/);
assert(!black.includes(userId));
for (const ip of ["10.0.0.1","127.0.0.1","169.254.169.254","192.168.0.1","100.64.0.5","0.0.0.0","::1"]) assert(!network.publicBadgeAddress(ip));
for (const url of ["https://127.0.0.1","https://example.com:3000","http://example.com","https://example.local","https://user@example.com"]) assert.throws(() => network.badgeTarget(url));
let html, css, redirect, fetchCount = 0;
const pages = [];
const scripts = new Map();
const scriptRequests = [];
const rendererMocks = {
  "@/lib/site":site, "@/lib/featuredBadge":badge,
  "./badgeFetch": { ...network, async fetchBadgeAsset(url, kind) {
    fetchCount++;
    if (kind === "script") {
      scriptRequests.push(url.href);
      return { type:"application/javascript", body:Buffer.from(scripts.get(url.pathname)) };
    }
    const style = kind === "stylesheet";
    if (kind === "document") {
      pages.push(url.href);
      if (html === undefined) throw new Error("Homepage offline");
      if (redirect && url.href === root) return { location:redirect, body:Buffer.alloc(0) };
    }
    return { type:style?"text/css":"text/html", body:Buffer.from(style?css:html) };
  } },
};
const renderer = load("lib/server/badgeRenderer.ts", rendererMocks);
const cases = [
  ["visible in footer","",black,null],
  ["legacy account code","",white.replace("<a ", '<a data-indie-clash="0123456789abcdef0123456789abcdef" '),null],
  ["missing link","",black.match(/<img[^>]*>/)[0],"BADGE_LINK"],
  ["unofficial image","",black.replace("featured-on-indie-clash.svg","other.svg"),"BADGE_CODE"],
  ["white on dark","body{background:#181818}",white,null],
  ["white hidden on mobile","@media(max-width:600px){img{opacity:0}}",white,null],
  ["white covered","footer{position:relative}footer:after{content:'';position:absolute;inset:0;background:white;pointer-events:none}",white],
  ["missing","","","BADGE_CODE"],
  ["wrong link","",black.replace('href="https://www.indieclash.com/','href="https://example.com/'),"BADGE_LINK"],
  ["transparent parent","footer{opacity:0.01}"],
  ["hidden","img{display:none}"],
  ["mobile hidden","@media(max-width:600px){a{visibility:hidden}}",black,null],
  ["desktop hidden","@media(min-width:800px){a{visibility:hidden}}",black,"BADGE_DESKTOP"],
  ["offscreen","img{position:absolute;left:-1000px}"],
  ["clipped","footer{width:1px;height:1px;overflow:hidden}"],
  ["too small","img{width:20px;height:5px}"],
  ["covered","footer{position:relative}footer:after{content:'';position:absolute;inset:0;background:white;pointer-events:none}"],
];
assert.equal(await renderer.verifyVisibleBadge(url),"BADGE_UNREACHABLE");
css = "";
for (const markup of [black,white]) {
  html = "<footer>" + markup + "</footer>";
  imageStatus = 404;
  assert.equal(await renderer.verifyVisibleBadge(url),"BADGE_ASSET");
  imageStatus = 200;
  imageType = "text/html";
  assert.equal(await renderer.verifyVisibleBadge(url),"BADGE_ASSET");
  imageType = "image/svg+xml";
  const before = imageRequests;
  assert.equal(await renderer.verifyVisibleBadge(url),null);
  assert.equal(imageRequests-before,1,"Download only the embedded badge");
}
html = `<meta http-equiv="Content-Security-Policy" content="img-src 'self'"><footer>${black}</footer>`;
assert.equal(await renderer.verifyVisibleBadge(url),"BADGE_IMAGE");
console.log("PASS missing or non-image responses cannot verify, CSP distinguished, both colors recover");
const header = '<header style="position:fixed;inset:0 0 auto;height:60px;z-index:100;background:black"></header>';
const content = '<main style="height:1800px"></main>';
html = '<body style="margin:0">' + black + header + content;
assert.equal(await renderer.verifyVisibleBadge(url),"BADGE_DESKTOP");
html = '<body style="margin:0;background:black">' + header + content + '<footer>' + black + '</footer>';
assert.equal(await renderer.verifyVisibleBadge(url),null);
console.log("PASS fixed 60px navigation covers top badge but leaves footer visible on desktop");
scripts.set("/app.js", 'import("./home.js")');
const shell = '<div id="root"></div><script type="module" src="/app.js"></script>';
html = shell + '<footer>' + black + '</footer>';
const staticTimings = {};
assert.equal(await renderer.verifyVisibleBadge(url, staticTimings), null);
assert.ok("static" in staticTimings && !("dynamic" in staticTimings));
assert.deepEqual(scriptRequests, [], "Static badge needs no scripts");
for (const [label, markup, expected] of [
  ["lazy footer", black, null],
  ["white footer", white, null],
  ["animated footer", '<style>@keyframes reveal{from{opacity:0;filter:blur(6px)}to{opacity:1;filter:blur(0px)}} footer{animation:reveal .5s both}</style>'+black, null],
  ["covered on mobile", '<style>body{margin:0}@media(max-width:600px){button{position:fixed;bottom:0;left:0;right:0;height:22px}}</style>'+black+'<button>Action</button>', null],
  ["mobile hidden does not block desktop", '<style>@media(max-width:600px){img{display:none}}</style>'+black, null],
  ["wrong link", black.replace(site.SITE_URL,"https://example.com"), "BADGE_LINK"],
  ["covered", '<div style="position:fixed;inset:0;background:white;z-index:99"></div>'+black, "BADGE_DESKTOP"],
]) {
  scriptRequests.length = 0;
  html = shell + '<script src="https://third.example.org/tracking.js"></script>';
  scripts.set("/home.js", 'setTimeout(() => document.getElementById("root").innerHTML = ' + JSON.stringify(content+"<footer>"+markup+"</footer>") + ', 100)');
  const timings = {};
  assert.equal(await renderer.verifyVisibleBadge(url, timings), expected, label);
  assert.ok("dynamic" in timings && !("static" in timings), "Empty app shells need only one render");
  assert.deepEqual(scriptRequests, [root+"app.js",root+"home.js"]);
  console.log("PASS rendered homepage",label);
}
html = shell + '<img src="/unrelated.png" alt="">';
scripts.set("/home.js", 'document.getElementById("root").innerHTML = ' + JSON.stringify(black));
const mixedTimings = {};
pages.length = 0;
assert.equal(await renderer.verifyVisibleBadge(url, mixedTimings), null);
assert.ok("static" in mixedTimings && "dynamic" in mixedTimings);
assert.deepEqual(pages, [root], "The dynamic fallback reuses the homepage from this attempt");
console.log("PASS static, client-only and mixed homepage render paths");
// Run the serverless cleanup path against a real local render, but simulate a
// slow shutdown. Never send a signal to a real process in this test.
{
  const puppeteer = require("puppeteer-core").default;
  let cleanup, closed, forced = false;
  const slowRenderer = load("lib/server/badgeRenderer.ts", {
    ...rendererMocks,
    "next/server": { after(task) { cleanup = task; } },
    "@sparticuz/chromium": { args: [], executablePath: async () => "fixture" },
    "puppeteer-core": { async launch(options) {
      const browser = await puppeteer.launch({ ...options, executablePath: process.env.UI_BROWSER_PATH ||
        (process.platform === "win32" ? "C:/Program Files/Google/Chrome/Application/chrome.exe" :
          process.platform === "darwin" ? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" : "/usr/bin/chromium") });
      return {
        pages: () => browser.pages(), newPage: () => browser.newPage(),
        process: () => ({ exitCode:null, signalCode:null, kill() { forced = true; closed(); } }),
        async close() {
          const blocked = new Promise(resolve => { closed = resolve; });
          await browser.close();
          await blocked;
        },
      };
    } },
  }, globalThis.fetch, { env:{ ...process.env, VERCEL:"1" }, platform:"linux", cwd:process.cwd });
  html = "<footer>" + black + "</footer>";
  const timings = {};
  assert.equal(await slowRenderer.verifyVisibleBadge(url, timings), null);
  assert.ok(cleanup && !forced, "Verification must not wait for a stuck shutdown");
  assert.ok("setup" in timings && "capture" in timings && "visibility" in timings);
  await cleanup;
  assert.ok(forced, "Hung serverless browser cleanup is bounded");
  console.log("PASS verification returns before slow browser cleanup");
}
for (const [label, rules, markup=black, expected="BADGE_DESKTOP"] of cases) {
  css = rules;
  html = '<!doctype html><link rel="stylesheet" href="/base.css"><div style="height:1800px"></div><footer>'+markup+'</footer>';
  pages.length = 0;
  const before = fetchCount;
  const result = await renderer.verifyVisibleBadge(url);
  assert.deepEqual(pages,[root]);
  assert.equal(fetchCount-before,2,label+": fetch fresh HTML and CSS once per attempt");
  assert.equal(result,expected,label);
  console.log("PASS",label);
}

css = "";
html = "<footer>" + black + "</footer>";
for (const [destination,valid] of [["https://www.example.com/zh-Hant-TW/",true],["/en/",true],["/about",false],["/?page=links",false],["https://another.example.com/",false]]) {
  redirect = destination;
  pages.length = 0;
  const result = await renderer.verifyVisibleBadge(url);
  assert.equal(result,valid ? null : "BADGE_HOMEPAGE",destination);
  assert.deepEqual(pages,valid ? [root,new URL(destination,root).href] : [root]);
  console.log("PASS homepage redirect",destination);
}
redirect = undefined;
const hosted = "https://sample-product.vercel.app/";
pages.length = 0;
for (const target of [hosted, "https://www.PREVIEW.VERCEL.APP/pricing", "https://a.vercel.app./",
  "https://foo.netlify.app", "https://preview.site.pages.dev", "https://a.github.io/project",
  "https://demo.trycloudflare.com/", "https://random.ngrok-free.app/"]) {
  assert.equal(badge.isHostedBadgeUrl(target),true,target);
  assert.equal(await renderer.verifyVisibleBadge(target),"BADGE_DOMAIN");
}
assert.deepEqual(pages,[]);
for (const target of [root, "https://notvercel.app", "https://vercel.app.example.org", "https://my.example.org/?url=x.vercel.app"]) {
  assert.equal(badge.isHostedBadgeUrl(target),false,target);
}
console.log("PASS hosted domains rejected before fetch, custom domains unaffected");
html = '<!doctype html><link rel="stylesheet" href="/base.css"><footer>'+black+'</footer>';
const db = new PGlite();
try {
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
    CREATE SCHEMA auth; CREATE TABLE auth.users(id uuid PRIMARY KEY);
    INSERT INTO auth.users VALUES ('00000000-0000-4000-8000-000000000001');
    CREATE TABLE shipandbattle_products(shipandbattle_id text primary key,shipandbattle_url text);
    INSERT INTO shipandbattle_products VALUES ('old','https://example.com');
    CREATE VIEW shipandbattle_public_products AS SELECT *, false AS shipandbattle_paid_website_link FROM shipandbattle_products;
    GRANT SELECT ON shipandbattle_public_products TO anon, service_role;
    GRANT SELECT,INSERT,UPDATE ON shipandbattle_products TO service_role;`);
  const sql = fs.readFileSync("lib/migrations/20261214_verified_badges.sql","utf8");
  await db.exec(sql);
  await db.exec(sql);
  const review = fs.readFileSync("lib/migrations/20261215_badge_review.sql","utf8");
  await db.exec(review);
  await db.exec(review);
  await db.exec("GRANT SELECT,UPDATE ON shipandbattle_products TO authenticated; SET ROLE authenticated");
  await assert.rejects(db.exec("UPDATE shipandbattle_products SET shipandbattle_link_mode='dofollow'"),{code:"42501"});
  await db.exec("RESET ROLE");
  await db.exec("SET ROLE service_role");
  const begin = () => db.query("select shipandbattle_begin_badge_check('00000000-0000-4000-8000-000000000001','test') as proof");
  assert((await begin()).rows[0].proof);
  assert.equal((await begin()).rows[0].proof,null);
  await db.exec("INSERT INTO shipandbattle_products VALUES ('new','https://sample.com',true)");
  await db.exec("SET ROLE anon");
  const read = () => db.query("SELECT * FROM shipandbattle_public_products ORDER BY shipandbattle_id");
  assert.deepEqual((await read()).rows.map(p=>[p.shipandbattle_verified_badge,p.shipandbattle_paid_website_link]),[[true,false],[false,false]]);
  const store = load("lib/arenaStore.ts", {
    "./mockData": {}, "./productTaxonomy": { isProductCategory: () => false },
    "./supabaseClient": { DB_PREFIX: "shipandbattle_" }, "./timeHelpers": {}, "./discoveryRanking": {},
  });
  const seal = load("app/components/ProfileVerification.tsx").default;
  const renderSeal = (product, compact = false) => renderToStaticMarkup(createElement(seal, { product, compact }));
  const [verified, legacy] = (await read()).rows.map(store.fromDbProduct);
  assert.match(renderSeal(verified), /role="img".+Indie Clash badge/);
  assert.match(renderSeal(verified, true), /profile-verified--compact/);
  assert.equal(renderSeal({ ...verified, websiteDofollow: false }, true), "");
  assert.equal(renderSeal({ ...legacy, websiteDofollow: true }, true), "");
  assert.equal(renderSeal(legacy), "");
  assert.equal(renderSeal({ ...legacy, websiteDofollow: true }), "");
  assert.equal(renderSeal({ ...legacy, paidWebsiteLink: true, websiteDofollow: true }), "");
  assert.equal(renderSeal({ ...verified, moderationStatus: "restricted" }), "");
  await db.exec("RESET ROLE; UPDATE shipandbattle_products SET shipandbattle_link_mode='nofollow' WHERE shipandbattle_id='new'");
  assert.equal(renderSeal(store.fromDbProduct((await read()).rows[0])), "");
  await db.exec("UPDATE shipandbattle_products SET shipandbattle_link_mode='auto' WHERE shipandbattle_id='new'; SET ROLE anon");
  assert.match(renderSeal(store.fromDbProduct((await read()).rows[0])), /profile-verified/);
  console.log("PASS profile seal from public view, legacy, paid, restricted, manual nofollow and auto restoration");
  await assert.rejects(db.query("SELECT * FROM shipandbattle_badge_checks"));
  await db.exec("SET ROLE service_role; UPDATE shipandbattle_products SET shipandbattle_url='https://changed.com' WHERE shipandbattle_id='new'");
  assert.equal((await read()).rows[0].shipandbattle_verified_badge,false);
  await db.exec("UPDATE shipandbattle_badge_checks SET started_at=now()-interval '2 minutes'");
  const admin = {
    async rpc(name, params) {
      assert.equal(name,"shipandbattle_begin_badge_check");
      const result = await db.query("select shipandbattle_begin_badge_check($1,$2) as proof",[params.p_user_id,params.p_url_hash]);
      return {data:result.rows[0].proof};
    },
    from(name) {
      assert.equal(name,"shipandbattle_badge_checks");
      const args = {};
      return {
        update(body) { args.updated=body.verified_at; return this; },
        select() { return this; },
        eq(k,v) { args[k]=v; return this; }, lt(k,v) { args[k]=v; return this; }, gte(k,v) { args[k]=v; return this; },
        async maybeSingle() {
          const result = args.updated
            ? await db.query(`UPDATE shipandbattle_badge_checks SET verified_at=$1
              WHERE user_id=$2 AND url_hash=$3 AND proof=$4 RETURNING proof`,
              [args.updated,args.user_id,args.url_hash,args.proof])
            : await db.query(`SELECT verified_at FROM shipandbattle_badge_checks
              WHERE user_id=$1 AND url_hash=$2 AND proof=$3 AND verified_at >= $4`,
              [args.user_id,args.url_hash,args.proof,args.verified_at]);
          return {data:result.rows[0]};
        },
      };
    },
  };
  class HttpError extends Error { constructor(status,message,code){super(message);this.status=status;this.code=code;} }
  const auth={HttpError,getAdminClient:()=>admin,authenticateRequest:async()=>({user:{id:userId}}),
    consumeUserRateLimit:async()=>{attempts++;},readJsonRequest:async body=>body,jsonError:e=>e};
  const receipt=load("lib/server/badgeReceipt.ts",{"@/lib/featuredBadge":badge,"@/lib/supabaseClient":{DB_PREFIX:"shipandbattle_"},"./auth":auth});
  const checks=load("lib/server/badgeCheck.ts",{"@/lib/featuredBadge":badge,"./badgeReceipt":receipt,"@/lib/site":site,"@/lib/supabaseClient":{DB_PREFIX:"shipandbattle_"},"./auth":auth,"./badgeRenderer":renderer});
  let attempts=0;
  const inserts=[];
  const route=load("app/api/arena/products/route.ts",{
    "next/server":{NextResponse:Response},"@/lib/server/badgeReceipt":receipt,"@/lib/server/auth":auth,
    "@/lib/server/arenaAdmin":{createProductForUser:async(_,input,verified)=>{inserts.push(verified);return {id:"fixture",url:input.url};}},
    "@/lib/server/cache":{invalidateProductCatalogue(){}}, "@/lib/server/productInput":{parseProductInput:body=>({url:body.url})},
  });
  const verify=load("app/api/arena/badge/route.ts",{
    "@/lib/server/badgeCheck":checks,"@/lib/server/auth":auth,
  });
  const blocked = await verify.POST({url:hosted});
  assert.equal(blocked.status,422);
  assert.equal(blocked.code,"BADGE_DOMAIN");
  const oldProof = "00000000-0000-4000-8000-000000000123";
  await assert.rejects(receipt.badgeVerifiedAt(userId,hosted,oldProof),{code:"BADGE_RECHECK",message:badge.badgeIssues.BADGE_DOMAIN});
  assert.deepEqual(pages,[]);
  imageStatus = 404;
  const unavailable = await verify.POST({url});
  assert.equal(unavailable.status,503);
  assert.equal(unavailable.code,"BADGE_ASSET");
  assert.equal((await db.query("SELECT verified_at FROM shipandbattle_badge_checks")).rows[0].verified_at,null);
  await db.exec("UPDATE shipandbattle_badge_checks SET started_at=now()-interval '2 minutes'");
  imageStatus = 200;
  css="img{opacity:0}";
  const hidden = await verify.POST({url});
  assert.equal(hidden.status,422);
  assert.equal(hidden.code,"BADGE_DESKTOP");
  assert.equal(hidden.proof,undefined);
  const pending = (await db.query("SELECT proof,verified_at FROM shipandbattle_badge_checks")).rows[0];
  assert.equal(pending.verified_at,null);
  assert.equal((await route.POST({url,badgeProof:pending.proof})).code,"BADGE_RECHECK");
  await db.exec("UPDATE shipandbattle_badge_checks SET started_at=now()-interval '2 minutes'");
  css="";
  pages.length = 0;
  const response = await verify.POST({url});
  assert.equal(response.status,200);
  assert.deepEqual(pages,[root]);
  assert.equal(response.headers.get("Cache-Control"),"private, no-store");
  const timing = response.headers.get("Server-Timing");
  assert.match(timing, /^[a-z]+;dur=\d+(, [a-z]+;dur=\d+)*$/);
  for (const name of ["auth", "begin", "verify", "save", "total"]) assert.ok(timing.includes(name+";dur="));
  const {proof}=await response.json();
  assert.ok(proof);
  assert.equal((await verify.POST({url})).status,429);
  await assert.rejects(receipt.badgeVerifiedAt("00000000-0000-4000-8000-000000000002",url,proof),{code:"BADGE_RECHECK"});
  assert.equal((await route.POST({url:url+"different",badgeProof:proof})).code,"BADGE_RECHECK");
  assert.equal(attempts,0);
  assert.deepEqual(inserts,[]);
  await db.exec("UPDATE shipandbattle_badge_checks SET started_at=now()-interval '61 minutes', verified_at=now()-interval '61 minutes'");
  css="";
  assert.equal((await route.POST({url,badgeProof:proof})).code,"BADGE_RECHECK");
  assert.equal(attempts,0);
  html = '<!doctype html><footer>'+white+'</footer>';
  const {proof:nextProof}=await (await verify.POST({url})).json();
  assert.ok(nextProof && nextProof !== proof);
  const beforeSubmit=fetchCount;
  const verifiedAt=(await db.query("SELECT verified_at FROM shipandbattle_badge_checks")).rows[0].verified_at;
  assert.ok(verifiedAt);
  html="";
  assert.equal((await route.POST({url,badgeProof:proof})).code,"BADGE_RECHECK");
  const published=await route.POST({url,badgeProof:nextProof});
  assert.equal(published.status,201);
  assert.equal((await published.json()).product.url,url);
  assert.equal((await route.POST({url,verifiedBadge:true})).status,201);
  assert.deepEqual(inserts,[verifiedAt,null]);
  assert.equal(fetchCount,beforeSubmit,"Submit must never open the product website");
  console.log("PASS Verify API, no proof for hidden badge, private response, expiry, replacement and white badge submission");
  console.log("PASS wrong account/URL, no website fetch at Submit, verified and ordinary free publication");
  console.log("PASS migration twice, legacy rows, private proofs, cooldown and URL change");
} finally { await db.close(); }
