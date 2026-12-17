import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import ts from 'typescript';
import puppeteer from 'puppeteer-core';

// The real SDK runs its PKCE generation/exchange/session persistence, but every
// provider/Auth response is intercepted. No real login, product, vote or write.
const base = process.env.UI_TEST_URL || 'http://localhost:3100';
assert(['localhost', '127.0.0.1'].includes(new URL(base).hostname));
const output = fs.mkdtempSync(path.join(os.tmpdir(), 'indieclash-auth-'));
const source = fs.readFileSync('lib/browserOAuth.ts', 'utf8');
const js = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 } }).outputText;
const helpers = await import(`data:text/javascript;base64,${Buffer.from(js).toString('base64')}`);
let calls = 0;
const fakeClient = { auth: { exchangeCodeForSession: async () => { calls++; return { data: { session: null }, error: null }; } } };
await Promise.all([helpers.exchangeOAuthCodeOnce(fakeClient, 'one-use'), helpers.exchangeOAuthCodeOnce(fakeClient, 'one-use')]);
assert.equal(calls, 1, 'Remount/Strict Mode must not exchange the code twice');
for (const unsafe of ['//attacker.invalid', '/\\attacker.invalid', 'https://attacker.invalid', '/auth/callback']) {
  assert.equal(helpers.safeOAuthReturnPath(unsafe, base), '/');
}
assert.equal(helpers.safeOAuthReturnPath('/?submit=1&code=redacted#arena-section', base), '/?submit=1#arena-section');
const results = ['One-use exchange deduplication and same-origin return validation'];
const browser = await puppeteer.launch({ executablePath: process.env.UI_BROWSER_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const uid = '00000000-0000-4000-8000-000000000002';
const user = { id: uid, aud: 'authenticated', role: 'authenticated', email: 'auth-test@example.invalid', app_metadata: { provider: 'google' }, user_metadata: { full_name: 'Auth Test Maker' } };
const expires = Math.floor(Date.now() / 1000) + 3600;
const token = `${Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url')}.${Buffer.from(JSON.stringify({ sub: uid, exp: expires, aud: 'authenticated', role: 'authenticated' })).toString('base64url')}.test-only`;
const clickText = async (page, text) => {
  await page.waitForFunction((label) => [...document.querySelectorAll('button')].some((el) => el.textContent.trim() === label && !el.disabled), {}, text);
  for (const button of await page.$$('button')) {
    if (await button.isVisible() && await button.evaluate((el, label) => el.textContent.trim() === label, text)) return button.click();
  }
  throw new Error(`Button not found: ${text}`);
};
let currentPage;
let diagnostics = () => ({});

try {
  const scenarios = [
    'success', 'github-success', 'email-order-success', 'free-submission-success', 'badge-free-submission-success',
    'lost-receipt-free-submission-success', 'verified-free-submission-success', 'arena-success', 'champions-success',
    'arena-cancel', 'cancel', 'cancel-fragment', 'expired', 'missing-verifier', 'provider-signup-disabled', 'new-user-db-failure',
    'fragment-provider-email', 'slow-free-submission-success', 'slow-expired', 'stalled-retry',
  ];
  for (const scenario of scenarios.filter(value => !process.env.AUTH_TEST_SCENARIO || value === process.env.AUTH_TEST_SCENARIO)) {
    const emailOrderId = '11111111-1111-4111-8111-111111111111';
    const freeSubmission = scenario.endsWith('free-submission-success');
    const lostReceipt = scenario === 'lost-receipt-free-submission-success';
    const verifiedListing = scenario === 'verified-free-submission-success';
    const needsBadge = scenario === 'badge-free-submission-success' || lostReceipt || verifiedListing;
    let slotCheckouts = 0;
    let paidSubmissions = 0;
    const listing = { id: emailOrderId, plan: 'slot', currency: 'usd', amount_total: 599, status: 'paid', details_submitted_at: null };
    let allowanceChecks = 0;
    let releaseAllowance;
    const formReady = new Promise(resolve => { releaseAllowance = resolve; });
    let releaseBadge;
    const badgeReady = new Promise(resolve => { releaseBadge = resolve; });
    let badgeRequests = 0;
    const expired = scenario.endsWith('expired');
    const stalled = scenario === 'stalled-retry';
    const startPath = freeSubmission ? '/submit/details' : scenario.startsWith('arena-') ? '/arena' : scenario.startsWith('champions-') ? '/champions' : '/';
    const cancelScenario = scenario.endsWith('cancel');
    const provider = scenario === 'github-success' ? 'github' : 'google';
    const sessionUser = provider === 'github'
      ? { ...user, app_metadata: { provider }, user_metadata: { preferred_username: 'auth-test-maker' } }
      : user;
    const accountLabel = provider === 'github' ? '@auth-test-maker' : 'Auth Test Maker';
    const context = await browser.createBrowserContext();
    const page = await context.newPage();
    currentPage = page;
    await page.setViewport({ width: 1365, height: 900 });
    const errors = [];
    const handoffs = [];
    let exchanges = 0;
    let homeDocuments = 0;
    diagnostics = () => ({ scenario, exchanges, homeDocuments, errors, handoffs: handoffs.map((item) => ({ redirect: item.redirect, hasChallenge: Boolean(item.challenge), method: item.method })) });
    page.on('pageerror', (error) => errors.push(error.message));
    await page.setRequestInterception(true);
    page.on('request', async (request) => {
      const url = new URL(request.url());
      if (request.isNavigationRequest() && url.origin === base && url.pathname === '/') homeDocuments++;
      if (request.method() === 'OPTIONS') return request.respond({ status: 204, headers: { 'access-control-allow-origin': base, 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET, POST, OPTIONS' } });
      if (url.pathname === '/auth/v1/authorize') {
        assert.equal(url.searchParams.get('provider'), provider);
        handoffs.push({ redirect: url.searchParams.get('redirect_to'), challenge: url.searchParams.get('code_challenge'), method: url.searchParams.get('code_challenge_method') });
        const callback = new URL('/auth/callback', base);
        if (cancelScenario) callback.searchParams.set('error', 'access_denied');
        else if (scenario === 'cancel-fragment') callback.hash = 'error=access_denied&error_description=User+cancelled';
        else if (scenario === 'provider-signup-disabled') {
          callback.searchParams.set('error', 'server_error');
          callback.searchParams.set('error_code', 'signup_disabled');
        } else if (scenario === 'new-user-db-failure') {
          callback.searchParams.set('error', 'server_error');
          callback.searchParams.set('error_code', 'unexpected_failure');
          callback.searchParams.set('error_description', 'Database error saving new user');
        } else if (scenario === 'fragment-provider-email') {
          callback.hash = 'error=server_error&error_code=provider_email_needs_verification';
        }
        else callback.searchParams.set('code', `fixture-${scenario}-${handoffs.length}`);
        return request.respond({ status: 302, headers: { location: callback.toString() } });
      }
      if (url.pathname === '/auth/v1/token') {
        exchanges++;
        const body = JSON.parse(request.postData() || '{}');
        if (!body.code_verifier || body.auth_code !== `fixture-${scenario}-${handoffs.length}`) errors.push('Missing/incorrect PKCE exchange data');
        if (stalled && exchanges === 1) return; // Leave the request pending until the browser aborts it.
        if (scenario.startsWith('slow-')) {
          await new Promise(resolve => setTimeout(resolve, 17_000));
          const stillPending = await page.evaluate(() =>
            new URLSearchParams(location.search).has('code') && !document.querySelector('[data-auth-error]'));
          if (!stillPending) errors.push('The UI finished sign-in before the token response arrived');
        } else {
          await new Promise(resolve => setTimeout(resolve, 350));
        }
        return request.respond({
          status: expired ? 400 : 200,
          contentType: 'application/json',
          headers: {
            'access-control-allow-origin': base,
            'access-control-expose-headers': 'x-supabase-api-version',
            'x-supabase-api-version': '2024-01-01',
          },
          body: JSON.stringify(expired ? { code: 'flow_state_expired', msg: 'Test expired auth code' } : { access_token: token, refresh_token: 'test-only', token_type: 'bearer', expires_in: 3600, user: sessionUser }),
        });
      }
      if (url.pathname === '/auth/v1/user') return request.respond({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': base }, body: JSON.stringify(sessionUser) });
      if (url.pathname === '/api/arena/free-listing') {
        if (++allowanceChecks === 1 && freeSubmission) {
          await formReady;
          if (needsBadge) return request.respond({ status: 503, contentType: 'application/json', body: '{"error":"offline"}' });
        }
        return request.respond({ status: 200, contentType: 'application/json', body: JSON.stringify({ used: needsBadge || allowanceChecks > 1 }) });
      }
      if (url.pathname === '/api/arena/badge') {
        badgeRequests++;
        if (needsBadge) await badgeReady;
        if (needsBadge && badgeRequests === 1) return request.respond({status:422,contentType:'application/json',
          body: JSON.stringify({code:'BADGE_DESKTOP',error:'Keep the full badge visible and clickable at its original size on desktop.'})});
        if (needsBadge && badgeRequests === 2) return request.respond({status:422,contentType:'application/json',
          body: JSON.stringify({code:'BADGE_LINK',error:'Restore the original link to Indie Clash in the badge code.'})});
        if (needsBadge && badgeRequests === 3) return request.respond({status:503,contentType:'application/json',
          body: JSON.stringify({error:'Verification unavailable.'})});
        return request.respond({ status: 200, contentType: 'application/json', body: JSON.stringify({ proof: 'mock-badge-proof' }) });
      }
      if (verifiedListing && url.pathname === '/api/arena/products' && request.method() === 'POST') {
        const product = JSON.parse(request.postData());
        assert.equal(product.badgeProof, 'mock-badge-proof');
        assert.equal(product.title, 'Checkout draft');
        return request.respond({status:200,contentType:'application/json',body:JSON.stringify({product:{...product,id:'verified-fixture'}})});
      }
      if (needsBadge && url.pathname === '/api/payments/checkout') {
        const { plan, product } = JSON.parse(request.postData());
        assert.equal(plan, 'slot');
        assert.equal(product.title, 'Checkout draft');
        assert.equal(product.url, 'https://badge-test.example.com/changed');
        const orderId = ++slotCheckouts === 1 ? '22222222-2222-4222-8222-222222222222' : emailOrderId;
        const url = slotCheckouts === 1 ? '/submit/details?plan=free' : '/submit/result?order=' + orderId + '&session_id=cs_test_slot';
        return request.respond({ status: 200, contentType: 'application/json', body: JSON.stringify({ userId: uid, orderId, url: base + url }) });
      }
      if (needsBadge && url.pathname === '/api/payments/orders/' + emailOrderId + '/details') {
        assert.equal(request.method(),'PUT');
        const { product } = JSON.parse(request.postData());
        assert.equal(product.title, 'Checkout draft');
        assert.equal(product.badgeProof, undefined);
        assert.equal(product.makerName, 'Listing Maker');
        paidSubmissions++;
        Object.assign(listing,{product_id:'checkout-draft',product_name:product.title,details_submitted_at:new Date().toISOString()});
        if (lostReceipt) return request.respond({status:504,contentType:'application/json',body:'{"error":"Response lost"}'});
        return request.respond({status:200,contentType:'application/json',body:JSON.stringify({orderId:emailOrderId,productId:listing.product_id})});
      }
      if (needsBadge && url.pathname === '/api/payments/orders/' + emailOrderId) {
        return request.respond({status:200,contentType:'application/json',body:JSON.stringify({order:listing})});
      }
      if (needsBadge && url.pathname === '/api/payments/orders') {
        return request.respond({status:200,contentType:'application/json',body:JSON.stringify({userId:uid,orders:[listing]})});
      }
      if (url.pathname === '/api/arena/products/mine') return request.respond({ status: 200, contentType: 'application/json', body: JSON.stringify({ userId: uid, productIds: [], products: [] }) });
      if (url.pathname === '/api/payments/orders') return request.respond({ status: 200, contentType: 'application/json', body: JSON.stringify({ userId: uid, orders: [{ id: emailOrderId, plan: 'growth', status: 'paid', amount_total: 16900, currency: 'usd', details_submitted_at: '2026-11-07T00:00:00Z', product_name: 'Email order fixture' }] }) });
      if (!['GET', 'HEAD'].includes(request.method())) return request.respond({ status: 200, contentType: 'application/json', body: '{}' });
      if (url.hostname.endsWith('.supabase.co') || url.pathname.startsWith('/_vercel/')) return request.abort();
      return request.continue();
    });

    const entry = scenario === 'email-order-success' ? `/?view=console&order=${emailOrderId}` : freeSubmission ? `${startPath}?plan=free` : startPath;
    await page.goto(scenario === 'missing-verifier' ? `${base}/?code=fixture-missing` : `${base}${entry}`, { waitUntil: 'domcontentloaded' });
    if (scenario === 'email-order-success') {
      await page.waitForFunction(() => document.body.textContent.includes('Sign in to view order'));
      assert(!(await page.content()).includes('Your sign-in could not be verified'));
    }
    if (scenario !== 'missing-verifier') {
      await clickText(page, freeSubmission ? 'Sign in to continue →' : 'Sign in');
      await clickText(page, provider === 'github' ? 'Continue with GitHub' : 'Continue with Google');
    }
    const success = scenario.endsWith('success');
    if (success) {
      await page.waitForFunction(label => document.body?.textContent.includes(label) && !location.search.includes('code='), {}, accountLabel);
      await page.waitForFunction((path) => location.pathname === path && (path === '/submit/details' ? Boolean(document.querySelector('#product-title')) : document.querySelector('[data-main-page]')?.getAttribute('data-main-page') === (path === '/' ? 'discover' : path.slice(1))), {}, startPath);
      assert.equal(exchanges, 1);
      assert.equal(await page.$('[data-auth-error]'), null);
      assert.equal(homeDocuments, startPath === '/' ? 2 : 1, 'Completing sign-in must not reload home a second time');
      if (scenario === 'email-order-success') {
        await page.waitForSelector(`#launch-order-${emailOrderId}`);
        assert.equal(new URL(page.url()).searchParams.get('order'), emailOrderId);
        assert.equal(new URL(page.url()).searchParams.get('view'), 'console');
        assert(await page.$eval(`#launch-order-${emailOrderId}`, element => element.textContent.includes('Email order fixture')));
      }
      if (freeSubmission) {
        assert.equal(new URL(page.url()).searchParams.get('plan'), 'free');
        await page.type('#product-title', 'Checkout draft');
        const actions = () => page.$eval('#product-title', el => [...el.form.querySelectorAll('button')]
          .filter(b => b.type === 'submit' || b.textContent.includes('$5.99')).map(b => b.textContent.trim()));
        assert.deepEqual(await actions(), [], 'Do not flash actions while the form is already editable');
        assert.equal(allowanceChecks, 1);
        releaseAllowance();
        if (needsBadge) await clickText(page, 'Retry');
        const badge = needsBadge ? 'Required website badge' : 'Optional website badge';
        await page.waitForSelector(`section[aria-label="${badge}"]`);
        assert.equal(await page.$eval('#product-title', el => el.value), 'Checkout draft');
        assert.deepEqual(await actions(), needsBadge ? ['Pay & publish · $5.99', 'Submit for free →'] : ['Submit']);
        await page.evaluate(() => {
          window.dispatchEvent(new Event('focus'));
          window.dispatchEvent(new Event('online'));
        });
        assert.equal(await page.evaluate(() => document.body.textContent.includes('Pay & publish · $5.99')), needsBadge);
        const badgeHtml = () => page.$eval('code[aria-label="Badge HTML"]', el => el.textContent);
        const canCopyBadge = () => page.$eval('code[aria-label="Badge HTML"]', el => !el.parentElement.querySelector('button').disabled);
        const blackCode = await badgeHtml();
        assert.match(blackCode, /featured-on-indie-clash\.svg/);
        assert.doesNotMatch(blackCode, /data-indie-clash|YOUR_SITE_CODE/);
        assert.equal(await canCopyBadge(),true);
        await (await page.$(`section[aria-label="${badge}"]`)).screenshot({path:path.join(output,'badge-preview.png')});
        await page.click('[aria-label="White badge"]');
        const whiteCode = await badgeHtml();
        assert.match(whiteCode, /featured-on-indie-clash-white\.svg/);
        assert.doesNotMatch(whiteCode, /data-indie-clash|YOUR_SITE_CODE/);
        assert.equal(await canCopyBadge(),true);
        assert.equal(await page.$eval('button[data-verified]', el => el.disabled),true);
        const canPublish = () => page.$eval('#product-url', el => !el.form.querySelector('button[type="submit"]').disabled);
        assert.equal(await canPublish(), true);
        for (const action of await actions()) {
          await clickText(page,action);
          await page.waitForFunction(() => document.querySelector('form [role="alert"]')?.textContent.includes('tagline'));
          assert.equal(slotCheckouts,0);
        }
        await page.type('#product-url', 'preview.vercel.app');
        await page.waitForFunction(() => document.body.innerText.includes('Use your own domain to verify'));
        assert.equal(await page.$('code[aria-label="Badge HTML"]'),null);
        assert.equal(await page.$('button[data-verified]'),null);
        assert.equal(await canPublish(),true);
        assert.equal(badgeRequests,0);
        await page.$eval('#product-url', input => input.select());
        await page.keyboard.press('Backspace');
        await page.type('#product-url', 'https://badge-test.example.com');
        assert.equal(await canCopyBadge(),true);
        assert.equal(await badgeHtml(),whiteCode);
        await page.click('[aria-label="Black badge"]');
        assert.equal(await badgeHtml(),blackCode);
        await page.click('[aria-label="White badge"]');
        const checklist = 'ul[aria-label="Badge checks"]';
        const states = () => page.$$eval(checklist + ' li', rows => rows.map(row => row.dataset.state));
        const badgeSection = await page.$('section[aria-label="' + badge + '"]');
        const captureBadge = async name => {
          await badgeSection.evaluate(el => Promise.all(el.getAnimations({subtree:true}).map(animation => animation.finished)));
          assert.ok(await badgeSection.evaluate(el => {
            const list = el.querySelector('ul[aria-label="Badge checks"]');
            const button = el.querySelector('button[data-verified]');
            return list.getBoundingClientRect().bottom <= button.getBoundingClientRect().top &&
              list.lastElementChild.textContent.startsWith('Visible');
          }), 'Verify action must sit below the four checks');
          await badgeSection.screenshot({path:path.join(output,name + '.png')});
        };
        assert.deepEqual(await states(), []);
        await clickText(page, 'Verify');
        if (needsBadge) {
          await page.waitForSelector(checklist);
          assert.deepEqual(await states(),Array(4).fill('pending'));
          assert.doesNotMatch(await badgeSection.evaluate(el => el.textContent), /checking your homepage|verifying…/i);
          assert.equal(await canPublish(),false);
          assert.equal(await page.$eval('#product-title', el => el.disabled || el.readOnly),false);
          assert.ok(await page.$('button[aria-busy="true"]:disabled'));
          releaseBadge();
          for (const [i, expected] of [
            ['pass','pass','pass','fail'],
            ['pass','pass','fail','unknown'],
            Array(4).fill('unknown'),
          ].entries()) {
            await page.waitForSelector(checklist + '[aria-busy="false"]');
            assert.deepEqual(await states(),expected);
            assert.equal(await canPublish(),true);
            if (!i) {
              assert.match(await badgeSection.$eval('[role="alert"]', el => el.textContent), /on desktop/);
              await captureBadge('badge-desktop-failed');
            }
            await clickText(page,'Verify again');
          }
        }
        const verified = await page.waitForSelector('button[data-verified="true"]:disabled');
        assert.equal(await verified.evaluate(el => el.textContent.trim()),'Verified');
        assert.equal(badgeRequests,needsBadge ? 4 : 1);
        assert.deepEqual(await states(),Array(4).fill('pass'));
        await captureBadge('badge-success');
        assert.equal(await verified.evaluate(el => getComputedStyle(el).backgroundColor),'rgb(8, 115, 84)');
        if (needsBadge) {
          const viewport = page.viewport();
          await page.setViewport({width:390,height:844});
          await captureBadge('badge-success-mobile');
          assert.ok(await badgeSection.evaluate(el => el.scrollWidth <= el.clientWidth && el.getBoundingClientRect().right <= innerWidth));
          await page.setViewport(viewport);
        }
        assert.equal(await canPublish(), true);
        assert.doesNotMatch(await badgeSection.evaluate(el => el.textContent), /Skip badge|Publish within one hour/);
        await page.type('#product-url', 'changed');
        await page.waitForSelector(checklist,{hidden:true});
        assert.equal(await badgeHtml(),whiteCode);
        assert.equal(await canPublish(), true);
        assert.equal(slotCheckouts, 0);
        assert.equal(allowanceChecks, needsBadge ? 2 : 1);
        if (!needsBadge) {
          await clickText(page, 'Change plan');
          await page.waitForSelector('#free-listing-title');
          assert.equal(allowanceChecks, 1, 'Returning to plans must not query the allowance');
          await clickText(page, 'Submit for Free →');
          await page.waitForSelector('section[aria-label="Required website badge"]');
          assert.deepEqual(await actions(), ['Pay & publish · $5.99', 'Submit for free →']);
          assert.equal(allowanceChecks, 2, 'Reopening details resolves the current allowance once');
        } else {
          await page.type('#product-tagline','A working listing for a checkout test');
          for (const [message, field, value] of [
            ['80 characters','description','A detailed product description for a test that validates both buttons before creating the checkout session.'],
            ['primary category','category','saas'],
            ['pricing model','pricing','free'],
            ['maker name','maker','Listing Maker'],
          ]) {
            for (const action of await actions()) {
              await clickText(page,action);
              await page.waitForFunction(msg => document.querySelector('form [role="alert"]')?.textContent.includes(msg), {}, message);
              assert.equal(slotCheckouts,0);
            }
            if (field === 'category' || field === 'pricing') await page.select('#product-' + field,value);
            else await page.type('#product-' + field,value);
          }
          await clickText(page,'Submit for free →');
          await page.waitForFunction(() => document.querySelector('form [role="alert"]')?.textContent.includes('Verify your homepage badge'));
          assert.equal(slotCheckouts,0);
          if (verifiedListing) {
            await clickText(page,'Verify');
            await page.waitForSelector('button[data-verified="true"]');
            const posted = page.waitForResponse(r => new URL(r.url()).pathname === '/api/arena/products' && r.request().method() === 'POST');
            await clickText(page,'Submit for free →');
            assert.equal((await posted).status(),200);
            await page.waitForSelector('#order-history', { visible: true });
            assert.equal(new URL(page.url()).search, '?view=console');
            assert.equal(slotCheckouts,0);
            assert.equal(badgeRequests,5,'Submission must reuse the badge proof');
            assert.deepEqual(errors,[]);
            results.push(scenario + ': verified submission reuses the proof without checkout');
            await context.close();
            continue;
          }
          for (const attempt of [1, 2]) {
            await Promise.all([page.waitForNavigation({ waitUntil: 'domcontentloaded' }), clickText(page, 'Pay & publish · $5.99')]);
            assert.equal(slotCheckouts, attempt);
            if (attempt === 1) {
              await page.waitForFunction(() => document.querySelector('#product-title')?.value === 'Checkout draft');
              assert.equal(await page.$eval('#product-url', el => el.value), 'https://badge-test.example.com/changed');
              await page.waitForSelector('section[aria-label="Required website badge"]');
              assert.deepEqual(await actions(), ['Pay & publish · $5.99', 'Submit for free →']);
              assert.equal(paidSubmissions,0);
            }
            else {
              await page.waitForSelector('#launch-order-' + emailOrderId + ' a[href="/products/checkout-draft"]');
              assert.equal(new URL(page.url()).searchParams.get('view'),'console');
              assert.equal(new URL(page.url()).searchParams.get('order'), emailOrderId);
              const row = await page.$eval('#launch-order-' + emailOrderId, el=>el.innerText);
              assert.match(row,/Checkout draft/);
              assert.match(row,/\$5\.99/);
              assert.doesNotMatch(row,/10 business days/);
              assert.equal(paidSubmissions,1);
              assert.equal(badgeRequests,4);
            }
          }
        }
      }
      await page.reload({ waitUntil: 'domcontentloaded' });
      if (needsBadge) {
        await page.waitForSelector('#launch-order-' + emailOrderId);
        await page.goto(base + '/submit/result?order=' + emailOrderId + '&session_id=cs_test_slot');
        await page.waitForSelector('#launch-order-' + emailOrderId);
        assert.equal(paidSubmissions,1);
        assert.equal(slotCheckouts,2);
      }
      else await page.waitForFunction(label => document.body.textContent.includes(label), {}, accountLabel);
      assert.equal(exchanges, 1, 'Refresh must restore session without another code exchange');
    } else {
      await page.waitForSelector('[data-auth-error]', { timeout: stalled ? 60_000 : 30_000 });
      const message = await page.$eval('[data-auth-error]', (el) => el.textContent);
      const expectedFailure = {
        'missing-verifier': 'different site',
        expired: 'attempt expired',
        'slow-expired': 'attempt expired',
        'stalled-retry': 'could not respond',
        'provider-signup-disabled': 'New account sign-ups',
        'new-user-db-failure': 'The sign-in service could not finish',
        'fragment-provider-email': 'Verify your email',
      }[scenario] ?? 'cancelled';
      assert(message.includes(expectedFailure), message);
      if (scenario === 'new-user-db-failure') assert(!message.includes('Database error'));
      await page.waitForFunction((path) => location.pathname === path && !location.search.includes('error='), {}, startPath);
      assert(!page.url().includes('code=') && !page.url().includes('error='));
      assert.equal(exchanges, expired || stalled ? 1 : 0);
      await clickText(page, 'Sign in');
      assert(await page.$eval('[role="dialog"] button[aria-busy]', (el) => !el.disabled));
      if (stalled) {
        await clickText(page, 'Continue with Google');
        await page.waitForFunction(() => document.body.textContent.includes('Auth Test Maker') && !location.search.includes('code='));
        assert.equal(await page.$('[data-auth-error]'), null);
        assert.equal(exchanges, 2, 'Only an explicit new login may exchange another code');
      }
    }
    if (handoffs.length) {
      assert.equal(handoffs.length, stalled ? 2 : 1);
      assert.equal(handoffs[0].redirect, `${base}/auth/callback`);
      assert(handoffs[0].challenge);
      assert.equal(handoffs[0].method, 's256');
    }
    assert.deepEqual(errors, []);
    await page.screenshot({ path: path.join(output, `${scenario}.png`) });
    results.push(`${scenario}: exact-origin callback, expected session/error state, no duplicate exchange`);
    await context.close();
  }
  const redirect = await fetch(`${base}/auth/callback?code=fixture&next=${encodeURIComponent('//attacker.invalid')}`, { redirect: 'manual' });
  assert.equal(redirect.headers.get('location'), '/?code=fixture');
  assert.equal(redirect.headers.get('cache-control'), 'no-store');
  const providerError = await fetch(`${base}/auth/callback?error=server_error&error_code=unexpected_failure&error_description=private+provider+details`, { redirect: 'manual' });
  const errorRedirect = new URL(providerError.headers.get('location'), base);
  assert.equal(errorRedirect.search, '?error=unexpected_failure');
  results.push('Server callback rejects external returns and is never cached');
  console.log(JSON.stringify({ results, screenshots: output, note: 'Mocked provider responses; real Supabase allowlist and real OAuth require manual confirmation.' }, null, 2));
} catch (error) {
  await currentPage?.screenshot({ path: path.join(output, 'failure.png') }).catch(() => {});
  const state = await currentPage?.evaluate(() => ({ origin: location.origin, path: location.pathname, hasCode: new URLSearchParams(location.search).has('code'), error: document.querySelector('[data-auth-error]')?.textContent, buttons: [...document.querySelectorAll('header button')].map((el) => el.textContent.trim()) })).catch(() => null);
  console.log(JSON.stringify({ completed: results, screenshots: output, diagnostics: diagnostics(), state }, null, 2));
  throw error;
} finally { await browser.close(); }
