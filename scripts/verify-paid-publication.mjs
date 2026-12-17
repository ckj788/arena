// Ephemeral PostgreSQL and real product mapping. No remote data or mail.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import { randomUUID } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';

function load(file, mocks) {
  const loaded = { exports: {} };
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText,
    { module: loaded, exports: loaded.exports, URL, Date, require: name => { assert(name in mocks, name); return mocks[name]; } });
  return loaded.exports;
}
const store = load('lib/arenaStore.ts', { './mockData': {}, './productTaxonomy': {}, './supabaseClient': { DB_PREFIX: 'shipandbattle_' }, './timeHelpers': {}, './discoveryRanking': {} });
const admin = load('lib/server/arenaAdmin.ts', { 'server-only': {}, 'node:crypto': { randomUUID }, '@supabase/supabase-js': {}, '@/lib/arenaStore': store,
  '@/lib/mockData': {}, '@/lib/supabaseClient': { DB_PREFIX: 'shipandbattle_' }, '@/lib/timeHelpers': {}, './auth': {}, '@/lib/productSafety': {} });
const db = new PGlite();
const owner = randomUUID(), other = randomUUID();
const input = { title: 'Published product', tagline: 'A complete product profile from a paid service', url: 'https://published.example', description: 'A'.repeat(100),
  makerName: 'Maker', makerTwitter: '@maker', logo: '🚀', screenshot: '', screenshots: [], pricingModel: 'unspecified', platforms: [] };
const profile = (url = input.url) => store.toDbProduct(admin.buildProductForUser({ id: owner }, { ...input, url }));
try {
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
    CREATE SCHEMA auth; CREATE TABLE auth.users(id uuid PRIMARY KEY);
    CREATE TABLE public.shipandbattle_products (
      shipandbattle_id text PRIMARY KEY, shipandbattle_title text NOT NULL, shipandbattle_tagline text,
      shipandbattle_url text NOT NULL, shipandbattle_maker_name text, shipandbattle_maker_twitter text,
      shipandbattle_maker_avatar text, shipandbattle_logo text, shipandbattle_screenshot text,
      shipandbattle_screenshots text[], shipandbattle_submitted_at timestamptz, shipandbattle_queue_status text,
      shipandbattle_votes_count integer, shipandbattle_creator_uid uuid REFERENCES auth.users(id),
      shipandbattle_creator_username text, shipandbattle_arena_enqueued boolean,
      shipandbattle_description text, shipandbattle_category text, shipandbattle_pricing_model text,
      shipandbattle_pricing_details jsonb, shipandbattle_platforms text[], shipandbattle_target_audience text,
      shipandbattle_maker_story text, shipandbattle_feedback_request text, shipandbattle_published_at timestamptz,
      shipandbattle_updated_at timestamptz, shipandbattle_qualified_impressions integer,
      shipandbattle_exposure_status text, shipandbattle_moderation_status text, shipandbattle_link_trust text
    );`);
  await db.query('INSERT INTO auth.users VALUES ($1),($2)', [owner, other]);
  const checkoutSchema = fs.readFileSync('lib/migrations/20261216_listing_checkout_drafts.sql', 'utf8');
  await db.exec(checkoutSchema);
  await db.exec(checkoutSchema);
  for (const role of ['anon','authenticated','service_role']) {
    for (const permission of ['SELECT','INSERT','DELETE']) {
      const permissionResult = await db.query("SELECT has_table_privilege($1, 'public.shipandbattle_listing_checkout_drafts', $2) AS allowed", [role, permission]);
      assert.equal(permissionResult.rows[0].allowed, role === 'service_role');
    }
  }
  const safety = fs.readFileSync('lib/migrations/20260919_product_safety.sql', 'utf8');
  await db.exec(safety.slice(0, safety.indexOf('CREATE TABLE IF NOT EXISTS public.shipandbattle_product_reports')) + 'COMMIT;');
  for (const file of ['20261027_launch_payments.sql', '20261031_confirmation_emails.sql', '20261104_paid_only_launch_orders.sql', '20261108_paid_product_profiles.sql', '20261108_paid_product_profiles.sql']) {
    await db.exec(fs.readFileSync(`lib/migrations/${file}`, 'utf8'));
  }
  async function order(userId = owner, status = 'paid') {
    const id = randomUUID();
    await db.query("INSERT INTO shipandbattle_launch_orders(id,user_id,request_id,input_hash,plan,amount_total,currency,livemode,status) VALUES($1,$2,$3,'hash','starter',9900,'usd',false,$4)", [id, userId, randomUUID(), status]);
    return id;
  }
  const submit = (id, userId = owner, snapshot = input, details = { email: 'fixture@example.invalid' }, row = profile(), mode = false) =>
    db.query('SELECT shipandbattle_submit_launch_product($1,$2,$3,$4,$5,$6) AS id', [id, userId, mode, snapshot, details, row]);
  const id = await order();
  await assert.rejects(submit(id, other), error => error.code === 'P0002');
  await assert.rejects(submit(id, owner, input, {}, profile(), true), error => error.code === 'P0002');
  await assert.rejects(submit(await order(owner, 'pending')), error => error.code === 'P0002');
  await db.exec('SET ROLE authenticated');
  await assert.rejects(submit(id), error => error.code === '42501');
  await db.exec('RESET ROLE');
  const published = (await submit(id)).rows[0].id;
  assert.equal(published, 'published');
  assert.equal((await submit(id)).rows[0].id, published);
  const product = (await db.query('SELECT * FROM shipandbattle_products WHERE shipandbattle_id=$1', [published])).rows[0];
  assert.equal(product.shipandbattle_creator_uid, owner);
  assert.equal(product.shipandbattle_moderation_status, 'unreviewed');
  assert.equal(product.shipandbattle_link_trust, 'ugc');
  assert.equal(product.shipandbattle_arena_enqueued, false);
  assert.equal((await db.query('SELECT product_id FROM shipandbattle_launch_orders WHERE id=$1', [id])).rows[0].product_id, published);
  assert.equal((await db.query('SELECT count(*)::int AS n FROM shipandbattle_confirmation_emails WHERE order_id=$1', [id])).rows[0].n, 1);
  const again = await order();
  assert.equal((await submit(again, owner, { ...input, url: 'https://www.published.example/resources' }, undefined, profile('https://www.published.example/resources'))).rows[0].id, published);
  assert.equal((await db.query('SELECT count(*)::int AS n FROM shipandbattle_products')).rows[0].n, 1);
  await assert.rejects(submit(await order(other), other, input, undefined, { ...profile(), shipandbattle_creator_uid: other }), error => error.code === '42501');
  // Email trigger failure must roll back both publication and order completion.
  const rollback = await order();
  await assert.rejects(submit(rollback, owner, { ...input, url: 'https://rollback.example' }, {}, profile('https://rollback.example')), error => error.code === '23502');
  assert.equal((await db.query("SELECT count(*)::int AS n FROM shipandbattle_products WHERE shipandbattle_id='rollback'")).rows[0].n, 0);
  assert.equal((await db.query('SELECT details_submitted_at FROM shipandbattle_launch_orders WHERE id=$1', [rollback])).rows[0].details_submitted_at, null);
  // Existing slugs for another domain get a new stable profile URL.
  const collision = await order();
  const collisionId = (await submit(collision, owner, { ...input, url: 'https://published.other' }, undefined, profile('https://published.other'))).rows[0].id;
  assert(collisionId.startsWith('published-'));
  const quotaMigration = fs.readFileSync('lib/migrations/20261127_daily_product_publication.sql', 'utf8');
  await db.exec(quotaMigration);
  await db.exec(quotaMigration);
  const limited = error => error.code === 'IC001';
  const newUrl = 'https://next-product.example';
  const pending = await order();
  await assert.rejects(submit(pending, owner, { ...input, url: newUrl }, undefined, profile(newUrl)), limited);
  assert.equal((await db.query('SELECT product_id FROM shipandbattle_launch_orders WHERE id=$1', [pending])).rows[0].product_id, null);
  assert.equal((await submit(await order())).rows[0].id, published);
  const freeInsert = (id, user) => db.query(
    'INSERT INTO shipandbattle_products(shipandbattle_id, shipandbattle_title, shipandbattle_url, shipandbattle_creator_uid) VALUES ($1,$1,$2,$3)',
    [id, 'https://' + id + '.example', user]);
  await db.exec('BEGIN');
  await freeInsert('discarded', other);
  await db.exec('ROLLBACK');
  await freeInsert('free', other);
  await assert.rejects(submit(await order(other), other, { ...input, url: newUrl }, undefined,
    { ...profile(newUrl), shipandbattle_creator_uid: other }), limited);
  await db.query("UPDATE shipandbattle_last_publication SET publication_day = publication_day - 1 WHERE user_id=$1", [owner]);
  await submit(pending, owner, { ...input, url: newUrl }, undefined, profile(newUrl));
  await assert.rejects(freeInsert('after-paid', owner), limited);
  // Drive the database clock through both DST transition days in the ephemeral fixture.
  const clockedMigration = quotaMigration.replaceAll('statement_timestamp()', "current_setting('fixture.instant')::timestamptz");
  const setClock = instant => db.query("SELECT set_config('fixture.instant', $1, false)", [instant]);
  await setClock('2027-03-14T04:59:59Z');
  await db.exec(clockedMigration);
  await db.exec('CREATE VIEW shipandbattle_public_products AS SELECT shipandbattle_id FROM shipandbattle_products');
  const benefits = fs.readFileSync('lib/migrations/20261128_paid_publication_benefits.sql', 'utf8')
    .replaceAll('transaction_timestamp()', "current_setting('fixture.instant')::timestamptz");
  await db.exec(benefits);
  await db.exec(benefits);
  const dstOwner = randomUUID();
  await db.query('INSERT INTO auth.users VALUES ($1)', [dstOwner]);
  for (const [index, instant, allowed] of [
    [1, '2027-03-14T04:59:59Z', true],
    [2, '2027-03-14T05:00:00Z', true],
    [3, '2027-03-15T03:59:59Z', false],
    [4, '2027-03-15T04:00:00Z', true],
    [5, '2027-11-07T03:59:59Z', true],
    [6, '2027-11-07T04:00:00Z', true],
    [7, '2027-11-08T04:59:59Z', false],
    [8, '2027-11-08T05:00:00Z', true],
  ]) {
    await setClock(instant);
    const insert = freeInsert('dst-' + index, dstOwner);
    if (allowed) await insert;
    else await assert.rejects(insert, limited);
  }
  const verifyPaid = async (user, slug, liveMode = true) => {
    const paidOrder = await order(user);
    await db.query('UPDATE shipandbattle_launch_orders SET livemode=$2 WHERE id=$1', [paidOrder, liveMode]);
    const url = 'https://' + slug + '.example';
    const publish = () => submit(paidOrder, user, { ...input, url }, undefined,
      { ...profile(url), shipandbattle_creator_uid: user }, liveMode);
    const productId = (await publish()).rows[0].id;
    assert.equal((await publish()).rows[0].id, productId);
    assert.equal((await db.query('SELECT shipandbattle_paid_website_link AS benefit FROM shipandbattle_public_products WHERE shipandbattle_id=$1', [productId])).rows[0].benefit, liveMode);
  };
  const mixedOwner = randomUUID();
  await db.query('INSERT INTO auth.users VALUES ($1)', [mixedOwner]);
  await verifyPaid(mixedOwner, 'first-paid');
  await verifyPaid(mixedOwner, 'first-test-paid', false);
  await freeInsert('one-free', mixedOwner);
  await verifyPaid(mixedOwner, 'second-paid');
  await assert.rejects(freeInsert('extra-free', mixedOwner), limited);
  await verifyPaid(mixedOwner, 'test-paid-after-free-limit', false);
  await verifyPaid(mixedOwner, 'one-free'); // Upgrade an existing product.
  await assert.rejects(freeInsert('another-free', mixedOwner), limited);
  assert.equal((await db.query('SELECT shipandbattle_paid_website_link AS benefit FROM shipandbattle_public_products WHERE shipandbattle_id=$1', [published])).rows[0].benefit, false);
  console.log('PASS: multiple paid products, independent free quota, upgrades, test-mode exclusion, retries and both New York DST boundaries.');
  const migration = fs.readFileSync('lib/migrations/20261202_account_listing_slots.sql', 'utf8');
  const count = async () => (await db.query('SELECT count(*)::int AS n FROM shipandbattle_products')).rows[0].n;
  const before = await count();
  await db.exec(migration);
  assert.equal(await count(), before);
  await assert.rejects(freeInsert('legacy-extra', dstOwner), limited);
  const newUser = randomUUID();
  await db.query('INSERT INTO auth.users VALUES ($1)', [newUser]);
  await verifyPaid(newUser, 'test-promote', false);
  await freeInsert('first-lifetime-free', newUser);
  await db.query('INSERT INTO shipandbattle_last_publication VALUES ($1, current_date - 1) ON CONFLICT (user_id) DO UPDATE SET publication_day = EXCLUDED.publication_day', [newUser]);
  await assert.rejects(freeInsert('second-lifetime-free', newUser), limited);
  const slot = await order(newUser);
  await db.query("UPDATE shipandbattle_launch_orders SET plan='slot', amount_total=599, livemode=true WHERE id=$1", [slot]);
  const submitSlot = slug => {
    const url = 'https://' + slug + '.example';
    return submit(slot, newUser, { ...input, url }, {}, { ...profile(url), shipandbattle_creator_uid: newUser }, true);
  };
  await assert.rejects(submitSlot('first-lifetime-free'), error => error.code === 'IC002');
  const slotId = (await submitSlot('slot-profile')).rows[0].id;
  assert.equal((await submitSlot('another-profile')).rows[0].id, slotId);
  assert.equal((await db.query('SELECT count(*)::int AS n FROM shipandbattle_confirmation_emails WHERE order_id=$1',[slot])).rows[0].n, 0);
  const requiresPayment = async id => (await db.query('SELECT shipandbattle_listing_requires_payment($1) AS used', [id])).rows[0].used;
  const followed = async id => (await db.query('SELECT shipandbattle_paid_website_link AS benefit FROM shipandbattle_public_products WHERE shipandbattle_id=$1', [id])).rows[0].benefit;
  assert.equal(await requiresPayment(newUser), true);
  await db.exec(`CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT '${newUser}'::uuid $$`);
  const baseSchema = fs.readFileSync('lib/migrations/20260822_production_ready.sql', 'utf8');
  const rateTable = baseSchema.match(/CREATE TABLE IF NOT EXISTS public\.shipandbattle_rate_limits \([\s\S]*?\n\);/);
  assert.ok(rateTable);
  await db.exec(rateTable[0]);
  for (let i = 0; i < 20; i++) await db.exec("SELECT shipandbattle_consume_rate_limit('product_submit')");
  await assert.rejects(db.exec("SELECT shipandbattle_consume_rate_limit('product_submit')"), error => error.code === 'P0001');
  assert.equal(await requiresPayment(mixedOwner), false, 'Historical Promote customer is grandfathered');
  assert.equal(await followed(slotId), true);
  await db.query('DELETE FROM shipandbattle_launch_orders WHERE id=$1', [slot]);
  await db.exec(migration);
  assert.equal(await followed(slotId), true, 'Archiving an order preserves its paid backlink');
  const promotion = await order(newUser, 'pending');
  await db.query('UPDATE shipandbattle_launch_orders SET livemode=true WHERE id=$1', [promotion]);
  assert.equal(await requiresPayment(newUser), true);
  await db.query("UPDATE shipandbattle_launch_orders SET status='paid' WHERE id=$1", [promotion]);
  assert.equal(await requiresPayment(newUser), false, 'Confirmed payment unlocks uploads before intake');
  for (let i = 0; i < 5; i++) {
    await db.exec("SELECT shipandbattle_consume_rate_limit('product_submit')");
    await freeInsert('promote-free-' + i, newUser);
    assert.equal(await followed('promote-free-' + i), false);
  }
  console.log('PASS: historical listings retained, lifetime allowance, Promote exemption, single-use slot, duplicate protection and no fulfillment email for slots.');
  await db.exec(fs.readFileSync('lib/migrations/20261205_promote_listing_eligibility.sql', 'utf8'));
  const sandboxOwner = randomUUID();
  await db.query('INSERT INTO auth.users VALUES ($1)', [sandboxOwner]);
  await freeInsert('sandbox-first', sandboxOwner);
  await order(sandboxOwner); // Paid test Promote, product details still pending.
  await db.exec('GRANT SELECT, INSERT ON shipandbattle_products TO service_role; SET ROLE service_role');
  assert.equal(await requiresPayment(sandboxOwner), true);
  await db.query("SELECT set_config('request.headers', $1, false)", ['{"x-indieclash-listing-mode":"test"}']);
  assert.equal(await requiresPayment(sandboxOwner), false);
  await freeInsert('sandbox-promote-extra', sandboxOwner);
  await db.exec("RESET request.headers");
  assert.equal(await requiresPayment(sandboxOwner), true);
  await assert.rejects(freeInsert('no-live-benefit', sandboxOwner), limited);
  await db.exec("RESET ROLE");
  assert.equal(await followed('sandbox-promote-extra'), false);
  await db.exec(fs.readFileSync('lib/migrations/20261214_verified_badges.sql', 'utf8'));
  const extraListings = fs.readFileSync('lib/migrations/20261214_verified_badges_extra_listings.sql', 'utf8');
  const snapshot = async () => Promise.all([
    'shipandbattle_products', 'shipandbattle_public_products', 'shipandbattle_launch_orders',
    'shipandbattle_promote_accounts', 'shipandbattle_free_listing_claims', 'shipandbattle_paid_profile_links',
  ].map(async table => (await db.query('SELECT * FROM ' + table + ' ORDER BY 1')).rows));
  const history = await snapshot();
  await db.exec(extraListings);
  await db.exec(extraListings);
  assert.deepEqual(await snapshot(), history, 'Applying the follow-up twice leaves all existing products and benefits untouched');
  const manualReview = fs.readFileSync('lib/migrations/20261215_badge_review.sql', 'utf8');
  await db.exec(manualReview);
  await db.exec(manualReview);
  const upgraded = await snapshot();
  assert.deepEqual(upgraded.slice(2), history.slice(2), 'No changes to existing orders or benefits');
  assert.equal(upgraded[0].length, history[0].length);
  assert.equal(upgraded[1].length, history[1].length);
  for (const row of upgraded[1]) assert.equal(row.shipandbattle_website_dofollow, row.shipandbattle_paid_website_link);
  const badgeInsert = (id, user) => db.query(
    'INSERT INTO shipandbattle_products(shipandbattle_id,shipandbattle_title,shipandbattle_url,shipandbattle_creator_uid,shipandbattle_verified_badge,shipandbattle_badge_verified_at) VALUES ($1,$1,$2,$3,true,now())',
    [id, 'https://' + id + '.example', user]);
  const badgeOf = async id => (await db.query('SELECT shipandbattle_verified_badge AS badge FROM shipandbattle_public_products WHERE shipandbattle_id=$1', [id])).rows[0].badge;
  const plainFirst = randomUUID(), badgeFirst = randomUUID(), promoteFirst = randomUUID();
  await db.query('INSERT INTO auth.users VALUES ($1),($2),($3)', [plainFirst, badgeFirst, promoteFirst]);
  await assert.rejects(badgeInsert('untrusted-extra', dstOwner), limited);
  await db.exec('SET ROLE service_role');
  await freeInsert('plain-first', plainFirst);
  await badgeInsert('badge-first', badgeFirst);
  for (const [i, user] of [plainFirst, badgeFirst, dstOwner].entries()) {
    assert.equal(await requiresPayment(user), true);
    await assert.rejects(freeInsert('plain-second-' + i, user), limited);
    await badgeInsert('extra-badge-' + i, user);
    await badgeInsert('third-badge-' + i, user);
    await assert.rejects(freeInsert('plain-fourth-' + i, user), limited);
  }
  await db.exec('RESET ROLE');
  assert.equal(await badgeOf('plain-first'), false);
  assert.equal(await badgeOf('badge-first'), true);
  for (let i = 0; i < 3; i++) {
    assert.equal(await badgeOf('extra-badge-' + i), true);
    assert.equal(await followed('extra-badge-' + i), false, 'A badge is not a paid benefit');
  }
  const extraOrder = await order(plainFirst);
  await db.query("UPDATE shipandbattle_launch_orders SET plan='slot',amount_total=599,livemode=true WHERE id=$1", [extraOrder]);
  const extraUrl = 'https://paid-extra.example';
  const paidExtra = (await submit(extraOrder, plainFirst, { ...input, url: extraUrl }, {}, { ...profile(extraUrl), shipandbattle_creator_uid: plainFirst }, true)).rows[0].id;
  assert.equal(await followed(paidExtra), true);
  assert.equal(await badgeOf(paidExtra), false);
  assert.equal(await requiresPayment(plainFirst), true);
  const setLink = (id, mode) => db.query('UPDATE shipandbattle_products SET shipandbattle_link_mode=$2 WHERE shipandbattle_id=$1', [id,mode]);
  const getLink = async id => (await db.query('SELECT shipandbattle_website_dofollow AS enabled FROM shipandbattle_public_products WHERE shipandbattle_id=$1', [id])).rows[0].enabled;
  const originalBenefits = (await snapshot()).slice(2);
  for (const [id, automatic] of [['plain-first',false], ['badge-first',true], [paidExtra,true]]) {
    assert.equal(await getLink(id), automatic);
    await setLink(id,'nofollow');
    assert.equal(await getLink(id), false);
    await setLink(id,'dofollow');
    assert.equal(await getLink(id), true);
    await setLink(id,'auto');
    assert.equal(await getLink(id), automatic);
  }
  assert.equal(await badgeOf('badge-first'),true);
  assert.ok((await db.query("SELECT shipandbattle_badge_verified_at FROM shipandbattle_products WHERE shipandbattle_id='badge-first'")).rows[0].shipandbattle_badge_verified_at);
  assert.deepEqual((await snapshot()).slice(2),originalBenefits);
  console.log('PASS: manual overrides and auto restoration preserve badge records, orders, claims and paid benefits.');
  await assert.rejects(freeInsert('slot-does-not-unlock', plainFirst), limited);
  await verifyPaid(promoteFirst, 'promoted-listing');
  await db.exec('SET ROLE service_role');
  for (const [i, user] of [newUser, promoteFirst].entries()) {
    assert.equal(await requiresPayment(user), false);
    await freeInsert('unlimited-plain-' + i, user);
    await badgeInsert('unlimited-badge-' + i, user);
    await freeInsert('unlimited-again-' + i, user);
  }
  await db.exec('RESET ROLE');
  for (let i = 0; i < 2; i++) {
    assert.equal(await badgeOf('unlimited-plain-' + i), false);
    assert.equal(await badgeOf('unlimited-badge-' + i), true);
    assert.equal(await followed('unlimited-again-' + i), false);
    assert.equal(await badgeOf('unlimited-again-' + i), false);
  }
  assert.equal((await db.query('SELECT * FROM shipandbattle_free_listing_claims WHERE user_id=$1', [promoteFirst])).rows.length, 0);
  console.log('PASS: no historical changes, first claim with/without badge, verified extras, $5.99 slots and optional badges after Promote.');
  console.log('PASS: shared real product mapping, atomic publication/order/email, private paid-only RPC, repeat submission, owned-domain reuse, foreign ownership denial, slug collisions and rollback.');
} finally { await db.close(); }
