import assert from "node:assert/strict";
import puppeteer from "puppeteer-core";

const base = process.env.UI_TEST_URL || "http://127.0.0.1:3000";
assert(["localhost", "127.0.0.1"].includes(new URL(base).hostname));
const browser = await puppeteer.launch({
  executablePath: process.env.UI_BROWSER_PATH || "C:/Program Files/Google/Chrome/Application/chrome.exe",
  headless: true,
  ignoreDefaultArgs: ["--hide-scrollbars"],
});
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const page = await browser.newPage();
const errors = [];
const requests = [];
page.on("pageerror", error => errors.push(error.message));
page.on("request", request => {
  const url = new URL(request.url());
  if (url.pathname === "/api/products") requests.push(url.searchParams.get("after"));
});
const count = () => page.$$eval("article.directory-card", cards => cards.length);
const scrollToBoundary = gap => page.evaluate(distance => {
  const end = document.querySelector(".directory-batches").getBoundingClientRect().bottom;
  window.scrollBy(0, Math.floor(end - innerHeight - distance));
}, gap);
async function open(width, height) {
  await page.setViewport({ width, height });
  requests.length = 0;
  await page.goto(base + "/products", { waitUntil: "domcontentloaded" });
  await page.waitForSelector(".directory-more", { visible: true });
  await page.evaluate(() => document.fonts.ready);
  await wait(450);
  assert.equal(await count(), 24);
  assert.equal(requests.length, 0);
}
async function expectBatch(expected, requestCount) {
  await page.waitForFunction(n => document.querySelectorAll("article.directory-card").length === n,
    { timeout: 12000 }, expected);
  await wait(370);
  assert.equal(requests.length, requestCount, "More than one request per boundary");
  assert.equal(await count(), expected);
}
try {
  await open(1440, 900);
  assert.equal(await page.$(".directory-tools :is(h2, .directory-count)"), null);
  const total = (await (await fetch(base + "/api/products")).json()).total;
  const firstVisit = await page.$$eval("article.directory-card h3 a", links => links.map(a => a.href));
  for (let offset = 0; offset < total; offset += 24) {
    const end = Math.min(total, offset + 24);
    const rows = await page.$$eval("article.directory-card", (cards, start) => {
      const batch = cards.slice(start);
      return [...new Set(batch.map(card => Math.round(card.getBoundingClientRect().bottom + scrollY)))];
    }, offset);
    assert.equal(rows.length, Math.ceil((end - offset) / 3));
    if (end === total) break;
    if (offset === 0) {
      for (const bottom of rows.slice(0, -1)) {
        await page.evaluate(y => window.scrollTo(0, y - innerHeight), bottom);
        await wait(190);
        assert.equal(requests.length, 0);
      }
    }
    await scrollToBoundary(10);
    await wait(230);
    assert.equal(await count(), end);
    assert.equal(requests.length, offset / 24, "Requested before last row was fully visible");
    await scrollToBoundary(0);
    await expectBatch(Math.min(total, end + 24), end / 24);
  }
  const urls = await page.$$eval("article.directory-card h3 a", links => links.map(a => a.href));
  assert.deepEqual(urls.slice(0, 24), firstVisit);
  assert.equal(new Set(urls).size, total);
  assert.equal(new Set(requests).size, requests.length);
  assert.equal(await page.$(".directory-more"), null);
  console.log("Desktop: 8 rows per batch, %d unique products, %d follow-up requests.", total, requests.length);

  await open(1200, 550);
  assert.notDeepEqual(await page.$$eval("article.directory-card h3 a", links => links.map(a => a.href)), firstVisit);
  const gutter = await page.evaluate(() => innerWidth - document.documentElement.clientWidth);
  if (gutter && await page.evaluate(() => "onscrollend" in document)) {
    const x = 1200 - gutter / 2;
    await page.mouse.move(x, 40);
    await page.mouse.down();
    await page.mouse.move(x, 545, { steps: 32 });
    await wait(550);
    assert.equal(requests.length, 0, "Loaded while scrollbar was still held");
    await page.mouse.up();
    await expectBatch(48, 1);
    console.log("Scrollbar drag: one batch on release.");
  }
  await open(390, 680);
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await expectBatch(48, 1);
  assert(await page.evaluate(() => document.querySelectorAll("article.directory-card")[24].getBoundingClientRect().top
    >= document.querySelector(".product-directory > header").getBoundingClientRect().bottom));
  console.log("Mobile: card 25 remains visible after a jump to the footer.");
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
