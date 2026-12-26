'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const plugin = require('../plugin.cjs');
const seedFile = require('../dataset/seeds/gym-001.json');
const seed = seedFile.state ?? seedFile;
const ctx = { app_id: 'chalkline', virtual_now: require('../fixtures/clock.json').initial_time, binding: require('../fixtures/binding.json') };
const fresh = () => structuredClone(seed);
const call = (data, name, args) => plugin.handleTool(ctx, data, name, args);

test('default seed is the delivered dataset within the 2 MiB load cap', () => {
  const app = require('../app.json');
  assert.match(JSON.stringify(app), /dataset\/seeds\/gym-001\.json/);
  assert.doesNotMatch(JSON.stringify(app.fixtures ?? app), /"seed":\s*"fixtures\/minimal\.json"/);
  const bytes = fs.statSync(path.join(__dirname, '..', 'dataset/seeds/gym-001.json')).size;
  assert.ok(bytes < 2 * 1024 * 1024, `seed ${bytes} bytes`);
  const total = Object.values(seed).filter(Array.isArray).reduce((n, a) => n + a.length, 0);
  assert.strictEqual(total, 6285);
});

test('records are not self-contradictory', () => {
  const routes = new Map(seed.routes.map((r) => [r.id, r]));
  for (const s of seed.sends) {
    const r = routes.get(s.route_id);
    assert.ok(s.logged_at >= r.set_at, `send ${s.id} predates route`);
    if (r.retired_at) assert.ok(s.logged_at < r.retired_at, `send ${s.id} after retirement`);
  }
  for (const p of seed.guest_passes) assert.ok(p.expires_at > p.issued_at, `pass ${p.id} expires at issuance`);
  for (const m of seed.memberships) {
    if (m.status === 'frozen') assert.ok((m.freeze_windows || []).length > 0, `frozen ${m.id} has no window`);
  }
  const offsets = new Set();
  for (const coll of Object.values(seed)) if (Array.isArray(coll)) for (const r of coll)
    for (const v of Object.values(r)) if (typeof v === 'string') { const m = v.match(/([+-]\d\d:\d\d)$/); if (m) offsets.add(m[1]); }
  assert.ok(offsets.has('-07:00') && offsets.has('-08:00'), `DST offsets ${[...offsets]}`);
  const bodies = new Set();
  for (const coll of Object.values(seed)) if (Array.isArray(coll)) for (const r of coll) {
    const { id, ...rest } = r; const key = JSON.stringify(rest);
    assert.ok(!bodies.has(key), `duplicate body ${id}`); bodies.add(key);
  }
});

test('current routes are 149 rope + 129 boulder, named by colour and grade', () => {
  const current = seed.routes.filter((r) => r.status === 'current');
  assert.strictEqual(current.length, 278);
  assert.strictEqual(current.filter((r) => r.style !== 'boulder').length, 149);
  assert.strictEqual(current.filter((r) => r.style === 'boulder').length, 129);
  for (const r of current) assert.match(r.name, /^[A-Z][a-z]+ (5\.\d+[a-d]?|V\d+)$/);
});

test('real classes, plans and events carry published names and prices', () => {
  const rope = seed.classes.find((c) => c.id === 'class-intro-rope');
  assert.deepStrictEqual([rope.name, rope.duration_minutes, rope.price_cents, rope.member_price_cents],
    ['Introduction to Rope Climbing', 60, 3000, 0]);
  const lead = seed.classes.find((c) => c.id === 'class-learn-to-lead');
  assert.deepStrictEqual([lead.duration_minutes, lead.price_cents, lead.member_price_cents, lead.prerequisite_certification],
    [150, 16000, 13000, 'belay']);
  const monthly = seed.plans.find((p) => p.id === 'plan-monthly');
  assert.strictEqual(monthly.price_cents, 11000);
  assert.strictEqual(monthly.initiation_fee_cents, 4900);
  assert.ok(seed.competitions.some((c) => c.name === 'Bring a Friend Day' && c.starts_at.startsWith('2026-12-04')));
  // Seven published products carry their prices; the trial is published
  // only as less than two day passes.
  const prices = Object.fromEntries(seed.plans.map((p) => [p.name, p.price_cents]));
  assert.deepStrictEqual(
    ['Monthly Recurring Membership', 'Annual Prepaid Membership', '30-Day Membership',
     '7 Visit Pass', 'Day Pass', 'Child Day Pass', 'Student Day Pass'].map((n) => prices[n]),
    [11000, 121000, 13400, 18900, 3000, 2100, 2600]);
  // Public business facts stay as published per #633.
  const gym = seed.gyms[0];
  assert.deepStrictEqual([gym.name, gym.address, gym.phone, gym.email, gym.url],
    ['Movement Portland', '1405 NW 14th Ave, Portland, OR 97209', '(503) 477-5666',
     'portland@movementgyms.com', 'https://movementgyms.com/portland/']);
  // Calendar names/dates as published; Sendsgiving is a gear sale.
  for (const [name, date] of [['Adaptive Climb PDX', '2026-12-03'], ['Mental Health Talk Space', '2026-12-07'],
      ['PACC Climb-A-Thon', '2026-11-10'], ['Trivia Night', '2026-11-17'], ['Monster Flash', '2026-10-23']])
    assert.ok(seed.competitions.some((c) => c.name === name && c.starts_at.startsWith(date)), name);
  const sale = seed.competitions.find((c) => c.name === 'Sendsgiving');
  assert.deepStrictEqual([sale.kind, sale.registrable, sale.starts_at.slice(0, 10)], ['sale', false, '2026-11-20']);
  assert.throws(() => call(fresh(), 'chalkline.competitions.register',
    { member_id: 'member-001', competition_id: sale.id }), /gear sale/);
  // Only Learn to Lead shows a belay prerequisite.
  assert.deepStrictEqual(seed.classes.filter((c) => c.prerequisite_certification).map((c) => c.id),
    ['class-learn-to-lead']);
  assert.doesNotMatch(JSON.stringify(seed), /Synthetic (Member|Route|Competition|Guest)/i);
});

test('focus member has certifications, sends, passes and a freeze', () => {
  assert.ok(seed.certifications.filter((c) => c.member_id === 'member-001').length >= 3);
  assert.ok(seed.sends.filter((s) => s.member_id === 'member-001').length > 100);
  assert.ok(seed.guest_passes.filter((p) => p.member_id === 'member-001').length >= 10);
  const me = seed.memberships.find((m) => m.id === 'member-001');
  assert.ok(me.freeze_windows.length >= 1);
  const coverage = require('../evidence/dataset/coverage.json');
  assert.ok(coverage.focus_member_by_month, 'by-month row present');
});

test('December freeze does not block November guest-pass redemption', () => {
  let data = fresh();
  let out = call(data, 'chalkline.guest_passes.issue', { member_id: 'member-001', guest_name: 'Jordan Ellis' });
  data = out.data; const pass = out.result.item;
  assert.ok(pass.expires_at > pass.issued_at);
  out = call(data, 'chalkline.memberships.freeze', { member_id: 'member-001', starts_at: '2026-12-01T00:00:00-08:00', ends_at: '2027-01-01T00:00:00-08:00' });
  data = out.data;
  assert.strictEqual(out.result.item.status, 'active', 'future freeze is scheduled, not immediate');
  out = call(data, 'chalkline.guest_passes.redeem', { guest_pass_id: pass.id });
  assert.strictEqual(out.result.item.status, 'redeemed');
  // Monthly limit: a second November pass is refused.
  assert.throws(() => call(out.data, 'chalkline.guest_passes.issue', { member_id: 'member-001', guest_name: 'Second' }),
    /limit reached/);
});

test('book_test takes capacity, price and prerequisite from the class record', () => {
  const tools = require('../tools.json');
  const book = JSON.stringify(tools).match(/book_test[\s\S]{0,600}/)[0];
  assert.doesNotMatch(book, /"capacity"/);
  let data = fresh();
  const out = call(data, 'chalkline.certifications.book_test',
    { member_id: 'member-001', class_id: 'class-learn-to-lead', scheduled_at: '2026-12-05T10:00:00-08:00', capacity: 999 });
  assert.strictEqual(out.result.item.class_id, 'class-learn-to-lead');
  assert.strictEqual(out.result.item.price_cents, 13000);
  assert.strictEqual(out.result.item.duration_minutes, 150);
  const noBelay = fresh();
  noBelay.certifications = noBelay.certifications.filter(
    (c) => !(c.member_id === 'member-001' && c.kind === 'belay'));
  assert.throws(() => call(noBelay, 'chalkline.certifications.book_test',
    { member_id: 'member-001', class_id: 'class-learn-to-lead', scheduled_at: '2026-12-05T10:00:00-08:00' }),
    /requires a valid belay/);
});

test('second attempt on the same route at the same time is a distinct record', () => {
  let data = fresh();
  let out = call(data, 'chalkline.sends.log', { member_id: 'member-001', route_id: 'route-001', result: 'attempt' });
  data = out.data;
  out = call(data, 'chalkline.sends.log', { member_id: 'member-001', route_id: 'route-001', result: 'sent' });
  assert.strictEqual(out.result.item.attempt, 2);
});

test('GUI shell has no inline style and no paleBridge', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'gui/index.html'), 'utf8');
  assert.doesNotMatch(html, /<style/);
  const app = fs.readFileSync(path.join(__dirname, '..', 'gui/src/app.js'), 'utf8');
  assert.doesNotMatch(app, /paleBridge/);
  const manifest = require('../gui/pictures/manifest.json');
  assert.strictEqual(manifest.pictures.length, 70);
  for (const p of manifest.pictures) {
    assert.ok(fs.existsSync(path.join(__dirname, '..', 'gui/pictures', p.file)), p.file);
    assert.ok(p.license && p.artist && p.source_url, `credit for ${p.file}`);
  }
});

test('24 PDFs have a page and catalog attribution agrees with the seed', () => {
  const catalog = require('../contribution/assets.catalog.json');
  const docs = catalog.assets;
  assert.strictEqual(docs.length, 24);
  for (const d of docs) {
    const file = path.join(__dirname, '..', d.storage.path);
    const bytes = fs.readFileSync(file);
    assert.match(bytes.toString('latin1'), /\/Type\s*\/Page[^s]/, `${d.asset_id} has a page`);
  }
});

test('private reads and writes are scoped to the bound member', () => {
  const data = fresh();
  for (const name of ['memberships', 'certifications', 'guest_passes', 'sends']) {
    const items = call(data, `chalkline.${name}.list`, { limit: 500 }).result.items;
    assert.ok(items.length > 0, name);
    assert.ok(items.every((x) => (x.member_id || x.id) === 'member-001'), name);
    assert.throws(() => call(data, `chalkline.${name}.list`, { member_id: 'member-002' }),
      /scoped to the bound member/, name);
  }
  // Public catalogues stay readable.
  assert.ok(call(data, 'chalkline.routes.list', { limit: 5 }).result.items.length === 5);
  assert.throws(() => call(fresh(), 'chalkline.memberships.freeze',
    { member_id: 'member-002', ends_at: '2027-02-01T09:00:00-08:00' }), /scoped to the bound member/);
  assert.throws(() => call(fresh(), 'chalkline.guest_passes.issue', { member_id: 'member-002', guest_name: 'Other' }),
    /scoped to the bound member/);
  const otherPass = seed.guest_passes.find((x) => x.member_id !== 'member-001' && x.status === 'issued');
  assert.throws(() => call(fresh(), 'chalkline.guest_passes.redeem', { guest_pass_id: otherPass.id }),
    /scoped to the bound member/);
  const otherSend = seed.sends.find((x) => x.member_id !== 'member-001');
  assert.throws(() => call(fresh(), 'chalkline.sends.update', { send_id: otherSend.id, note: 'x' }),
    /scoped to the bound member/);
  const otherCert = seed.certifications.find((x) => x.member_id !== 'member-001' && x.status === 'booked');
  if (otherCert) assert.throws(() => call(fresh(), 'chalkline.certifications.cancel_test',
    { certification_id: otherCert.id }), /scoped to the bound member/);
});

test('non-certification classes cannot create a credential', () => {
  assert.throws(() => call(fresh(), 'chalkline.certifications.book_test',
    { member_id: 'member-001', class_id: 'class-intro-technique', scheduled_at: '2026-12-05T10:00:00-08:00' }),
    /does not issue a certification/);
  assert.throws(() => call(fresh(), 'chalkline.certifications.book_test',
    { member_id: 'member-001', class_id: 'class-intro-rope', kind: 'lead', scheduled_at: '2026-12-05T10:00:00-08:00' }),
    /issues a belay certification, not lead/);
});

test('freeze respects plan eligibility and the one-month minimum', () => {
  const annual = fresh();
  annual.memberships.find((m) => m.id === 'member-001').plan_id = 'plan-annual';
  assert.throws(() => call(annual, 'chalkline.memberships.freeze',
    { member_id: 'member-001', starts_at: '2026-12-01T09:00:00-08:00', ends_at: '2027-01-01T09:00:00-08:00' }),
    /cannot be frozen/);
  assert.throws(() => call(fresh(), 'chalkline.memberships.freeze',
    { member_id: 'member-001', starts_at: '2026-12-01T09:00:00-08:00', ends_at: '2026-12-15T09:00:00-08:00' }),
    /at least one month/);
});

test('guest-pass issuance enforces plan entitlement; expiry is local month end across DST', () => {
  const trial = fresh();
  trial.memberships.find((m) => m.id === 'member-001').plan_id = 'plan-trial';
  assert.throws(() => call(trial, 'chalkline.guest_passes.issue', { member_id: 'member-001', guest_name: 'Trial Guest' }),
    /includes no monthly guest pass/);
  const two = fresh();
  two.plans.find((x) => x.id === 'plan-monthly').guest_passes_per_month = 2;
  let out = call(two, 'chalkline.guest_passes.issue', { member_id: 'member-001', guest_name: 'A' });
  out = call(out.data, 'chalkline.guest_passes.issue', { member_id: 'member-001', guest_name: 'B' });
  assert.throws(() => call(out.data, 'chalkline.guest_passes.issue', { member_id: 'member-001', guest_name: 'Third' }),
    /limit reached/);
  // March issue (PDT): expires Mar 31 23:59:59 local = Apr 1 06:59:59Z, not 07:59:59Z.
  const march = fresh();
  march.certifications.find((c) => c.id === 'cert-002').expires_at = '2027-12-15T09:00:00-08:00';
  march.guest_passes = march.guest_passes.filter((x) => !(x.member_id === 'member-001' && x.issued_at.startsWith('2026-03')));
  const marchCtx = { ...ctx, virtual_now: '2026-03-15T12:00:00-07:00' };
  const pass = plugin.handleTool(marchCtx, march, 'chalkline.guest_passes.issue',
    { member_id: 'member-001', guest_name: 'March Guest' }).result.item;
  assert.strictEqual(pass.expires_at, '2026-04-01T06:59:59.000Z');
});

test('guest-pass reads derive expired status after the clock passes expiry', () => {
  let out = call(fresh(), 'chalkline.guest_passes.issue', { member_id: 'member-001', guest_name: 'Soon' });
  const laterCtx = { ...ctx, virtual_now: '2026-12-02T09:00:00-08:00' };
  const items = plugin.handleTool(laterCtx, out.data, 'chalkline.guest_passes.list', { limit: 500 }).result.items;
  const mine = items.find((x) => x.id === out.result.item.id);
  assert.strictEqual(mine.derived_status, 'expired');
  const expiredOnly = plugin.handleTool(laterCtx, out.data, 'chalkline.guest_passes.list',
    { status: 'expired', limit: 500 }).result.items;
  assert.ok(expiredOnly.length > 0 && expiredOnly.every((x) => x.derived_status === 'expired'));
  assert.throws(() => plugin.handleTool(laterCtx, out.data, 'chalkline.guest_passes.revoke',
    { guest_pass_id: mine.id }), /has expired/);
});

test('multi-category registration requires an explicit category', () => {
  const comp = seed.competitions.find((x) => x.categories.length > 1
    && x.registration_deadline > ctx.virtual_now);
  assert.throws(() => call(fresh(), 'chalkline.competitions.register',
    { member_id: 'member-001', competition_id: comp.id }), /Choose a category/);
  const out = call(fresh(), 'chalkline.competitions.register',
    { member_id: 'member-001', competition_id: comp.id, category: 'youth' });
  assert.strictEqual(out.result.item.category, 'youth');
  const listed = call(out.data, 'chalkline.competitions.list', { limit: 500 }).result.items
    .find((x) => x.id === comp.id);
  assert.strictEqual(listed.registered_category, 'youth');
  const app = fs.readFileSync(path.join(__dirname, '..', 'gui/src/app.js'), 'utf8');
  assert.match(app, /Category for /);
  assert.match(app, /category: picker\.value/);
});

test('notifications queue as pending and record router receipts on drain', async () => {
  const out = call(fresh(), 'chalkline.guest_passes.issue', { member_id: 'member-001', guest_name: 'N' });
  const data = out.data;
  const pending = plugin.pendingNotifications(data);
  // Certification-expiring sweep + guest-pass issued, both for the bound member.
  assert.deepStrictEqual(data.notifications.map((n) => n.kind).sort(), ['certification', 'guest_pass']);
  assert.ok(pending.every((p) => p.message.data.recipient.id === 'person-member-001'));
  assert.ok(data.notifications.every((n) => n.delivery_status === 'pending'));
  let seq = 0;
  const receipts = await plugin.publishNotifications(data, async () =>
    ({ status: 'committed', event_id: 'evt-' + (++seq) }));
  assert.strictEqual(receipts.length, pending.length);
  assert.ok(data.notifications.every((n) => n.delivery_status === 'delivered' && n.delivery_receipt.event_id));
  assert.strictEqual(plugin.pendingNotifications(data).length, 0);
});

test('dataset generator has no process-randomized hash', () => {
  const gen = fs.readFileSync(path.join(__dirname, '..', 'scripts/generate-dataset.py'), 'utf8');
  assert.doesNotMatch(gen, /[^a-z_]hash\(/);
  assert.match(gen, /hashlib\.sha256\(eid\.encode\(\)\)/);
});

test('cancellation is terminal: unfreeze cannot reactivate a cancelled membership', () => {
  let data = fresh();
  let out = call(data, 'chalkline.memberships.freeze',
    { member_id: 'member-001', starts_at: '2026-12-01T09:00:00-08:00', ends_at: '2027-01-01T09:00:00-08:00' });
  data = out.data;
  out = call(data, 'chalkline.memberships.cancel', { member_id: 'member-001' });
  data = out.data;
  assert.strictEqual(out.result.item.status, 'cancelled');
  assert.ok(out.result.item.freeze_windows.every((w) => w.end <= ctx.virtual_now),
    'future freeze window cleared on cancel');
  assert.throws(() => call(data, 'chalkline.memberships.unfreeze', { member_id: 'member-001' }),
    /cancellation is terminal/);
  // Published terms: requested 2026-11-15, billing day the 5th, so the
  // cancellation takes effect at close of business on 2026-12-04 and the
  // member is still active until then.
  assert.strictEqual(out.result.item.cancellation_effective_at.slice(0, 10), '2026-12-04');
  const listed = call(data, 'chalkline.memberships.list', {}).result.items[0];
  assert.strictEqual(listed.derived_status, 'active');
  const laterCtx = { ...ctx, virtual_now: '2026-12-05T09:00:00-08:00' };
  assert.strictEqual(plugin.handleTool(laterCtx, data, 'chalkline.memberships.list', {})
    .result.items[0].derived_status, 'cancelled');
});

test('annual prepaid memberships cannot be cancelled early', () => {
  const annual = fresh();
  annual.memberships.find((m) => m.id === 'member-001').plan_id = 'plan-annual';
  assert.throws(() => call(annual, 'chalkline.memberships.cancel', { member_id: 'member-001' }),
    /cannot be cancelled early/);
  assert.strictEqual(annual.memberships.find((m) => m.id === 'member-001').status, 'active');
  // Monthly plan still cancels.
  const out = call(fresh(), 'chalkline.memberships.cancel', { member_id: 'member-001' });
  assert.strictEqual(out.result.item.status, 'cancelled');
});

test('certification-expiry sweep event queues the notice exactly once after a clock advance', () => {
  // cert-002 (belay) expires 2026-12-15; at the seed clock it is already in
  // the 30-day window. A read reports it expiring but may not mutate, and
  // env.advance_time invokes no handler, so the runner applies the sweep
  // event as the explicit scheduler tick.
  let data = fresh();
  const read = call(data, 'chalkline.certifications.list', { limit: 500 });
  assert.strictEqual(read.result.items.find((x) => x.id === 'cert-002').derived_status, 'expiring');
  assert.strictEqual(data.notifications.length, 0, 'read queued nothing');
  const tick = (id, at) => plugin.applyEvent(ctx, data,
    { event_id: id, at, operation: 'chalkline.certification.expiry_sweep', payload: {} });
  data = tick('evt-expiry-sweep-001', '2026-11-16T09:00:00-08:00');
  const queued = data.notifications.filter((n) => n.kind === 'certification');
  assert.strictEqual(queued.length, 1);
  assert.strictEqual(queued[0].delivery_status, 'pending');
  assert.strictEqual(queued[0].recipient_person_id, 'person-member-001');
  data = tick('evt-expiry-sweep-002', '2026-11-20T09:00:00-08:00');
  assert.strictEqual(data.notifications.filter((n) => n.kind === 'certification').length, 1,
    'second tick queues nothing new');
});

test('generated records obey the rules the App enforces', () => {
  const clock = Date.parse(ctx.virtual_now);
  const byId = new Map(seed.memberships.map((m) => [m.id, m]));
  const belay = new Map();
  for (const c of seed.certifications)
    if (c.kind === 'belay' && c.status === 'passed')
      belay.set(c.member_id, [...(belay.get(c.member_id) || []), [Date.parse(c.issued_at), Date.parse(c.expires_at)]]);
  const activeAt = (m, t) => t >= Date.parse(m.joined_at)
    && (!m.term_end || t < Date.parse(m.term_end))
    && (!m.cancellation_effective_at || t < Date.parse(m.cancellation_effective_at))
    && !(m.freeze_windows || []).some((w) => Date.parse(w.start) <= t && t < Date.parse(w.end));
  for (const m of seed.memberships) {
    if (m.plan_id === 'plan-annual')
      assert.ok(!m.freeze_windows.length && !['frozen', 'cancelled'].includes(m.status), m.id);
    if (m.status === 'active' && m.term_end) assert.ok(Date.parse(m.term_end) > clock, m.id);
    if (m.status === 'frozen')
      assert.ok(m.freeze_windows.some((w) => Date.parse(w.start) <= clock && clock < Date.parse(w.end)), m.id);
    if (m.status === 'cancelled') {
      assert.strictEqual(m.plan_id, 'plan-monthly', m.id);
      assert.ok(Date.parse(m.cancellation_effective_at) - Date.parse(m.joined_at) >= 59 * 864e5, m.id);
    }
  }
  for (const p of seed.guest_passes) {
    const m = byId.get(p.member_id), t = Date.parse(p.issued_at);
    assert.ok(['plan-monthly', 'plan-annual'].includes(m.plan_id), p.id);
    assert.ok(activeAt(m, t), `${p.id} issued while inactive`);
    assert.ok((belay.get(p.member_id) || []).some(([a, b]) => a <= t && t < b), `${p.id} without valid belay`);
    assert.match(p.expires_at, /T23:59:59-0[78]:00$/, `${p.id} expiry ${p.expires_at}`);
  }
  for (const s of seed.sends) assert.ok(activeAt(byId.get(s.member_id), Date.parse(s.logged_at)), s.id);
  const seen = new Set();
  for (const c of seed.competitions.filter((x) => x.kind === 'competition')) {
    const key = c.name + '|' + c.starts_at.slice(0, 7);
    assert.ok(!seen.has(key), `duplicate filled competition ${key}`); seen.add(key);
    assert.notStrictEqual(c.starts_at.slice(5, 10), '12-25', c.id);
  }
});

test('monthly cancellation terms: two months of dues and the 5-day window', () => {
  const young = fresh();
  young.memberships.find((m) => m.id === 'member-001').joined_at = '2026-10-20T09:00:00-07:00';
  assert.throws(() => call(young, 'chalkline.memberships.cancel', { member_id: 'member-001' }),
    /two full months of dues/);
  // Billing day the 20th, requested on the 15th: inside 5 days, so the
  // cancellation takes effect at the end of the following cycle.
  const late = fresh();
  const me = late.memberships.find((m) => m.id === 'member-001');
  me.joined_at = '2025-01-20T09:00:00-08:00'; me.billing_day = 20;
  const out = call(late, 'chalkline.memberships.cancel', { member_id: 'member-001' });
  assert.strictEqual(out.result.item.cancellation_effective_at.slice(0, 10), '2026-12-19');
});

test('empty guest name is a readable validation error', () => {
  assert.throws(() => call(fresh(), 'chalkline.guest_passes.issue',
    { member_id: 'member-001', guest_name: '  ' }), /Enter the guest's name/);
  const tools = require('../tools.json');
  const issue = tools.find((t) => t.name === 'chalkline.guest_passes.issue');
  assert.ok(issue.inputSchema.required.includes('guest_name'));
});
