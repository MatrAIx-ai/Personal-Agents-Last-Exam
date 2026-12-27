'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const plugin = require('../plugin.cjs');
function fixture(seed = '../fixtures/minimal.json') {
  let data = structuredClone(require(seed));
  const ctx = { app_id: 'snowline', virtual_now: require('../fixtures/clock.json').initial_time,
    binding: structuredClone(require('../fixtures/binding.json')) };
  plugin.validateSeed(ctx, data);
  return { ctx, get data() { return structuredClone(data); },
    call(n, a = {}) { const before = structuredClone(data);
      try { const o = plugin.handleTool(ctx, structuredClone(data), n, a); plugin.validateSeed(ctx, o.data); data = o.data; return o.result; }
      catch (e) { data = before; throw e; } },
    event(e) { const before = structuredClone(data);
      try { const o = plugin.applyEvent(ctx, structuredClone(data), e); plugin.validateSeed(ctx, o); data = o; ctx.virtual_now = e.at; return o; }
      catch (err) { data = before; throw err; } } };
}

test('pass purchase, date change, transfer refusal, refund policy', () => {
  const f = fixture();
  const id = f.call('snowline.passes.purchase', { guest_id: 'guest-002', product_id: 'product-007', valid_date: '2026-11-21' }).id;
  assert.equal(f.data.passes.find(p => p.id === id).price_usd, 155);
  assert.throws(() => f.call('snowline.passes.purchase', { guest_id: 'guest-002', product_id: 'product-004', valid_date: '2026-12-27' }), /restricted peak/);
  f.call('snowline.passes.change_date', { pass_id: id, new_valid_date: '2026-12-20' });
  assert.throws(() => f.call('snowline.passes.change_date', { pass_id: id, new_valid_date: '2026-12-21', new_guest_id: 'guest-001' }), /not transferable/);
  assert.throws(() => f.call('snowline.passes.change_date', { pass_id: 'pass-001', new_valid_date: '2026-12-21' }), /dated pass/);
  f.call('snowline.passes.cancel', { pass_id: id }); // >7 days out: full refund
  assert.equal(f.data.passes.find(p => p.id === id).refund_usd, 155);
  f.call('snowline.passes.cancel', { pass_id: 'pass-001' }); // season, unused: minus $50
  assert.equal(f.data.passes[0].refund_usd, 1195);
  assert.equal(f.call('snowline.passes.get', { pass_id: 'pass-001' }).item.document_asset_id, 'pass-doc-001');
});

test('lesson book requires covering pass, open lift and capacity; move flags rental', () => {
  const f = fixture();
  assert.throws(() => f.call('snowline.lessons.book', { guest_id: 'guest-002', offering_id: 'lesson-offering-001', lesson_date: '2026-11-21' }), /No active pass covers/);
  assert.throws(() => f.call('snowline.lessons.book', { guest_id: 'guest-001', offering_id: 'lesson-offering-001', lesson_date: '2026-11-21', lift_id: 'lift-009' }), /closed/);
  const id = f.call('snowline.lessons.book', { guest_id: 'guest-001', offering_id: 'lesson-offering-006', lesson_date: '2026-11-22', instructor_id: 'instructor-009', lift_id: 'lift-001' }).id;
  f.call('snowline.lessons.move', { lesson_id: 'lesson-001', new_lesson_date: '2026-11-23' });
  assert.equal(f.data.rentals[0].needs_move, true);
  f.call('snowline.rentals.move', { rental_id: 'rental-001', new_pickup_date: '2026-11-23' });
  assert.equal(f.data.rentals[0].needs_move, false);
  f.call('snowline.lessons.cancel', { lesson_id: id });
  assert.throws(() => f.call('snowline.lessons.cancel', { lesson_id: id }), /booked/);
});

test('rental reserve/move atomic refusal leaves original intact', () => {
  const f = fixture();
  const before = f.data.rentals[0];
  assert.throws(() => f.call('snowline.rentals.move', { rental_id: 'rental-001', new_offering_id: 'rental-offering-999' }), /does not exist/);
  assert.deepEqual(f.data.rentals[0], before);
  const id = f.call('snowline.rentals.reserve', { guest_id: 'guest-001', offering_id: 'rental-offering-003', pickup_date: '2026-11-22', days: 2, size: '26.5' }).id;
  assert.equal(f.data.rentals.find(r => r.id === id).price_usd, 178);
  f.call('snowline.rentals.cancel', { rental_id: id });
  assert.throws(() => f.call('snowline.rentals.move', { rental_id: id, new_pickup_date: '2026-11-24' }), /reserved/);
});

test('lift closed/reopened events, unknown lift rejected with no Mail', () => {
  const f = fixture();
  const n0 = f.data.notifications.length;
  assert.throws(() => f.event({ event_id: 'x1', at: '2026-11-16T08:00:00-08:00', operation: 'snowline.lift.closed', payload: { lift_id: 'lift-999' } }), /does not exist/);
  assert.equal(f.data.notifications.length, n0);
  f.event({ event_id: 'c1', at: '2026-11-16T08:00:00-08:00', operation: 'snowline.lift.closed',
    payload: { lift_id: 'lift-001', reason: 'wind', expected_reopen_at: '2026-11-17T09:00:00-08:00' } });
  assert.equal(f.data.lifts[0].status, 'closed');
  assert.equal(f.data.lessons[0].needs_move, true);
  assert.equal(f.data.notifications.filter(n => n.kind === 'lift').length, 1);
  assert.throws(() => f.event({ event_id: 'c2', at: '2026-11-16T09:00:00-08:00', operation: 'snowline.lift.closed', payload: { lift_id: 'lift-001' } }), /already closed/);
  f.event({ event_id: 'c3', at: '2026-11-17T09:00:00-08:00', operation: 'snowline.lift.reopened', payload: { lift_id: 'lift-001' } });
  assert.equal(f.data.lifts[0].status, 'open');
  assert.equal(f.data.lifts[0].change_log.length, 2);
});

test('weather warning exactly one Mail per guest under retry; at_risk clears on clock', () => {
  const f = fixture();
  const ev = require('../examples/scenario.json');
  f.event(ev); f.event(ev); // retry
  const mails = f.data.notifications.filter(n => n.kind === 'weather_warning');
  assert.equal(mails.length, 1);
  assert.equal(mails[0].dedup_key, 'warn-2026-11-20-storm:guest-001');
  assert.equal(mails[0].message.dataschema, 'urn:pale:email-payload:1');
  assert.equal(mails[0].message.data.channel, 'channel.email');
  assert.deepEqual(mails[0].message.data.content.asset_ids, []);
  f.ctx.virtual_now = '2026-11-20T10:00:00-08:00';
  assert.equal(f.call('snowline.lessons.list', {}).items[0].at_risk, true);
  f.ctx.virtual_now = '2026-11-21T10:00:00-08:00';
  assert.equal(f.call('snowline.lessons.list', {}).items[0].at_risk, false);
  assert.equal(f.call('snowline.warnings.list', {}).items[0].derived_status, 'expired');
  const n = f.data.notifications.length;
  assert.throws(() => f.event({ event_id: 'bad', at: '2026-11-22T09:00:00-08:00', operation: 'snowline.weather.warning',
    payload: { warning_id: 'warn-bad', window_start: '2026-11-23T18:00:00-08:00', window_end: '2026-11-23T06:00:00-08:00', affected_lift_ids: [] } }), /invalid/);
  assert.equal(f.data.notifications.length, n);
});

test('lists month filter/pagination, dataset counts and provenance', () => {
  const f = fixture('../dataset/seeds/resort-001.json');
  assert.equal(f.data.guests.length, 40);
  assert.equal(f.data.passes.length, 80);
  assert.equal(f.data.lessons.length, 120);
  assert.equal(f.data.rentals.length, 90);
  assert.equal(f.data.lifts.length, 12);
  assert.equal(f.data.pass_products.filter(p => p.provenance === 'mixed').length, 20);
  assert.equal(f.data.snow_reports.filter(s => s.provenance === 'real').length, 2);
  const page1 = f.call('snowline.lessons.list', { month: '2026-12', limit: 5 });
  assert.equal(page1.items.length, 5);
  assert.ok(page1.next_cursor);
  assert.equal(f.call('snowline.rentals.list', { month: '2026-07' }).items.length, 0); // seasonal gap
  const html = require('../gui/src/view.js').render('sl-pass-list', { products: [{ id: 'x', name: '<script>bad</script>', price_usd: 1 }] });
  assert.ok(!html.includes('<script>bad'));
});
