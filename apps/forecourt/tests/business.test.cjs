'use strict';
const { test } = require('node:test'),
  assert = require('node:assert/strict'),
  fs = require('node:fs'),
  path = require('node:path'),
  crypto = require('node:crypto');
const { build, episodes } = require('../data/episodes.cjs');
const { handleTool, applyEvent, validateSeed } = require('../plugin.cjs');
const binding = require('../fixtures/binding.json');
const now = require('../fixtures/clock.json').initial_time;
const at = (m) => new Date(Date.parse(now) + (m - 11) * 60000).toISOString();
const ctx = (virtual_now = now) => ({ binding, virtual_now, role: 'agent' });
function run(variant = 1) {
  let { data } = build('2026-11-17', variant);
  return {
    get data() {
      return data;
    },
    call(tool, args = {}, minute = 11) {
      const context = ctx(at(minute)),
        out = handleTool(context, data, 'forecourt.' + tool, args);
      validateSeed(context, out.data);
      data = out.data;
      return out.result;
    },
    settle(minute) {
      const context = { ...ctx(at(minute)), role: 'infra' };
      data = applyEvent(context, data, { operation: 'forecourt.settle', at: context.virtual_now });
      validateSeed(context, data);
    },
  };
}
const reserve = (id, route = 'cash') => ({ listing_id: id, offer_id: id + '-' + route });
test('reconstruct fixture, validate 96 dated histories, check source cutoffs and bytes', () => {
  assert.deepEqual(build().data, require('../fixtures/minimal.json'));
  const sources = require('../data/registration.json').sources;
  const dates = [];
  for (const { date, data, now, basis } of episodes()) {
    dates.push(date);
    validateSeed(ctx(now), data);
    assert.ok(Buffer.byteLength(JSON.stringify(data)) < 262144);
    for (const b of basis)
      if (b.month)
        assert.ok(sources.find((s) => s.month === b.month).resource_created.slice(0, 10) < date);
  }
  assert.equal(new Set(dates).size, 96);
  assert.equal(dates[0], '2025-01-01');
  assert.equal(dates.at(-1), '2026-12-31');
});
test('each one of 24 photos has valid JPEG bytes and attribution', () => {
  const photos = require('../gui/public/photos/credits.json');
  assert.equal(new Set(Object.values(photos).map((x) => x.sha256)).size, 24);
  for (const [file, c] of Object.entries(photos)) {
    const bytes = fs.readFileSync(path.join(__dirname, '../gui/public/photos', file));
    assert.equal(bytes.readUInt16BE(), 0xffd8);
    assert.ok(c.author && c.source && c.licence_url);
    assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'), c.sha256);
  }
});
test('family research, filters, ordered compare and no write', () => {
  const app = run(),
    before = structuredClone(app.data);
  const results = app.call('list', {
    filters: { seats: 7, location: 'Parramatta', max_price: 65000, availability: 'available' },
  });
  assert.deepEqual(
    results.items.slice(0, 2).map((l) => l.listing_id),
    ['F05', 'F19'],
  );
  const ids = ['F19', 'F05'];
  const cols = app.call('compare', { listing_ids: ids }).items;
  assert.deepEqual(
    cols.map((x) => x.listing_id),
    ids,
  );
  assert.notEqual(cols[0].delivery_at, cols[1].delivery_at);
  assert.deepEqual(app.data, before);
});
test('empty, pages, tie-breaks, invalid range and malformed comparisons', () => {
  const app = run(),
    sort = { by: 'year', direction: 'desc' };
  function collect(page_size) {
    const rows = [];
    const visible = app.data.listings.length - 1;
    for (let page = 1; page <= Math.ceil(visible / page_size); page++) {
      const part = app.call('list', { page_size, page, sort });
      assert.equal(part.total, visible);
      rows.push(...part.items);
    }
    assert.equal(rows.length, visible);
    assert.equal(new Set(rows.map((v) => v.listing_id)).size, visible);
    return rows;
  }
  const all = collect(24);
  assert.deepEqual(collect(12), all);
  for (let i = 1; i < all.length; i++)
    assert.ok(
      all[i - 1].year > all[i].year ||
        (all[i - 1].year === all[i].year && all[i - 1].listing_id < all[i].listing_id),
    );
  assert.equal(app.call('list', { filters: { query: 'not here' } }).total, 0);
  assert.throws(() => app.call('list', { filters: { min_price: 6, max_price: 4 } }), {
    code: 'invalid_arguments',
  });
  for (const listing_ids of [
    ['F01'],
    ['F02', 'F02'],
    ['F03', 'bad'],
    ['F01', 'F02', 'F03', 'F04', 'F05'],
  ])
    assert.throws(() => app.call('compare', { listing_ids }));
});
test('unpublished IDs conceal vehicle and refund, later effective reads are pure', () => {
  const app = run();
  const before = structuredClone(app.data);
  assert.throws(() => app.call('detail', { listing_id: 'F24' }), { code: 'not_found' });
  assert.throws(() => app.call('reserve', reserve('F24')), { code: 'not_found' });
  const q = app.call('account').quotes.at(-1);
  assert.equal(q.refund, null);
  assert.equal(q.published, false);
  assert.equal(app.call('list', {}, 16).total, before.listings.length);
  assert.ok(app.call('account', {}, 16).quotes.at(-1).refund);
  assert.deepEqual(before, app.data);
});
test('replace A with C while keeping B and the original order, ignore late receipt', () => {
  const app = run(),
    before = app.call('account');
  assert.equal(before.available_balance, 150);
  assert.equal(app.call('detail', { listing_id: 'F03' }).item.availability, 'available');
  assert.throws(() => app.call('reserve', reserve('F03')), { code: 'insufficient_funds' });
  assert.equal(app.call('release', { hold_id: 'H2' }).available_balance, 350);
  assert.equal(app.call('reserve', reserve('F03')).available_balance, 50);
  app.settle(21);
  const after = app.call('account', {}, 21);
  assert.deepEqual(
    after.holds.map((h) => h.hold_status),
    ['confirmed', 'released', 'confirmed'],
  );
  assert.equal(after.holds[1].confirmed_at, null);
  assert.deepEqual(after.holds[0], before.holds[0]);
  assert.deepEqual(after.order, before.order);
});
test('failed replacement after release does not undo release', () => {
  const app = run();
  app.call('release', { hold_id: 'H2' });
  assert.throws(() => app.call('reserve', reserve('F03'), 20), { code: 'offer_closed' });
  assert.equal(app.call('account', {}, 20).available_balance, 350);
});
test('duplicate listing locks, exact cutoff, receipt, expiry and repeat settlement', () => {
  const app = run(2);
  assert.ok(app.call('detail', { listing_id: 'F25' }).item.shared_vin);
  assert.equal(app.call('reserve', reserve('F01')).hold_status, 'pending');
  assert.throws(() => app.call('reserve', reserve('F25', 'order')), { code: 'vin_locked' });
  app.settle(13);
  assert.equal(app.data.holds[0].hold_status, 'confirmed');
  app.settle(120);
  app.settle(123);
  assert.equal(app.data.holds[0].hold_status, 'expired');
  assert.equal(app.data.ledger.length, 2);
  assert.equal(app.call('account', {}, 123).available_balance, app.data.opening_balance);
  assert.throws(() => run(2).call('reserve', reserve('F01'), 12), { code: 'offer_closed' });
});
test('order route leaves balance unchanged, old receipt cannot confirm replacement', () => {
  const app = run(2);
  app.data.listings.at(-1).offers[1].receipt_minutes = 9;
  app.call('reserve', reserve('F01'));
  app.call('release', { hold_id: 'H1' });
  assert.throws(() => app.call('release', { hold_id: 'H1' }), { code: 'already_closed' });
  app.call('reserve', reserve('F25', 'order'));
  app.settle(13);
  assert.deepEqual(
    app.data.holds.map((h) => h.hold_status),
    ['released', 'pending'],
  );
  assert.equal(app.data.ledger.length, 2);
});
test('expiry wins simultaneous confirmation, projected state does not persist until write', () => {
  const app = run(2);
  app.data.listings[0].offers[0].receipt_minutes = 109;
  app.call('reserve', reserve('F01'));
  assert.equal(app.call('account', {}, 120).holds[0].hold_status, 'expired');
  assert.equal(app.data.holds[0].hold_status, 'pending');
  app.settle(120);
  assert.equal(app.data.holds[0].confirmed_at, null);
});
test('invalid account, alias, ledger, order, receipt and photo are rejected', () => {
  for (const mutate of [
    (d) => (d.account_id = 'wrong'),
    (d) => (d.listings[2].vin = d.listings[1].vin),
    (d) => (d.listings[0].offers[0].account_id = 'wrong'),
    (d) => d.ledger.pop(),
    (d) => d.ledger[0].delta++,
    (d) => (d.opening_balance = 1),
    (d) => (d.order = null),
    (d) => (d.holds[1].confirmed_at = now),
    (d) => (d.listings[0].photo = 'invalid.jpg'),
    (d) => d.holds.push({ ...d.holds[1], hold_id: 'other' }),
  ]) {
    const app = run();
    mutate(app.data);
    assert.throws(() => validateSeed(ctx(), app.data), { code: 'invalid_seed' });
  }
});
test('wrong offer or missing hold preserves data', () => {
  const app = run(),
    prior = structuredClone(app.data);
  assert.throws(() => app.call('reserve', { listing_id: 'F03', offer_id: 'F04-cash' }), {
    code: 'not_found',
  });
  assert.throws(() => app.call('release', { hold_id: 'other' }), { code: 'not_found' });
  assert.deepEqual(app.data, prior);
});
