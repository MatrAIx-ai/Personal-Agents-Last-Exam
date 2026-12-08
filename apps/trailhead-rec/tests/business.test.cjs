'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const plugin = require('../plugin.cjs');
const view = require('../gui/src/view.js');
const publisher = require('../src/publisher.cjs');

const root = path.resolve(__dirname, '..');
const baseSeed = JSON.parse(fs.readFileSync(path.join(root, 'fixtures/full-window.json'), 'utf8'));
const baseBinding = JSON.parse(fs.readFileSync(path.join(root, 'fixtures/binding.json'), 'utf8'));
const baseAssets = JSON.parse(fs.readFileSync(path.join(root, 'contribution/assets.catalog.json'), 'utf8'));

function fresh(virtual_now = '2026-11-18T12:00:00+00:00') {
  return {
    ctx: { binding: structuredClone(baseBinding), resources: structuredClone(baseAssets), virtual_now },
    data: structuredClone(baseSeed),
  };
}

test('seed validates, history starts in 2025-01+, search/emergency-contact update succeed, and pass expiry is derived on read', () => {
  const { ctx, data } = fresh();
  plugin.validateSeed(ctx, data);
  const before = JSON.stringify(data);

  const minMs = Date.parse('2025-01-01T00:00:00+00:00');
  let has2025 = false;
  for (const rec of plugin.records(data)) {
    for (const k of ['created_at', 'updated_at', 'issued_at']) {
      if (rec[k]) {
        assert.ok(Date.parse(rec[k]) >= minMs, `${rec.id}.${k} before 2025-01-01`);
        if (rec[k].startsWith('2025-')) has2025 = true;
      }
    }
  }
  assert.ok(has2025, 'Seed should include 2025 historical records');

  const search = plugin.handleTool(ctx, data, 'trailhead-rec.program.search', { category: 'aquatics', open_only: true }).result;
  assert.ok(search.items.some((p) => p.id === 'prg-lap-swim-am'));
  assert.ok(search.items.every((p) => /^\d{4,8}$/.test(p.activity_number) && p.ends_at && p.description));

  const byNum = plugin.handleTool(ctx, data, 'trailhead-rec.program.search', { query: '#95060' }).result;
  assert.equal(byNum.items.length, 1);
  assert.equal(byNum.items[0].id, 'prg-swim-l3-sat');
  assert.equal(byNum.items[0].activity_number, '95060');

  const missingCard = plugin.handleTool(ctx, data, 'trailhead-rec.program.get', { id: 'prg-pickleball-beg' }).result;
  assert.ok(missingCard.asset_warning && missingCard.asset_warning.startsWith('ASSET_MISSING:'));

  const hh = plugin.handleTool(ctx, data, 'trailhead-rec.household.get', {}).result;
  const passMap = Object.fromEntries(hh.effective_pass_statuses.map((p) => [p.id, p.effective_status]));
  assert.equal(passMap['pass-elena-lap'], 'expired');
  assert.equal(passMap['pass-marcus-gym'], 'active');
  assert.equal(JSON.stringify(data), before);

  plugin.handleTool(ctx, data, 'trailhead-rec.household.update_member', {
    person_ref: 'person-leo',
    patch: { emergency_contact: 'Marcus Vargas (555-0199)' },
  });
  assert.equal(data.members.find((m) => m.person_ref === 'person-leo').emergency_contact, 'Marcus Vargas (555-0199)');
});

test('24h waitlist offer increments enrolled_count, expires after deadline, blocks on withdrawn waiver, and waitlist.spot_opened works', () => {
  const okRun = fresh('2026-11-19T14:59:59+00:00');
  const prgBefore = okRun.data.programs.find((p) => p.id === 'prg-swim-l3-sat').enrolled_count;
  const accepted = plugin.handleTool(okRun.ctx, okRun.data, 'trailhead-rec.enrollment.accept_offer', { id: 'enr-205' }).result;
  assert.equal(accepted.fee_charged_cents, 6500);
  assert.equal(okRun.data.programs.find((p) => p.id === 'prg-swim-l3-sat').enrolled_count, prgBefore + 1);

  // waitlist.spot_opened event (exact proposal name)
  plugin.applyEvent(okRun.ctx, okRun.data, {
    event_id: 'evt-spot-1',
    at: '2026-11-19T15:00:00+00:00',
    operation: 'waitlist.spot_opened',
    payload: { enrollment_id: 'enr-207', offer_expires_at: '2026-11-20T15:00:00+00:00', note: 'Spot opened' },
  });
  assert.equal(okRun.data.enrollments.find((e) => e.id === 'enr-207').status, 'offer_pending');

  const lateRun = fresh('2026-11-19T15:00:01+00:00');
  assert.equal(plugin.handleTool(lateRun.ctx, lateRun.data, 'trailhead-rec.enrollment.get', { id: 'enr-205' }).result.effective_status, 'offer_expired');
  assert.throws(() => plugin.handleTool(lateRun.ctx, lateRun.data, 'trailhead-rec.enrollment.accept_offer', { id: 'enr-205' }), (e) => e.code === 'offer_expired');

  const wRun = fresh('2026-11-19T10:00:00+00:00');
  plugin.applyEvent(wRun.ctx, wRun.data, {
    event_id: 'evt-w-1', at: '2026-11-19T10:00:00+00:00', operation: 'member.waiver_status_changed',
    payload: { person_ref: 'person-leo', waiver_type: 'aquatics_allergy', status: 'withdrawn' },
  });
  assert.throws(() => plugin.handleTool(wRun.ctx, wRun.data, 'trailhead-rec.enrollment.accept_offer', { id: 'enr-205' }), (e) => e.code === 'waiver_consent_required');
});

test('enrollment.transfer, court.booking.modify, dynamic weather-closure recovery, pass depletion, and past-slot guard work', () => {
  const { ctx, data } = fresh();

  // Transfer Elena's yoga enrollment (enr-206, $50) to Pilates ($55 -> +$5 delta)
  const creditBefore = data.household_credit_cents;
  const xfer = plugin.handleTool(ctx, data, 'trailhead-rec.enrollment.transfer', {
    id: 'enr-206', target_program_id: 'prg-pilates-core', new_enrollment_id: 'enr-elena-pilates',
  }).result;
  assert.equal(xfer.fee_delta_cents, 500);
  assert.equal(data.household_credit_cents, creditBefore - 500);
  assert.equal(data.enrollments.find((e) => e.id === 'enr-206').status, 'transferred');
  assert.equal(data.enrollments.find((e) => e.id === 'enr-elena-pilates').status, 'enrolled');

  // Consume Marcus's 1-visit pass at fac-fieldhouse -> pass becomes depleted
  const passBook = plugin.handleTool(ctx, data, 'trailhead-rec.court.book', {
    id: 'bkg-pass-1', slot_id: 'crt-fh-01', person_ref: 'person-marcus', use_pass_id: 'pass-marcus-court',
  }).result;
  assert.equal(passBook.fee_charged_cents, 0);
  assert.equal(data.passes.find((p) => p.id === 'pass-marcus-court').status, 'depleted');

  // Modify confirmed court booking bkg-302 from crt-fh-02 ($28) to crt-fh-05 ($15 -> -$13 credit)
  const mod = plugin.handleTool(ctx, data, 'trailhead-rec.court.booking.modify', {
    id: 'bkg-302', new_slot_id: 'crt-fh-05',
  }).result;
  assert.equal(mod.fee_delta_cents, -1300);
  assert.equal(data.court_slots.find((s) => s.id === 'crt-fh-02').status, 'open');

  // Weather closure closes fac-pinecourts until 2026-11-21T12:00:00+00:00, then reopens cleanly for 2026-11-23 slot crt-pine-08!
  plugin.applyEvent({ binding: baseBinding, virtual_now: '2026-11-20T08:00:00+00:00' }, data, {
    event_id: 'evt-wx-1', at: '2026-11-20T08:00:00+00:00', operation: 'facility.weather_closure',
    payload: { facility_id: 'fac-pinecourts', closed_until: '2026-11-21T12:00:00+00:00', reason: 'Rain' },
  });
  const afterClosureCtx = { binding: baseBinding, virtual_now: '2026-11-22T09:00:00+00:00' };
  const reopenedBook = plugin.handleTool(afterClosureCtx, data, 'trailhead-rec.court.book', {
    id: 'bkg-reopened', slot_id: 'crt-pine-08', person_ref: 'person-marcus',
  }).result;
  assert.equal(reopenedBook.id, 'bkg-reopened');

  // Booking a past slot fails with slot_in_past
  assert.throws(
    () => plugin.handleTool(afterClosureCtx, data, 'trailhead-rec.court.book', { slot_id: 'crt-pine-02', person_ref: 'person-marcus' }),
    (e) => e.code === 'slot_in_past'
  );

  // Publisher & XSS escape
  const wire = publisher.enrollmentNotification(data.enrollments[1], {
    sourceAccount: 'acct-elena', recipient: { kind: 'person_ref', id: 'person-elena' },
  });
  assert.equal(wire.specversion, '1.0');
  const html = view.render([{ id: 'xss', title: '<script>bad()</script>' }]);
  assert.ok(!html.includes('<script>') && html.includes('&lt;script&gt;'));
});

test('assetWarning uses ctx.assets.read() without false positives, transfer blocks duplicates, modify enforces cutoff, and seed catches slot mismatch', () => {
  const { ctx, data } = fresh();

  // 1) ctx.assets.read() live path: ready returns null, unavailable returns ASSET_MISSING, not_available returns null
  const assetsCtx = {
    ...ctx,
    assets: {
      read(id) {
        if (id === 'map-missing-optional') {
          const e = new Error('missing bytes');
          e.code = 'unavailable';
          throw e;
        }
        return Buffer.from('png');
      },
    },
  };
  assert.equal(plugin.handleTool(assetsCtx, data, 'trailhead-rec.program.get', { id: 'prg-swim-l3-sat' }).result.asset_warning, null);
  assert.ok(plugin.handleTool(assetsCtx, data, 'trailhead-rec.program.get', { id: 'prg-pickleball-beg' }).result.asset_warning.startsWith('ASSET_MISSING:'));

  const unregCtx = {
    ...ctx,
    assets: {
      read() {
        const e = new Error('not registered');
        e.code = 'not_available';
        throw e;
      },
    },
  };
  assert.equal(plugin.handleTool(unregCtx, data, 'trailhead-rec.program.get', { id: 'prg-swim-l3-sat' }).result.asset_warning, null);

  // 2) enrollment.transfer blocks duplicate enrollment (Elena is already enrolled in prg-lap-swim-am via enr-2025-01)
  assert.throws(
    () => plugin.handleTool(ctx, data, 'trailhead-rec.enrollment.transfer', {
      id: 'enr-206', target_program_id: 'prg-lap-swim-am',
    }),
    (e) => e.code === 'duplicate_enrollment'
  );

  // 3) court.booking.modify past free_cancel_cutoff_at is rejected (prevents reschedule-then-cancel refund exploit)
  const lateCtx = { ...ctx, virtual_now: '2026-11-19T19:00:00+00:00' };
  assert.throws(
    () => plugin.handleTool(lateCtx, data, 'trailhead-rec.court.booking.modify', {
      id: 'bkg-302', new_slot_id: 'crt-fh-05',
    }),
    (e) => e.code === 'cancellation_window_closed'
  );

  // 4) validateSeed rejects confirmed booking pointing at an open slot
  const badSeed = structuredClone(data);
  badSeed.court_bookings[0].slot_id = 'crt-fh-01';
  assert.throws(() => plugin.validateSeed(ctx, badSeed), (e) => e.code === 'invalid_seed');
});

test('facility names come from seed, pass-paid court reschedule charges 0, and post-cutoff transfer preserves refund cap', () => {
  const { ctx, data } = fresh();

  // Facility names match seed facilities (e.g. Riverbend Aquatics Center, not hard-coded mismatch)
  const search = plugin.handleTool(ctx, data, 'trailhead-rec.program.search', { facility_id: 'fac-aquatics' }).result;
  assert.ok(search.items.length > 0 && search.items.every((p) => p.facility_name === 'Riverbend Aquatics Center'));
  const hh = plugin.handleTool(ctx, data, 'trailhead-rec.household.get', {}).result;
  assert.equal(hh.facilities.find((f) => f.id === 'fac-aquatics').name, 'Riverbend Aquatics Center');

  // Rescheduling a pass-paid court booking at the same facility charges $0 extra credit
  const creditBefore = data.household_credit_cents;
  const passBook = plugin.handleTool(ctx, data, 'trailhead-rec.court.book', {
    id: 'bkg-pass-resched', slot_id: 'crt-fh-01', person_ref: 'person-marcus', use_pass_id: 'pass-marcus-court',
  }).result;
  assert.equal(passBook.fee_charged_cents, 0);
  const resched = plugin.handleTool(ctx, data, 'trailhead-rec.court.booking.modify', {
    id: 'bkg-pass-resched', new_slot_id: 'crt-fh-05',
  }).result;
  assert.equal(resched.fee_delta_cents, 0);
  assert.equal(data.household_credit_cents, creditBefore);

  // Transferring after source full_refund_cutoff_at then withdrawing cannot recover 100% (capped at 50%)
  const srcPrg = data.programs.find((p) => p.id === 'prg-yoga-flow');
  const dstPrg = data.programs.find((p) => p.id === 'prg-pilates-core');
  // Set virtual_now past srcPrg.full_refund_cutoff_at but before srcPrg.partial_refund_cutoff_at and dstPrg.full_refund_cutoff_at
  srcPrg.full_refund_cutoff_at = '2026-11-17T00:00:00+00:00';
  srcPrg.partial_refund_cutoff_at = '2026-11-25T00:00:00+00:00';
  dstPrg.full_refund_cutoff_at = '2026-11-25T00:00:00+00:00';
  const xfer = plugin.handleTool(ctx, data, 'trailhead-rec.enrollment.transfer', {
    id: 'enr-206', target_program_id: 'prg-pilates-core', new_enrollment_id: 'enr-cap-test',
  }).result;
  const wd = plugin.handleTool(ctx, data, 'trailhead-rec.enrollment.withdraw', { id: xfer.id }).result;
  assert.equal(wd.refunded_cents, Math.floor(dstPrg.resident_fee_cents / 2));
});

test('weather closure bounds past reservations, past-season enroll is blocked, and free-window pass cancel restores visit', () => {
  const { ctx, data } = fresh('2026-11-18T12:00:00+00:00');

  // 1) Weather closure dated 2026-11-18 on fac-pinecourts must NOT credit or close historical past bookings/slots
  const creditBefore = data.household_credit_cents;
  const pastPineBookings = data.court_bookings.filter(
    (b) => b.facility_id === 'fac-pinecourts' && Date.parse(b.starts_at) < Date.parse('2026-11-18T12:00:00+00:00')
  );
  assert.ok(pastPineBookings.length > 0, 'Expected historical fac-pinecourts bookings in full-window dataset');
  plugin.applyEvent(ctx, data, {
    event_id: 'evt-wx-bound-check',
    at: '2026-11-18T12:00:00+00:00',
    operation: 'facility.weather_closure',
    payload: {
      facility_id: 'fac-pinecourts',
      closed_until: '2026-11-21T12:00:00+00:00',
      reason: 'High winds',
    },
  });
  for (const pb of pastPineBookings) {
    assert.notEqual(pb.status, 'credited_closure', `Past booking ${pb.id} (${pb.starts_at}) must not be credited by a 2026-11-18 closure`);
  }
  // Only in-window confirmed booking bkg-301 ($18) should be credited
  assert.equal(data.household_credit_cents - creditBefore, 1800);

  // 2) Enrolling in a past-season program (prg-2025-spring-tennis) at 2026-11-18 is refused
  const creditBeforeEnroll = data.household_credit_cents;
  assert.throws(
    () => plugin.handleTool(ctx, data, 'trailhead-rec.enrollment.enroll', {
      program_id: 'prg-2025-spring-tennis',
      person_ref: 'person-elena',
    }),
    (e) => e.code === 'program_closed'
  );
  assert.equal(data.household_credit_cents, creditBeforeEnroll);

  // 3) Free-window cancel of a pass-paid court booking restores the pass visit and reactivates depleted pass
  const passBefore = data.passes.find((p) => p.id === 'pass-marcus-court').remaining_visits;
  const booked = plugin.handleTool(ctx, data, 'trailhead-rec.court.book', {
    id: 'bkg-pass-cancel-test',
    slot_id: 'crt-fh-01',
    person_ref: 'person-marcus',
    use_pass_id: 'pass-marcus-court',
  }).result;
  assert.equal(data.passes.find((p) => p.id === 'pass-marcus-court').remaining_visits, passBefore - 1);
  assert.equal(data.passes.find((p) => p.id === 'pass-marcus-court').status, 'depleted');
  const cancelled = plugin.handleTool(ctx, data, 'trailhead-rec.court.cancel', { id: booked.id }).result;
  assert.equal(cancelled.refunded_cents, 0);
  assert.equal(data.passes.find((p) => p.id === 'pass-marcus-court').remaining_visits, passBefore);
  assert.equal(data.passes.find((p) => p.id === 'pass-marcus-court').status, 'active');
});

test('facility.weather_closure accepts explicit closed_from in schema and runtime', () => {
  const schemaText = fs.readFileSync(path.resolve(__dirname, '..', 'schemas/events.schema.json'), 'utf8');
  assert.ok(schemaText.includes('"closed_from"'), 'events.schema.json must allow closed_from');

  const { ctx, data } = fresh('2026-11-18T12:00:00+00:00');
  const creditBefore = data.household_credit_cents;
  plugin.applyEvent(ctx, data, {
    event_id: 'evt-wx-explicit-closed-from',
    at: '2026-11-19T12:00:00+00:00',
    operation: 'facility.weather_closure',
    payload: {
      facility_id: 'fac-pinecourts',
      closed_from: '2026-11-18T00:00:00+00:00',
      closed_until: '2026-11-21T12:00:00+00:00',
      reason: 'Multi-day nor-easter starting yesterday',
    },
  });
  assert.equal(data.household_credit_cents - creditBefore, 1800);
});
