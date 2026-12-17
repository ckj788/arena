import { readFile } from "node:fs/promises";
import { Agent } from "node:https";
import path from "node:path";
import { after } from "next/server";
import puppeteer, { type Browser, type HTTPRequest, type Page } from "puppeteer-core";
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

// Concurrent cold requests must not start Chromium while it is still extracting.
const serverless = !!process.env.VERCEL && process.platform === "linux";
let chromiumPath: Promise<string> | undefined;
async function launch() {
  const chromium = serverless ? (await import("@sparticuz/chromium")).default : null;
  if (chromium) {
    chromiumPath ??= chromium.executablePath().catch(error => {
      chromiumPath = undefined;
      throw error;
    });
  }
  const executablePath = chromium ? await chromiumPath : process.env.UI_BROWSER_PATH ||
    (process.platform === "win32" ? "C:/Program Files/Google/Chrome/Application/chrome.exe" :
      process.platform === "darwin" ? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" : "/usr/bin/chromium");
  const env: Record<string, string> = {};
  for (const k of ["PATH", "SystemRoot", "WINDIR", "TEMP", "TMP", "TMPDIR", "LD_LIBRARY_PATH", "FONTCONFIG_PATH"]) {
    if (process.env[k]) env[k] = process.env[k];
  }
  return puppeteer.launch({
    executablePath, headless: true, pipe: true, env, timeout: 9000, protocolTimeout: 8000,
    args: [...(chromium?.args ?? []).filter(a => !["--disable-web-security", "--allow-running-insecure-content"].includes(a)),
      // Avoid routing every animated layer through SwiftShader on CPU-only
      // instances. Keep page scripts, WebGL, animations and hit testing intact.
      "--disable-gpu-compositing", "--disable-gpu-rasterization",
      "--proxy-server=http://127.0.0.1:1", "--proxy-bypass-list=<-loopback>",
      "--host-resolver-rules=MAP * ~NOTFOUND", "--disable-background-networking", "--disable-extensions"],
  });
}

async function disposeBrowser(browser: Browser) {
  const start = performance.now();
  const child = serverless ? browser.process() : null;
  // Each attempt owns one isolated, single-process serverless Chromium.
  // Bound shutdown if the compositor stops responding to Browser.close.
  const timer = child && setTimeout(() => {
    if (child.exitCode === null && child.signalCode === null) child.kill("SIGKILL");
  }, 1000);
  try {
    await browser.close();
  } catch {
    if (child && child.exitCode === null && child.signalCode === null) child.kill("SIGKILL");
  } finally {
    if (timer) clearTimeout(timer);
    const close = performance.now() - start;
    if (close >= 500) console.info("[badge] slow cleanup (ms)", { close });
  }
}

async function pixels(page: Page, x: number, y: number) {
  const shot = await page.screenshot({ clip: { x, y, width: 188, height: 56 }, captureBeyondViewport: false, optimizeForSpeed: true });
  return sharp(shot).removeAlpha().blur(1).raw().toBuffer();
}

// Only the bundled reference artwork is shared. Each website gets a fresh
// browser and must still load its actual badge from the public URL.
let referenceCache: Promise<Map<string, Buffer>> | undefined;
async function referencePixels(page: Page) {
  const sources = await Promise.all(BADGES.map(async badge => {
    const svg = await readFile(path.join(process.cwd(), "public", badge.path));
    return '<img style="display:block" src="data:image/svg+xml;base64,' + svg.toString("base64") + '">';
  }));
  await page.setContent('<body style="margin:0">' + sources.join("") + '</body>');
  const shot = await page.screenshot({ clip: { x: 0, y: 0, width: 188, height: 56 * sources.length } });
  const references = new Map<string, Buffer>();
  for (const [i, badge] of BADGES.entries()) {
    const crop = sharp(shot).extract({ left: 0, top: i * 56, width: 188, height: 56 });
    references.set(badge.url, await crop.removeAlpha().blur(1).raw().toBuffer());
  }
  return references;
}

// For a small client-only shell, discover the script roots without executing
// anything or loading styles. Other documents keep the static-first path.
async function shellScripts(page: Page, body: Buffer, home: string) {
  if (body.length > 65_536) return [];
  const html = body.toString("utf8");
  if (!/<script\b/i.test(html) || /<(?:img|base|noscript|template)\b/i.test(html)) return [];
  return page.evaluate((markup, base) => {
    const template = document.createElement("template");
    template.innerHTML = markup;
    if (!template.content.querySelector("#root:empty, #app:empty, #__next:empty")) return [];
    return Array.from(template.content.querySelectorAll("script[src]")).flatMap(script => {
      const type = script.getAttribute("type");
      if (type && type !== "module" && !type.endsWith("javascript")) return [];
      try { return [new URL(script.getAttribute("src")!, base).href]; }
      catch { return []; }
    });
  }, html, home);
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

async function checkPaint(page: Page, references: Map<string, Buffer>, dynamic: boolean, timings: Record<string, number>) {
  const sources = [...references.keys()];
  const start = performance.now();
  const result = dynamic ? await inspectRenderedBadge(page, sources) : await page.evaluate(inspectBadge, sources, SITE_URL + "/", false);
  timings.visibility = performance.now() - start;
  if (typeof result === "string") return result;
  if (result.broken !== undefined) return { broken: result.broken };
  const capture = performance.now();
  const actual = await pixels(page, result.x, result.y);
  timings.capture = performance.now() - capture;
  const reference = references.get(result.src);
  if (!reference || actual.length !== reference.length) return "hidden";
  let deviation = 0;
  for (let i = 0; i < actual.length; i++) deviation += Math.abs(actual[i] - reference[i]);
  return deviation / actual.length < 8 ? null : "hidden";
}

export async function verifyVisibleBadge(raw: string, timings: Record<string, number> = {}): Promise<BadgeIssue | null> {
  if (isHostedBadgeUrl(raw)) return "BADGE_DOMAIN";
  const start = new URL("/", badgeTarget(raw));
  const site = start.hostname.replace(/^www\./, "");
  const abort = new AbortController();
  const timeout = setTimeout(() => abort.abort(), 25_000);
  const started = performance.now();
  // Keep TLS connections only within this check. Each URL still goes through
  // the same public IP, hostname and redirect checks, including on reuse.
  const agent = new Agent({ keepAlive: true, maxFreeSockets: 4 });
  const downloads = new Map<string, ReturnType<typeof fetchBadgeAsset>>();
  const first = fetchBadgeAsset(start, "document", AbortSignal.any([abort.signal, AbortSignal.timeout(9000)]), agent)
    .finally(() => { timings.homepage = performance.now() - started; });
  downloads.set("document:" + start.href, first);
  // Observe early failures even if Chromium hasn't finished launching yet.
  const initial = first.catch(() => null);
  let browser: Browser | undefined;
  let cleanup: Promise<void> | undefined;
  const close = () => { if (browser) cleanup ??= disposeBrowser(browser); };
  abort.signal.addEventListener("abort", close, { once: true });
  try {
    browser = await launch();
    timings.launch = performance.now() - started;
    if (abort.signal.aborted) throw new Error("Browser startup timed out");
    const images = new Map<string, Promise<Buffer | null>>();
    // Puppeteer already started a blank tab in this brand new browser.
    const page = (await browser.pages()).find(tab => tab.url() === "about:blank") ?? await browser.newPage();
    await Promise.all([page.setJavaScriptEnabled(false), page.setCacheEnabled(false),
      page.setBypassServiceWorker(true), page.setViewport({width:1366, height:900, deviceScaleFactor:1})]);
    const refStart = performance.now();
    timings.setup = refStart - started - timings.launch;
    referenceCache ??= referencePixels(page).catch(error => {
      referenceCache = undefined;
      throw error;
    });
    const references = await referenceCache;
    timings.references = performance.now() - refStart;
    const documentAsset = await initial;
    if (!documentAsset) return "BADGE_UNREACHABLE";
    await page.setRequestInterception(true);
    let failed = false, invalidHomepage = false, homepageLoaded = false, remaining = 48, bytes = 0;
    let dynamic = false, origin = start.origin;
    const scriptRoots = new Set<string>();
    const enableScripts = async (scripts: string[]) => {
      for (const src of scripts) {
        if (src.startsWith(origin + "/")) scriptRoots.add(new URL(".", src).href);
      }
      if (scriptRoots.size || scripts.includes("")) {
        dynamic = true;
        await page.setJavaScriptEnabled(true);
      }
    };
    if (!documentAsset.location) await enableScripts(await shellScripts(page, documentAsset.body, start.href));
    const respond = async (req: HTTPRequest) => {
      if (req.method() !== "GET" || req.frame() !== page.mainFrame()) return req.abort();
      if (req.resourceType() === "image" && references.has(req.url())) {
        let image = images.get(req.url());
        if (!image) {
          const imageStart = performance.now();
          image = fetchPublishedBadge(req.url(), abort.signal).catch(() => null)
            .finally(() => { timings.badge = performance.now() - imageStart; });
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
        download = fetchBadgeAsset(url, kind, abort.signal, agent);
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
      const navStart = performance.now();
      try {
        await page.goto(start.href, { waitUntil: "load", timeout: 9000 });
      } catch (error) {
        if (invalidHomepage) return "BADGE_HOMEPAGE";
        if (!homepageLoaded && !abort.signal.aborted) return "BADGE_UNREACHABLE";
        throw error;
      } finally {
        timings[dynamic ? "dynamic" : "static"] = performance.now() - navStart;
      }
      if (invalidHomepage || !isHomepage(new URL(page.url()), site)) return "BADGE_HOMEPAGE";
      if (failed) throw new Error("Incomplete render");
      const paintStart = performance.now();
      const issue = await checkPaint(page, references, dynamic, timings);
      timings.paint = performance.now() - paintStart;
      if (invalidHomepage || !isHomepage(new URL(page.url()), site)) return "BADGE_HOMEPAGE";
      return issue;
    };
    timings.ready = performance.now() - started;
    let issue = await inspectHomepage();
    if (issue === "BADGE_CODE" && !dynamic) {
      const scripts = await page.evaluate(() => Array.from(document.scripts)
        .filter(s => !s.type || s.type === "module" || s.type.endsWith("javascript"))
        .map(s => s.src));
      await enableScripts(scripts);
      if (dynamic) issue = await inspectHomepage();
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
    agent.destroy();
    close();
    // Network access has stopped and the verdict is final. Start closing now,
    // but let Next keep the worker alive for cleanup without delaying the save.
    if (serverless && cleanup) after(cleanup);
    else await cleanup;
    timings.verify = performance.now() - started;
  }
}
