import { readFile } from "node:fs/promises";
import path from "node:path";
import puppeteer, { type HTTPRequest, type Page } from "puppeteer-core";
import sharp from "sharp";
import { BADGES, isHostedBadgeUrl, type BadgeIssue } from "@/lib/featuredBadge";
import { SITE_URL } from "@/lib/site";
import { badgeTarget, fetchBadgeAsset, fetchPublishedBadge } from "./badgeFetch";

function isHomepage(url: URL, site: string) {
  if (url.hostname.replace(/^www\./, "") !== site || url.protocol !== "https:" ||
      url.port || url.username || url.password || url.hash) return false;
  const root = /^\/(?:index\.html?)?$/i.test(url.pathname);
  if (root && !url.search) return true;
  const locale = root ? /^\?lang=([^&]+)$/.exec(url.search)?.[1]
    : !url.search && /^\/([^/]+)\/?$/.exec(url.pathname)?.[1];
  if (!locale || !/^[a-z]{2,3}(?:-[a-z]{4})?(?:-[a-z]{2}|-\d{3})?$/i.test(locale)) return false;
  try { return Intl.DateTimeFormat.supportedLocalesOf([locale]).length === 1; }
  catch { return false; }
}

async function launch() {
  const serverless = !!process.env.VERCEL && process.platform === "linux";
  const chromium = serverless ? (await import("@sparticuz/chromium")).default : null;
  const executablePath = chromium ? await chromium.executablePath() : process.env.UI_BROWSER_PATH ||
    (process.platform === "win32" ? "C:/Program Files/Google/Chrome/Application/chrome.exe" :
      process.platform === "darwin" ? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" : "/usr/bin/chromium");
  const env: Record<string, string> = {};
  for (const k of ["PATH", "SystemRoot", "WINDIR", "TEMP", "TMP", "TMPDIR", "LD_LIBRARY_PATH", "FONTCONFIG_PATH"]) {
    if (process.env[k]) env[k] = process.env[k];
  }
  return puppeteer.launch({
    executablePath, headless: true, pipe: true, env, timeout: 9000, protocolTimeout: 8000,
    args: [...(chromium?.args ?? []).filter(a => !["--disable-web-security", "--allow-running-insecure-content"].includes(a)),
      "--proxy-server=http://127.0.0.1:1", "--proxy-bypass-list=<-loopback>",
      "--host-resolver-rules=MAP * ~NOTFOUND", "--disable-background-networking", "--disable-extensions"],
  });
}

async function pixels(page: Page, x: number, y: number) {
  const shot = await page.screenshot({ clip: { x, y, width: 188, height: 56 }, captureBeyondViewport: false });
  return sharp(shot).removeAlpha().blur(1).raw().toBuffer();
}

// Check both hit testing and actual painted pixels. The latter catches e.g.
// an opaque overlay with pointer-events:none, masks and clipped-out text.
function inspectBadge(sources: string[], home: string, waitForImage: boolean) {
  const matches = Array.from(document.images).filter(i => sources.includes(i.src));
  if (!matches.length) return "BADGE_CODE";
  const img = matches.find(i => i.closest("a")?.href === home);
  if (!img) return "BADGE_LINK";
  if (img.closest("noscript, [hidden], [inert], [aria-hidden=true]")) return "hidden";
  img.scrollIntoView({ block: "center", inline: "nearest", behavior: "instant" });
  if (!img.complete && waitForImage) return "loading";
  if (!img.complete || !img.naturalWidth) return { broken: img.src };
  if (img.currentSrc !== img.src || img.naturalWidth !== 188 || img.naturalHeight !== 56) return "hidden";
  for (let el: Element | null = img; el; el = el.parentElement) {
    const s = getComputedStyle(el);
    if (s.display === "none" || s.visibility !== "visible" || Number(s.opacity) < 1 ||
        (s.filter !== "none" && s.filter !== "blur(0px)") || s.maskImage !== "none" || s.clipPath !== "none" ||
        s.mixBlendMode !== "normal" || s.contentVisibility === "hidden") return "hidden";
  }
  const r = img.getBoundingClientRect();
  if (Math.abs(r.width - 188) > 1 || Math.abs(r.height - 56) > 1 ||
      r.left < 0 || r.right > innerWidth || r.top < 0 || r.bottom > innerHeight || scrollX !== 0) return "hidden";
  for (const x of [.06,.18,.32,.48,.62,.78,.94]) {
    for (const y of [.14,.36,.58,.84]) {
      if (document.elementFromPoint(r.left + x*r.width, r.top + y*r.height) !== img) return "hidden";
    }
  }
  return { src: img.src, x: Math.round(r.left + scrollX), y: Math.round(r.top + scrollY) };
}

// Page scripts may change globals or DOM prototypes. Run our checks in a
// separate JS world, sharing only the rendered document with the application.
async function inspectRenderedBadge(page: Page, sources: string[]) {
  const session = await page.createCDPSession();
  try {
    const { frameTree } = await session.send("Page.getFrameTree");
    const { executionContextId } = await session.send("Page.createIsolatedWorld", { frameId: frameTree.frame.id });
    const deadline = Date.now() + 4000;
    let imageDeadline = 0;
    let visibleSince = 0;
    while (true) {
      const waiting = Date.now() < Math.max(deadline, imageDeadline);
      const { result, exceptionDetails } = await session.send("Runtime.callFunctionOn", {
        executionContextId, functionDeclaration: inspectBadge.toString(), returnByValue: true,
        arguments: [{ value: sources }, { value: SITE_URL + "/" }, { value: waiting }],
      });
      if (exceptionDetails || !result.value) throw new Error("Could not inspect rendered homepage");
      const value = result.value as ReturnType<typeof inspectBadge>;
      // A lazy footer can mount before its slide/fade transition has ended.
      if (!waiting) return value;
      if (value === "loading") imageDeadline ||= Date.now() + 5500;
      if (typeof value === "object" && "src" in value) {
        // Let scroll-triggered sticky bars settle before taking the screenshot.
        visibleSince ||= Date.now();
        if (Date.now() - visibleSince >= 250) return value;
      } else {
        visibleSince = 0;
        if (value === "BADGE_LINK" || typeof value === "object") return value;
      }
      await new Promise(resolve => setTimeout(resolve, 100));
    }
  } finally {
    await session.detach();
  }
}

async function checkPaint(page: Page, references: Map<string, Buffer>, dynamic: boolean) {
  const sources = [...references.keys()];
  const result = dynamic ? await inspectRenderedBadge(page, sources) : await page.evaluate(inspectBadge, sources, SITE_URL + "/", false);
  if (typeof result === "string") return result;
  if (result.broken !== undefined) return { broken: result.broken };
  const actual = await pixels(page, result.x, result.y);
  const reference = references.get(result.src);
  if (!reference || actual.length !== reference.length) return "hidden";
  let deviation = 0;
  for (let i = 0; i < actual.length; i++) deviation += Math.abs(actual[i] - reference[i]);
  return deviation / actual.length < 8 ? null : "hidden";
}

export async function verifyVisibleBadge(raw: string): Promise<BadgeIssue | null> {
  if (isHostedBadgeUrl(raw)) return "BADGE_DOMAIN";
  const start = new URL("/", badgeTarget(raw));
  const site = start.hostname.replace(/^www\./, "");
  const abort = new AbortController();
  const timeout = setTimeout(() => abort.abort(), 25_000);
  const browser = await launch().catch(error => { clearTimeout(timeout); throw error; });
  const close = () => { void browser.close().catch(() => {}); };
  abort.signal.addEventListener("abort", close, { once: true });
  try {
    const images = new Map<string, Promise<Buffer | null>>();
    const references = new Map<string, Buffer>();
    const page = await browser.newPage();
    await page.setJavaScriptEnabled(false);
    await page.setCacheEnabled(false);
    await page.setBypassServiceWorker(true);
    for (const badge of BADGES) {
      const svg = await readFile(path.join(process.cwd(), "public", badge.path));
      await page.setContent('<body style="margin:0"><img src="data:image/svg+xml;base64,' + svg.toString("base64") + '"></body>');
      references.set(badge.url, await pixels(page, 0, 0));
    }
    await page.setRequestInterception(true);
    let failed = false, invalidHomepage = false, homepageLoaded = false, remaining = 48, bytes = 0;
    let dynamic = false, origin = start.origin;
    const scriptRoots = new Set<string>();
    // Reuse the exact same document and styles if a client-rendered app needs a second pass.
    const downloads = new Map<string, ReturnType<typeof fetchBadgeAsset>>();
    const respond = async (req: HTTPRequest) => {
      if (req.method() !== "GET" || req.frame() !== page.mainFrame()) return req.abort();
      if (req.resourceType() === "image" && references.has(req.url())) {
        let image = images.get(req.url());
        if (!image) {
          image = fetchPublishedBadge(req.url(), abort.signal).catch(() => null);
          images.set(req.url(), image);
        }
        const svg = await image;
        if (!svg) return req.abort();
        return req.respond({ status: 200, contentType: "image/svg+xml", body: svg });
      }
      const kind = req.resourceType();
      if (kind !== "stylesheet" && kind !== "script" && !(kind === "document" && req.isNavigationRequest())) return req.abort();
      if (kind === "script") {
        const src = new URL(req.url());
        if (!dynamic || src.origin !== origin || !/\.m?js$/i.test(src.pathname) ||
            !Array.from(scriptRoots).some(root => src.href.startsWith(root))) return req.abort();
      }
      const url = badgeTarget(req.url());
      if (--remaining < 0 || req.redirectChain().length > 4) throw new Error("Blocked resource");
      if (kind === "document" && !isHomepage(url, site)) {
        invalidHomepage = true;
        return req.abort();
      }
      const key = kind + ":" + url.href;
      let download = downloads.get(key);
      if (!download) {
        download = fetchBadgeAsset(url, kind, abort.signal);
        downloads.set(key, download);
      }
      const asset = await download;
      // Keep the original budget for all bytes delivered to Chromium, including replays.
      if ((bytes += asset.body.length) > 9_000_000) throw new Error("Site too large");
      if (asset.location) {
        const next = new URL(asset.location, url);
        if (kind === "script" && next.origin !== origin) return req.abort();
        if (kind === "document" && !isHomepage(next, site)) {
          invalidHomepage = true;
          return req.abort();
        }
        badgeTarget(next.href);
        return req.respond({status: 302, headers: {location: next.href}});
      }
      let csp = asset.csp;
      if (kind === "document") {
        homepageLoaded = true;
        origin = url.origin;
        if (dynamic) {
          // Append our restrictions without weakening the site's own CSP.
          const policy = "sandbox allow-scripts allow-same-origin; script-src 'self' 'unsafe-inline'; connect-src 'none'; worker-src 'none'; frame-src 'none'; object-src 'none'; form-action 'none'";
          csp = csp ? csp + ", " + policy : policy;
        }
      }
      return req.respond({ status: 200, contentType: asset.type, body: asset.body,
        headers: csp ? { "content-security-policy": csp } : {} });
    };
    page.on("request", req => {
      void respond(req).catch(() => {
        failed = true;
        if (!req.isInterceptResolutionHandled()) void req.abort().catch(() => {});
      });
    });
    const inspectHomepage = async (): Promise<BadgeIssue | "hidden" | "loading" | { broken: string } | null> => {
      try {
        await page.goto(start.href, { waitUntil: "load", timeout: 9000 });
      } catch (error) {
        if (invalidHomepage) return "BADGE_HOMEPAGE";
        if (!homepageLoaded && !abort.signal.aborted) return "BADGE_UNREACHABLE";
        throw error;
      }
      if (invalidHomepage || !isHomepage(new URL(page.url()), site)) return "BADGE_HOMEPAGE";
      if (failed) throw new Error("Incomplete render");
      const issue = await checkPaint(page, references, dynamic);
      if (invalidHomepage || !isHomepage(new URL(page.url()), site)) return "BADGE_HOMEPAGE";
      return issue;
    };
    await page.setViewport({width:1366, height:900, deviceScaleFactor:1});
    let issue = await inspectHomepage();
    if (issue === "BADGE_CODE") {
      const scripts = await page.evaluate(() => Array.from(document.scripts)
        .filter(s => !s.type || s.type === "module" || s.type.endsWith("javascript"))
        .map(s => s.src));
      for (const src of scripts) {
        if (src.startsWith(origin + "/")) scriptRoots.add(new URL(".", src).href);
      }
      if (scriptRoots.size || scripts.includes("")) {
        dynamic = true;
        await page.setJavaScriptEnabled(true);
        issue = await inspectHomepage();
      }
    }
    if (issue && typeof issue === "object") {
      return images.has(issue.broken) ? "BADGE_ASSET" : "BADGE_IMAGE";
    }
    if (issue === "BADGE_UNREACHABLE" || issue === "BADGE_HOMEPAGE") return issue;
    if (issue === "loading") return "BADGE_IMAGE";
    if (issue === "hidden") return "BADGE_DESKTOP";
    if (failed || abort.signal.aborted) throw new Error("Incomplete render");
    return issue;
  } finally {
    clearTimeout(timeout);
    abort.signal.removeEventListener("abort", close);
    abort.abort();
    await browser.close().catch(() => {});
  }
}
