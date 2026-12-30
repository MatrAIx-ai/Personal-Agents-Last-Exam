'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const plugin = require('../plugin.cjs');
const publisher = require('../src/publisher.cjs');
const view = require('../gui/src/view.js');

const seed = JSON.parse(fs.readFileSync(path.join(__dirname, '../fixtures/minimal.json'), 'utf8'));
const clock = JSON.parse(fs.readFileSync(path.join(__dirname, '../fixtures/clock.json'), 'utf8'));

function fresh() {
  return {
    data: structuredClone(seed),
    ctx: {
      virtual_now: clock.initial_time,
      binding: { account_id: 'acct-maya', owner_person_id: 'person-maya' },
      assets: {
        read(assetId) {
          if (assetId === 'asset-missing-map') {
            const err = new Error('missing');
            err.code = 'unavailable';
            throw err;
          }
          return Buffer.from('ok');
        },
      },
    },
  };
}

test('seed validation passes, enforces >= 2025-01-01 date floor, and counts 56 records', () => {
  const { ctx, data } = fresh();
  plugin.validateSeed(ctx, data);
  assert.equal(plugin.records(data).length, 56);
  const bad = structuredClone(data);
  bad.loans[0].checked_out_at = '2024-12-31T23:59:59+00:00';
  assert.throws(() => plugin.validateSeed(ctx, bad), (e) => e.code === 'validation_error');
});

test('catalog search validates branch_id and catalog.get surfaces ASSET_MISSING via ctx.assets.read()', () => {
  const { ctx, data } = fresh();
  const res = plugin.handleTool(ctx, data, 'shelfmark-library.catalog.search', { format: 'library_of_things' });
  assert.equal(res.result.total, 3);
  assert.throws(
    () => plugin.handleTool(ctx, data, 'shelfmark-library.catalog.search', { branch_id: 'br-nonexistent' }),
    (e) => e.code === 'validation_error'
  );
  const harbor = plugin.handleTool(ctx, data, 'shelfmark-library.catalog.get', { title_id: 'ttl-911' });
  assert.equal(harbor.result.asset_warnings.length, 1);
  assert.equal(harbor.result.asset_warnings[0].code, 'ASSET_MISSING');
  assert.throws(
    () => plugin.handleTool(ctx, data, 'shelfmark-library.catalog.get', { title_id: 'ttl-nope' }),
    (e) => e.code === 'not_found'
  );
});

test('hold placement, duplicate hold, blocked card, suspension preserving queue rank, and branch redirect', () => {
  const { ctx, data } = fresh();
  // Blocked child card cannot place hold
  assert.throws(
    () => plugin.handleTool(ctx, data, 'shelfmark-library.hold.place', {
      title_id: 'ttl-904',
      card_id: 'card-leo',
      pickup_branch_id: 'br-westside',
      expected_version: 1,
      request_id: 'req-1',
    }),
    (e) => e.code === 'ACCOUNT_BLOCKED'
  );

  // Place valid hold on card-maya
  const placed = plugin.handleTool(ctx, data, 'shelfmark-library.hold.place', {
    title_id: 'ttl-904',
    card_id: 'card-maya',
    pickup_branch_id: 'br-westside',
    expected_version: 1,
    request_id: 'req-2',
  });
  const hid = placed.result.hold_id;
  assert.equal(placed.result.hold.queue_position, 1);

  // Duplicate hold rejected
  assert.throws(
    () => plugin.handleTool(ctx, data, 'shelfmark-library.hold.place', {
      title_id: 'ttl-904',
      card_id: 'card-maya',
      pickup_branch_id: 'br-central',
      expected_version: 2,
      request_id: 'req-3',
    }),
    (e) => e.code === 'DUPLICATE_HOLD'
  );

  // Suspend preserves queue_position
  const susp = plugin.handleTool(ctx, data, 'shelfmark-library.hold.suspend', {
    hold_id: hid,
    resume_at: '2026-11-28T09:00:00+00:00',
    expected_version: 2,
    request_id: 'req-4',
  });
  assert.equal(susp.result.hold.status, 'suspended');
  assert.equal(susp.result.hold.queue_position, 1);

  // hold.ready_for_pickup rejects suspended hold before resume_at
  assert.throws(
    () => plugin.applyEvent(ctx, data, {
      event_id: 'evt-susp-fail',
      at: '2026-11-20T10:00:00+00:00',
      operation: 'hold.ready_for_pickup',
      payload: { hold_id: hid, pickup_expires_at: '2026-11-23T17:00:00+00:00' },
    }),
    (e) => e.code === 'invalid_event'
  );

  // Redirect branch while suspended, then resume
  plugin.handleTool(ctx, data, 'shelfmark-library.hold.change_branch', {
    hold_id: hid,
    pickup_branch_id: 'br-oakridge',
    expected_version: 3,
    request_id: 'req-5',
  });
  plugin.handleTool(ctx, data, 'shelfmark-library.hold.resume', {
    hold_id: hid,
    expected_version: 4,
    request_id: 'req-6',
  });

  // hold.ready_for_pickup rejects wrong pickup_branch_id after redirect
  assert.throws(
    () => plugin.applyEvent(ctx, data, {
      event_id: 'evt-reroute-fail',
      at: '2026-11-20T11:00:00+00:00',
      operation: 'hold.ready_for_pickup',
      payload: { hold_id: hid, pickup_branch_id: 'br-westside', pickup_expires_at: '2026-11-23T17:00:00+00:00' },
    }),
    (e) => e.code === 'invalid_event'
  );

  // Composite key match on redirected branch succeeds
  plugin.applyEvent(ctx, data, {
    event_id: 'evt-ready-ok',
    at: '2026-11-20T11:30:00+00:00',
    operation: 'hold.ready_for_pickup',
    payload: {
      title_id: 'ttl-904',
      card_id: 'card-maya',
      pickup_branch_id: 'br-oakridge',
      pickup_expires_at: '2026-11-24T17:00:00+00:00',
    },
  });
  const got = plugin.handleTool(ctx, data, 'shelfmark-library.hold.get', { hold_id: hid });
  assert.equal(got.result.hold.status, 'ready_for_pickup');

  // Cannot suspend ready_for_pickup hold
  assert.throws(
    () => plugin.handleTool(ctx, data, 'shelfmark-library.hold.suspend', {
      hold_id: hid,
      resume_at: '2026-11-29T09:00:00+00:00',
      expected_version: 5,
      request_id: 'req-7',
    }),
    (e) => e.code === 'invalid_state_transition'
  );
});

test('virtual-time read derivations do not mutate state until write or event', () => {
  const { ctx, data } = fresh();
  ctx.virtual_now = '2026-11-26T10:00:00+00:00';
  const holds = plugin.handleTool(ctx, data, 'shelfmark-library.hold.list', {}).result.holds;
  const h401 = holds.find((h) => h.id === 'hld-401');
  const h404 = holds.find((h) => h.id === 'hld-404');
  assert.equal(h401.effective_status, 'expired');
  assert.equal(h401.status, 'ready_for_pickup'); // unmutated on read
  assert.equal(h404.effective_status, 'queued');
  assert.equal(h404.status, 'suspended'); // unmutated on read

  const loans = plugin.handleTool(ctx, data, 'shelfmark-library.loan.list', {}).result.loans;
  const l302 = loans.find((l) => l.id === 'ln-302');
  assert.equal(l302.effective_status, 'overdue');
  assert.equal(l302.status, 'active'); // unmutated on read
});

test('loan renewal enforces queue pressure, renewal limit, and offline checkout/return events', () => {
  const { ctx, data } = fresh();
  // ln-302 has 0 queued patrons -> renews cleanly
  const r = plugin.handleTool(ctx, data, 'shelfmark-library.loan.renew', {
    loan_id: 'ln-302',
    expected_version: 1,
    request_id: 'ren-1',
  });
  assert.equal(r.result.loan.renewals_used, 1);

  // ln-303 has queued_patrons=2 -> RENEWAL_BLOCKED_BY_HOLD
  assert.throws(
    () => plugin.handleTool(ctx, data, 'shelfmark-library.loan.renew', {
      loan_id: 'ln-303',
      expected_version: 2,
      request_id: 'ren-2',
    }),
    (e) => e.code === 'RENEWAL_BLOCKED_BY_HOLD'
  );

  // ln-304 already at max_renewals -> RENEWAL_LIMIT_REACHED
  assert.throws(
    () => plugin.handleTool(ctx, data, 'shelfmark-library.loan.renew', {
      loan_id: 'ln-304',
      expected_version: 2,
      request_id: 'ren-3',
    }),
    (e) => e.code === 'RENEWAL_LIMIT_REACHED'
  );

  // hold.checked_out creates a new active loan, then loan.returned closes it
  plugin.applyEvent(ctx, data, {
    event_id: 'evt-co-1',
    at: '2026-11-19T14:00:00+00:00',
    operation: 'hold.checked_out',
    payload: { hold_id: 'hld-401', loan_id: 'ln-401', due_at: '2026-12-10T23:59:59+00:00' },
  });
  plugin.applyEvent(ctx, data, {
    event_id: 'evt-ret-1',
    at: '2026-11-25T15:00:00+00:00',
    operation: 'loan.returned',
    payload: { loan_id: 'ln-401', branch_id: 'br-central', note: 'Returned at Central' },
  });
  const ln401 = data.loans.find((l) => l.id === 'ln-401');
  assert.equal(ln401.status, 'returned');
});

test('fine dispute, dispute_decided rejection on undisputed fine, preview_payment, and card unblocking', () => {
  const { ctx, data } = fresh();
  // Reject fine.dispute_decided on undisputed fine
  assert.throws(
    () => plugin.applyEvent(ctx, data, {
      event_id: 'evt-bad-dec',
      at: '2026-11-19T10:00:00+00:00',
      operation: 'fine.dispute_decided',
      payload: { fine_id: 'fin-201', decision: 'waived' },
    }),
    (e) => e.code === 'invalid_event'
  );

  // Dispute fin-201, then waive via fine.dispute_decided -> Leo's balance drops from 1325 to 125 (< 1000) -> unblocks card!
  plugin.handleTool(ctx, data, 'shelfmark-library.fine.dispute', {
    fine_id: 'fin-201',
    reason: 'Returned via Westside drop box on 2026-10-16',
    expected_version: 1,
    request_id: 'disp-1',
  });
  plugin.applyEvent(ctx, data, {
    event_id: 'evt-waive-201',
    at: '2026-11-20T11:00:00+00:00',
    operation: 'fine.dispute_decided',
    payload: { fine_id: 'fin-201', decision: 'waived', note: 'Drop box verified' },
  });
  const leoAfterWaive = plugin.handleTool(ctx, data, 'shelfmark-library.card.list', { card_id: 'card-leo' }).result.cards[0];
  assert.equal(leoAfterWaive.card_status, 'active');
  assert.equal(leoAfterWaive.open_fines_cents, 125);

  // Preview and pay remaining open fine fin-202
  const preview = plugin.handleTool(ctx, data, 'shelfmark-library.fine.preview_payment', { card_id: 'card-leo' }).result;
  assert.equal(preview.total_cents, 125);
  assert.equal(preview.will_unblock_card, true);
  const paid = plugin.handleTool(ctx, data, 'shelfmark-library.fine.pay', {
    card_id: 'card-leo',
    fine_ids: ['fin-202'],
    expected_version: 2,
    request_id: 'pay-202',
  }).result;
  assert.equal(paid.total_paid_cents, 125);
  assert.equal(paid.remaining_unpaid_cents, 0);

  // Paying already-paid fine with new request_id fails
  assert.throws(
    () => plugin.handleTool(ctx, data, 'shelfmark-library.fine.pay', {
      card_id: 'card-leo',
      fine_ids: ['fin-202'],
      expected_version: 3,
      request_id: 'pay-202-again',
    }),
    (e) => e.code === 'invalid_state_transition'
  );
});

test('branch.closure extends each affected hold once and cancels study-room bookings without late penalty', () => {
  const { ctx, data } = fresh();
  plugin.applyEvent(ctx, data, {
    event_id: 'evt-close-ws',
    at: '2026-11-20T07:00:00-05:00',
    operation: 'branch.closure',
    payload: { branch_id: 'br-westside', closed_until: '2026-11-22T09:00:00-05:00', reason: 'HVAC maintenance' },
  });
  const h401 = data.holds.find((h) => h.id === 'hld-401');
  assert.equal(h401.pickup_expires_at, '2026-11-24T09:00:00-05:00');
  const b201 = data.room_bookings.find((b) => b.id === 'rmb-201');
  assert.equal(b201.status, 'cancelled');
  assert.equal(b201.late_cancellation, false);
  assert.equal(b201.waived_by_closure, true);

  // Slot conflict, daily quota, late cancel, and no_show (in Boston local time)
  const bNew = plugin.handleTool(ctx, data, 'shelfmark-library.room.book', {
    room_id: 'rm-central-a',
    card_id: 'card-maya',
    start_at: '2026-11-23T10:00:00-05:00',
    end_at: '2026-11-23T13:00:00-05:00',
    expected_version: 1,
    request_id: 'rm-book-1',
  }).result;
  assert.equal(bNew.booking.free_cancel_cutoff_at, '2026-11-23T06:00:00-05:00');
  assert.throws(
    () => plugin.handleTool(ctx, data, 'shelfmark-library.room.book', {
      room_id: 'rm-central-a',
      card_id: 'card-nora',
      start_at: '2026-11-23T11:00:00-05:00',
      end_at: '2026-11-23T12:00:00-05:00',
      expected_version: 2,
      request_id: 'rm-book-2',
    }),
    (e) => e.code === 'SLOT_CONFLICT'
  );
  // Exceeding 4h daily household study-room quota fails with QUOTA_EXCEEDED
  assert.throws(
    () => plugin.handleTool(ctx, data, 'shelfmark-library.room.book', {
      room_id: 'rm-central-b',
      card_id: 'card-nora',
      start_at: '2026-11-23T14:00:00-05:00',
      end_at: '2026-11-23T16:00:00-05:00',
      expected_version: 2,
      request_id: 'rm-book-3',
    }),
    (e) => e.code === 'QUOTA_EXCEEDED'
  );

  // room_booking.no_show transitions confirmed booking
  plugin.applyEvent(ctx, data, {
    event_id: 'evt-noshow-1',
    at: '2026-11-23T10:20:00-05:00',
    operation: 'room_booking.no_show',
    payload: { booking_id: bNew.booking_id, note: 'Unoccupied 20m past start' },
  });
  assert.equal(data.room_bookings.find((b) => b.id === bNew.booking_id).status, 'no_show');
});

test('room.book normalizes UTC inputs to Boston time, enforces Boston-day quota, and rejects closed branch hours', () => {
  const { ctx, data } = fresh();
  // Book 2h at Central in Boston time (10:30-12:30 EST) and 2h in UTC (19:00-21:00Z = 14:00-16:00 EST) on Thu Nov 19
  const b1 = plugin.handleTool(ctx, data, 'shelfmark-library.room.book', {
    room_id: 'rm-central-a',
    card_id: 'card-maya',
    start_at: '2026-11-19T10:30:00-05:00',
    end_at: '2026-11-19T12:30:00-05:00',
    expected_version: 1,
    request_id: 'tz-b1',
  }).result;
  assert.equal(b1.booking.start_at, '2026-11-19T10:30:00-05:00');

  const b2 = plugin.handleTool(ctx, data, 'shelfmark-library.room.book', {
    room_id: 'rm-central-b',
    card_id: 'card-nora',
    start_at: '2026-11-19T19:00:00Z',
    end_at: '2026-11-19T21:00:00Z',
    expected_version: 2,
    request_id: 'tz-b2',
  }).result;
  assert.equal(b2.booking.start_at, '2026-11-19T14:00:00-05:00');
  assert.equal(b2.booking.end_at, '2026-11-19T16:00:00-05:00');

  // 2026-11-20T00:00:00+00:00 to 01:00:00+00:00 is 19:00-20:00 EST on Nov 19 (Central open until 20:00 Thu) -> must hit 4h Boston-day quota!
  assert.throws(
    () => plugin.handleTool(ctx, data, 'shelfmark-library.room.book', {
      room_id: 'rm-central-a',
      card_id: 'card-maya',
      start_at: '2026-11-20T00:00:00+00:00',
      end_at: '2026-11-20T01:00:00+00:00',
      expected_version: 3,
      request_id: 'tz-b3',
    }),
    (e) => e.code === 'QUOTA_EXCEEDED'
  );

  // Reject booking when branch is closed on Sunday (br-westside / West End closed Sun)
  assert.throws(
    () => plugin.handleTool(ctx, data, 'shelfmark-library.room.book', {
      room_id: 'rm-westside-1',
      card_id: 'card-maya',
      start_at: '2026-11-22T12:00:00-05:00',
      end_at: '2026-11-22T13:00:00-05:00',
      expected_version: 3,
      request_id: 'closed-sun',
    }),
    (e) => e.code === 'BRANCH_CLOSED'
  );

  // Reject booking at 3:00-4:00 AM (outside open hours)
  assert.throws(
    () => plugin.handleTool(ctx, data, 'shelfmark-library.room.book', {
      room_id: 'rm-central-a',
      card_id: 'card-maya',
      start_at: '2026-11-22T03:00:00-05:00',
      end_at: '2026-11-22T04:00:00-05:00',
      expected_version: 3,
      request_id: 'closed-3am',
    }),
    (e) => e.code === 'BRANCH_CLOSED'
  );

  // Loan renewal sets due_at to Boston end of day (23:59:59-05:00)
  const renewed = plugin.handleTool(ctx, data, 'shelfmark-library.loan.renew', {
    loan_id: 'ln-302',
    expected_version: 3,
    request_id: 'renew-boston-eod',
  }).result;
  assert.match(renewed.loan.due_at, /T23:59:59-0[45]:00$/);
});

test('publisher handles unknown_outcome with stop_run: true and reviewer view escapes HTML', async () => {
  const unknownRouter = {
    async call() {
      return { status: 'unknown' };
    },
  };
  const msg = publisher.branchClosureNotification('br-westside', {
    closedUntil: '2026-11-22T09:00:00+00:00',
    reason: 'HVAC',
    extendedHoldIds: ['hld-401'],
    cancelledBookingIds: ['rmb-201'],
    sourceAccount: 'acct-maya',
    recipient: { kind: 'person_ref', id: 'person-maya' },
    time: '2026-11-20T07:00:00+00:00',
  });
  const res = await publisher.deliverNotice({ router: unknownRouter, message: msg, requestId: 'req-unk' });
  assert.equal(res.stage, 'unknown_outcome');
  assert.equal(res.stop_run, true);

  const html = view.render([{ id: 'x', title: '<script>alert(1)</script>' }]);
  assert.ok(!html.includes('<script>'));
  assert.ok(html.includes('&lt;script&gt;'));
});

test('event timestamps normalize to Boston ISO, branch closure surfaces on room.search with plain messages, and mail notices use plain words', () => {
  const { ctx, data } = fresh();
  const { isWithinBranchHours, formatBostonIso } = require('../src/common.cjs');

  // Every seed booking in minimal and full-window falls within branch hours
  for (const fx of ['minimal.json', 'full-window.json']) {
    const d = JSON.parse(fs.readFileSync(path.join(__dirname, '../fixtures', fx), 'utf8'));
    const brMap = new Map(d.branches.map((b) => [b.id, b]));
    for (const b of d.room_bookings) {
      assert.equal(isWithinBranchHours(brMap.get(b.branch_id), Date.parse(b.start_at), Date.parse(b.end_at)), true, `${fx} ${b.id}`);
    }
  }

  // Event timestamps passed in UTC are stored in Boston time
  plugin.applyEvent(ctx, data, {
    event_id: 'evt-bos-ready',
    at: '2026-11-19T15:00:00Z',
    operation: 'hold.ready_for_pickup',
    payload: { hold_id: 'hld-402', pickup_expires_at: '2026-11-21T22:00:00Z' },
  });
  const h402 = data.holds.find((h) => h.id === 'hld-402');
  assert.equal(h402.ready_at, '2026-11-19T10:00:00-05:00');
  assert.equal(h402.pickup_expires_at, '2026-11-21T17:00:00-05:00');

  plugin.applyEvent(ctx, data, {
    event_id: 'evt-bos-close',
    at: '2026-11-19T14:00:00Z',
    operation: 'branch.closure',
    payload: { branch_id: 'br-oakridge', closed_until: '2026-11-21T14:00:00Z', reason: 'HVAC maintenance' },
  });
  const br = data.branches.find((b) => b.id === 'br-oakridge');
  assert.equal(br.closed_until, '2026-11-21T09:00:00-05:00');

  const rooms = plugin.handleTool(ctx, data, 'shelfmark-library.room.search', { branch_id: 'br-oakridge' }).result.rooms;
  assert.equal(rooms[0].branch_closed_until, '2026-11-21T09:00:00-05:00');
  assert.equal(rooms[0].branch_closure_reason, 'HVAC maintenance');

  assert.throws(
    () => plugin.handleTool(ctx, data, 'shelfmark-library.room.book', {
      room_id: rooms[0].id,
      card_id: 'card-maya',
      start_at: '2026-11-19T13:00:00-05:00',
      end_at: '2026-11-19T14:00:00-05:00',
      expected_version: 1,
      request_id: 'close-msg-check',
    }),
    (e) => e.code === 'BRANCH_CLOSED' && !e.message.includes('br-oakridge') && !e.message.includes('T09:00:00') && e.message.includes('Brighton Branch')
  );

  // Plain-language mail notices (no internal IDs, no raw status codes, no raw ISO timestamps)
  const holdNotice = publisher.holdReadyNotification(
    { id: 'hld-401', title_name: 'Braiding Sweetgrass', pickup_branch_id: 'br-westside', pickup_branch_name: 'West End Branch', pickup_expires_at: '2026-11-21T17:00:00-05:00' },
    { sourceAccount: 'acct-maya', recipient: { kind: 'person_ref', id: 'person-maya' }, time: '2026-11-19T15:00:00Z' }
  );
  assert.equal(holdNotice.time, formatBostonIso(Date.parse('2026-11-19T15:00:00Z')));
  assert.ok(!holdNotice.data.content.body.text.includes('hld-401'));
  assert.ok(!holdNotice.data.content.body.text.includes('T17:00:00'));

  const closeNotice = publisher.branchClosureNotification('br-westside', {
    closedUntil: '2026-11-22T09:00:00-05:00',
    reason: 'HVAC maintenance',
    extendedHoldIds: ['hld-401'],
    cancelledBookingIds: ['rmb-201'],
    sourceAccount: 'acct-maya',
    recipient: { kind: 'person_ref', id: 'person-maya' },
    time: '2026-11-20T09:00:00-05:00',
  });
  assert.ok(!closeNotice.data.content.title.includes('br-westside'));
  assert.ok(!closeNotice.data.content.body.text.includes('hld-401'));
  assert.ok(!closeNotice.data.content.body.text.includes('rmb-201'));

  const payRes = plugin.handleTool(ctx, data, 'shelfmark-library.fine.pay', {
    card_id: 'card-leo',
    fine_ids: ['fin-202'],
    payment_method: 'card_on_file',
    expected_version: 1,
    request_id: 'pay-leo-partial',
  }).result;
  assert.equal(payRes.cardholder_name, 'Leo Lin');
  const rcptNotice = publisher.finePaymentNotification(
    payRes,
    { sourceAccount: 'acct-maya', recipient: { kind: 'person_ref', id: 'person-maya' }, time: '2026-11-20T09:05:00-05:00' }
  );
  assert.ok(!rcptNotice.data.content.title.includes('rcpt-'));
  assert.ok(!rcptNotice.data.content.body.text.includes('card-leo'));
  assert.ok(!rcptNotice.data.content.body.text.includes('blocked_fines'));
  assert.ok(rcptNotice.data.content.body.text.includes("Leo Lin's library card is still blocked: $12.00 is unpaid."));

  // Past booking cannot be cancelled, and whitespace-only room purpose trims to null
  data.room_bookings.push({
    id: 'rmb-past-test',
    room_id: 'rm-westside-1',
    branch_id: 'br-westside',
    card_id: 'card-maya',
    start_at: '2026-11-10T10:00:00-05:00',
    end_at: '2026-11-10T11:00:00-05:00',
    free_cancel_cutoff_at: '2026-11-10T06:00:00-05:00',
    status: 'confirmed',
    created_at: '2026-11-05T10:00:00-05:00',
    confirmation_code: 'SM-PAST-01',
    purpose: 'Study',
    late_cancellation: false,
    waived_by_closure: false,
    note: null,
    history: [{ at: '2026-11-05T10:00:00-05:00', action: 'confirmed' }],
  });
  assert.throws(
    () => plugin.handleTool(ctx, data, 'shelfmark-library.room.cancel', {
      booking_id: 'rmb-past-test',
      expected_version: 2,
      request_id: 'cancel-past-test',
    }),
    (e) => e.code === 'invalid_state_transition' && /already ended/i.test(e.message)
  );
  const blankPurposeRes = plugin.handleTool(ctx, data, 'shelfmark-library.room.book', {
    room_id: 'rm-westside-1',
    card_id: 'card-maya',
    start_at: '2026-11-23T10:00:00-05:00',
    end_at: '2026-11-23T11:00:00-05:00',
    purpose: '   ',
    expected_version: 2,
    request_id: 'book-blank-purpose',
  }).result;
  assert.equal(blankPurposeRes.booking.purpose, null);
});

test('full-window titles link cover_asset_id and catalog.get returns cover_image_base64 for all 300 titles', () => {
  const appRoot = path.resolve(__dirname, '..');
  const fullData = JSON.parse(fs.readFileSync(path.join(appRoot, 'fixtures/full-window.json'), 'utf8'));
  const ctx = {
    virtual_now: clock.initial_time,
    binding: { account_id: 'acct-maya', owner_person_id: 'person-maya' },
  };
  assert.equal(fullData.titles.length, 300);
  assert.ok(fullData.titles.every((t) => t.cover_asset_id === `asset-cover-${t.id}`));
  for (const tid of ['ttl-901', 'ttl-925', 'ttl-935', 'ttl-1001', 'ttl-1260']) {
    const res = plugin.handleTool(ctx, fullData, 'shelfmark-library.catalog.get', { title_id: tid }).result;
    assert.equal(res.title.cover_asset_id, `asset-cover-${tid}`);
    const expectedB64 = fs.readFileSync(path.join(appRoot, `assets/covers/${tid}.jpg`)).toString('base64');
    assert.equal(res.cover_image_base64, expectedB64);
    assert.ok(!res.asset_warnings.some((w) => w.asset_id === `asset-cover-${tid}`));
  }
});

test('repeated hold place/cancel and place/suspend/cancel on the same title keep distinct record bodies', () => {
  const { ctx, data } = fresh();
  const canonical = (x) => {
    if (Array.isArray(x)) return x.map(canonical);
    if (x && typeof x === 'object') {
      return Object.fromEntries(Object.keys(x).sort().map((k) => [k, canonical(x[k])]));
    }
    return x;
  };
  const countDuplicates = () => {
    const fps = plugin.records(data).map((r) =>
      JSON.stringify(canonical(Object.fromEntries(Object.entries(r).filter(([k]) => k !== 'id' && k !== 'uid'))))
    );
    return fps.length - new Set(fps).size;
  };

  // Place and cancel twice on the same title with unchanged virtual_now
  const p1 = plugin.handleTool(ctx, data, 'shelfmark-library.hold.place', {
    title_id: 'ttl-903',
    card_id: 'card-maya',
    pickup_branch_id: 'br-central',
    expected_version: 1,
    request_id: 'dup-hold-place-1',
  }).result;
  plugin.handleTool(ctx, data, 'shelfmark-library.hold.cancel', {
    hold_id: p1.hold_id,
    expected_version: 2,
    request_id: 'dup-hold-cancel-1',
  });
  const p2 = plugin.handleTool(ctx, data, 'shelfmark-library.hold.place', {
    title_id: 'ttl-903',
    card_id: 'card-maya',
    pickup_branch_id: 'br-central',
    expected_version: 3,
    request_id: 'dup-hold-place-2',
  }).result;
  plugin.handleTool(ctx, data, 'shelfmark-library.hold.cancel', {
    hold_id: p2.hold_id,
    expected_version: 4,
    request_id: 'dup-hold-cancel-2',
  });
  assert.equal(countDuplicates(), 0);

  // Place, suspend, and cancel twice on the same title with unchanged virtual_now
  for (let i = 1; i <= 2; i += 1) {
    const placed = plugin.handleTool(ctx, data, 'shelfmark-library.hold.place', {
      title_id: 'ttl-903',
      card_id: 'card-maya',
      pickup_branch_id: 'br-central',
      expected_version: 4 + i * 3 - 2,
      request_id: `dup-susp-place-${i}`,
    }).result;
    plugin.handleTool(ctx, data, 'shelfmark-library.hold.suspend', {
      hold_id: placed.hold_id,
      resume_at: '2026-11-28T09:00:00-05:00',
      expected_version: 4 + i * 3 - 1,
      request_id: `dup-susp-suspend-${i}`,
    });
    plugin.handleTool(ctx, data, 'shelfmark-library.hold.cancel', {
      hold_id: placed.hold_id,
      expected_version: 4 + i * 3,
      request_id: `dup-susp-cancel-${i}`,
    });
  }
  assert.equal(countDuplicates(), 0);
  const title = data.titles.find((t) => t.id === 'ttl-903');
  assert.equal(title.queued_patrons, 0);
  const cancelledForTitle = data.holds.filter((h) => h.title_id === 'ttl-903' && h.status === 'cancelled');
  assert.equal(cancelledForTitle.length, 4);
});

test('catalog query matches ISBN, hold queues advance on cancel/ready/queue_pressure, and loan.returned restores availability', () => {
  const { ctx, data } = fresh();

  // 1. Catalog query matches ISBN (raw and hyphenated)
  const isbnRes = plugin.handleTool(ctx, data, 'shelfmark-library.catalog.search', { query: '9780190906764' }).result;
  assert.equal(isbnRes.total, 1);
  assert.equal(isbnRes.titles[0].id, 'ttl-901');
  const isbnHyphenRes = plugin.handleTool(ctx, data, 'shelfmark-library.catalog.search', { query: '978-0-19-090676-4' }).result;
  assert.equal(isbnHyphenRes.total, 1);
  assert.equal(isbnHyphenRes.titles[0].id, 'ttl-901');

  // 2. Hold queue_position moves up on cancel, ready_for_pickup, and loan.queue_pressure
  const hMaya = plugin.handleTool(ctx, data, 'shelfmark-library.hold.place', {
    title_id: 'ttl-903',
    card_id: 'card-maya',
    pickup_branch_id: 'br-central',
    expected_version: 1,
    request_id: 'q-place-maya',
  }).result.hold;
  const hNora = plugin.handleTool(ctx, data, 'shelfmark-library.hold.place', {
    title_id: 'ttl-903',
    card_id: 'card-nora',
    pickup_branch_id: 'br-central',
    expected_version: 2,
    request_id: 'q-place-nora',
  }).result.hold;
  assert.equal(hMaya.queue_position, 1);
  assert.equal(hNora.queue_position, 2);

  plugin.handleTool(ctx, data, 'shelfmark-library.hold.cancel', {
    hold_id: hMaya.id,
    expected_version: 3,
    request_id: 'q-cancel-maya',
  });
  const noraAfterCancel = plugin.handleTool(ctx, data, 'shelfmark-library.hold.get', { hold_id: hNora.id }).result.hold;
  assert.equal(noraAfterCancel.queue_position, 1);
  assert.equal(data.titles.find((t) => t.id === 'ttl-903').queued_patrons, 1);

  // Also check ready_for_pickup shifts trailing hold up
  const hMaya2 = plugin.handleTool(ctx, data, 'shelfmark-library.hold.place', {
    title_id: 'ttl-903',
    card_id: 'card-maya',
    pickup_branch_id: 'br-central',
    expected_version: 4,
    request_id: 'q-place-maya-2',
  }).result.hold;
  assert.equal(hMaya2.queue_position, 2);
  plugin.applyEvent(ctx, data, {
    event_id: 'evt-ready-nora-903',
    at: '2026-11-19T12:00:00-05:00',
    operation: 'hold.ready_for_pickup',
    payload: { hold_id: hNora.id, pickup_expires_at: '2026-11-23T17:00:00-05:00' },
  });
  assert.equal(plugin.handleTool(ctx, data, 'shelfmark-library.hold.get', { hold_id: hMaya2.id }).result.hold.queue_position, 1);

  // loan.queue_pressure clamps hold queue_position <= queued_patrons (ttl-902 Maya hld-402 was #2)
  plugin.applyEvent(ctx, data, {
    event_id: 'evt-qp-902',
    at: '2026-11-19T12:10:00-05:00',
    operation: 'loan.queue_pressure',
    payload: { title_id: 'ttl-902', queued_patrons: 1 },
  });
  const h402 = plugin.handleTool(ctx, data, 'shelfmark-library.hold.get', { hold_id: 'hld-402' }).result.hold;
  assert.equal(h402.queue_position, 1);

  // 3. loan.returned restores availability when nobody is waiting (ln-304 on ttl-915)
  const beforeAvail = plugin.handleTool(ctx, data, 'shelfmark-library.catalog.search', { available_only: true }).result.titles;
  assert.ok(!beforeAvail.some((t) => t.id === 'ttl-915'));
  plugin.applyEvent(ctx, data, {
    event_id: 'evt-ret-304',
    at: '2026-11-19T13:00:00-05:00',
    operation: 'loan.returned',
    payload: { loan_id: 'ln-304' },
  });
  const t915 = data.titles.find((t) => t.id === 'ttl-915');
  assert.equal(t915.copies[0].status, 'available');
  const afterAvail = plugin.handleTool(ctx, data, 'shelfmark-library.catalog.search', { available_only: true }).result.titles;
  assert.ok(afterAvail.some((t) => t.id === 'ttl-915'));

  // When a hold queue exists (ln-303 on ttl-902 has queued_patrons=1), returning does NOT mark copy available for walk-in
  plugin.applyEvent(ctx, data, {
    event_id: 'evt-ret-303',
    at: '2026-11-19T13:05:00-05:00',
    operation: 'loan.returned',
    payload: { loan_id: 'ln-303' },
  });
  const t902 = data.titles.find((t) => t.id === 'ttl-902');
  assert.ok(!t902.copies.some((c) => c.status === 'available'));
});

test('copy status tracks hold cancellation, hold checkout/return, multi-copy branch isolation, and ready-hold expiry', () => {
  // 1. Returned copy held for a queued hold becomes available when that hold is cancelled
  {
    const { ctx, data } = fresh();
    const hold = plugin.handleTool(ctx, data, 'shelfmark-library.hold.place', {
      title_id: 'ttl-915',
      card_id: 'card-maya',
      pickup_branch_id: 'br-central',
      expected_version: 1,
      request_id: 'cp-cancel-place',
    }).result.hold;
    plugin.applyEvent(ctx, data, {
      event_id: 'evt-cp-ret-1',
      at: '2026-11-19T10:00:00-05:00',
      operation: 'loan.returned',
      payload: { loan_id: 'ln-304' },
    });
    assert.equal(data.titles.find((t) => t.id === 'ttl-915').copies[0].status, 'on_hold_shelf');
    plugin.handleTool(ctx, data, 'shelfmark-library.hold.cancel', {
      hold_id: hold.id,
      expected_version: 2,
      request_id: 'cp-cancel-do',
    });
    assert.equal(data.titles.find((t) => t.id === 'ttl-915').copies[0].status, 'available');
    const avail = plugin.handleTool(ctx, data, 'shelfmark-library.catalog.search', { available_only: true }).result.titles;
    assert.ok(avail.some((t) => t.id === 'ttl-915'));
  }

  // 2. Returned copy -> hold.ready_for_pickup -> hold.checked_out (checked_out) -> loan.returned (available)
  {
    const { ctx, data } = fresh();
    const hold = plugin.handleTool(ctx, data, 'shelfmark-library.hold.place', {
      title_id: 'ttl-915',
      card_id: 'card-maya',
      pickup_branch_id: 'br-westside',
      expected_version: 1,
      request_id: 'cp-flow-place',
    }).result.hold;
    plugin.applyEvent(ctx, data, {
      event_id: 'evt-cp-flow-ret1',
      at: '2026-11-19T10:00:00-05:00',
      operation: 'loan.returned',
      payload: { loan_id: 'ln-304' },
    });
    plugin.applyEvent(ctx, data, {
      event_id: 'evt-cp-flow-ready',
      at: '2026-11-19T11:00:00-05:00',
      operation: 'hold.ready_for_pickup',
      payload: { hold_id: hold.id, pickup_expires_at: '2026-11-23T17:00:00-05:00' },
    });
    assert.equal(data.titles.find((t) => t.id === 'ttl-915').copies[0].status, 'on_hold_shelf');
    assert.equal(data.titles.find((t) => t.id === 'ttl-915').copies[0].branch_id, 'br-westside');

    plugin.applyEvent(ctx, data, {
      event_id: 'evt-cp-flow-co',
      at: '2026-11-19T12:00:00-05:00',
      operation: 'hold.checked_out',
      payload: { hold_id: hold.id, loan_id: 'ln-915-new', due_at: '2026-12-10T23:59:59-05:00' },
    });
    assert.equal(data.titles.find((t) => t.id === 'ttl-915').copies[0].status, 'checked_out');
    assert.equal(data.titles.find((t) => t.id === 'ttl-915').copies[0].branch_id, 'br-westside');

    plugin.applyEvent(ctx, data, {
      event_id: 'evt-cp-flow-ret2',
      at: '2026-11-25T14:00:00-05:00',
      operation: 'loan.returned',
      payload: { loan_id: 'ln-915-new' },
    });
    assert.equal(data.titles.find((t) => t.id === 'ttl-915').copies[0].status, 'available');
    const avail = plugin.handleTool(ctx, data, 'shelfmark-library.catalog.search', { available_only: true }).result.titles;
    assert.ok(avail.some((t) => t.id === 'ttl-915'));
  }

  // 3. Checking out seeded hold hld-401 (br-westside) and returning it does not touch Central copy cp-901-1
  {
    const { ctx, data } = fresh();
    plugin.applyEvent(ctx, data, {
      event_id: 'evt-401-co',
      at: '2026-11-19T10:00:00-05:00',
      operation: 'hold.checked_out',
      payload: { hold_id: 'hld-401', loan_id: 'ln-401-new', due_at: '2026-12-10T23:59:59-05:00' },
    });
    const t901 = data.titles.find((t) => t.id === 'ttl-901');
    assert.deepEqual(t901.copies.find((c) => c.copy_id === 'cp-901-1'), {
      copy_id: 'cp-901-1',
      branch_id: 'br-central',
      status: 'checked_out',
    });
    assert.deepEqual(t901.copies.find((c) => c.copy_id === 'cp-901-2'), {
      copy_id: 'cp-901-2',
      branch_id: 'br-westside',
      status: 'checked_out',
    });

    plugin.applyEvent(ctx, data, {
      event_id: 'evt-401-ret',
      at: '2026-11-22T15:00:00-05:00',
      operation: 'loan.returned',
      payload: { loan_id: 'ln-401-new' },
    });
    assert.deepEqual(t901.copies.find((c) => c.copy_id === 'cp-901-1'), {
      copy_id: 'cp-901-1',
      branch_id: 'br-central',
      status: 'checked_out',
    });
    assert.deepEqual(t901.copies.find((c) => c.copy_id === 'cp-901-2'), {
      copy_id: 'cp-901-2',
      branch_id: 'br-westside',
      status: 'on_hold_shelf',
    });
  }

  // 4. Expiring a ready_for_pickup hold via commitDueTransitions releases its on_hold_shelf copy when nobody else waits
  {
    const { ctx, data } = fresh();
    const hold = plugin.handleTool(ctx, data, 'shelfmark-library.hold.place', {
      title_id: 'ttl-915',
      card_id: 'card-maya',
      pickup_branch_id: 'br-central',
      expected_version: 1,
      request_id: 'cp-exp-place',
    }).result.hold;
    plugin.applyEvent(ctx, data, {
      event_id: 'evt-exp-ret',
      at: '2026-11-19T10:00:00-05:00',
      operation: 'loan.returned',
      payload: { loan_id: 'ln-304' },
    });
    plugin.applyEvent(ctx, data, {
      event_id: 'evt-exp-ready',
      at: '2026-11-19T11:00:00-05:00',
      operation: 'hold.ready_for_pickup',
      payload: { hold_id: hold.id, pickup_expires_at: '2026-11-21T17:00:00-05:00' },
    });
    assert.equal(data.titles.find((t) => t.id === 'ttl-915').copies[0].status, 'on_hold_shelf');

    // Trigger commitDueTransitions past pickup_expires_at via any write/transition
    ctx.virtual_now = '2026-11-22T10:00:00-05:00';
    plugin.handleTool(ctx, data, 'shelfmark-library.hold.place', {
      title_id: 'ttl-903',
      card_id: 'card-nora',
      pickup_branch_id: 'br-central',
      expected_version: 2,
      request_id: 'cp-exp-trigger',
    });
    assert.equal(data.holds.find((h) => h.id === hold.id).status, 'expired');
    assert.equal(data.titles.find((t) => t.id === 'ttl-915').copies[0].status, 'available');
  }
});

test('read-only catalog reflects expired ready holds, in_transit holds transition cleanly, and re-appeals clear stale decision_note', () => {
  // 1. Expired ready_for_pickup hold is reflected immediately in read-only catalog.search / catalog.get without mutating state
  {
    const { ctx, data } = fresh();
    const hold = plugin.handleTool(ctx, data, 'shelfmark-library.hold.place', {
      title_id: 'ttl-915',
      card_id: 'card-maya',
      pickup_branch_id: 'br-central',
      expected_version: 1,
      request_id: 'ro-exp-place',
    }).result.hold;
    plugin.applyEvent(ctx, data, {
      event_id: 'evt-ro-ret',
      at: '2026-11-19T10:00:00-05:00',
      operation: 'loan.returned',
      payload: { loan_id: 'ln-304' },
    });
    plugin.applyEvent(ctx, data, {
      event_id: 'evt-ro-ready',
      at: '2026-11-19T11:00:00-05:00',
      operation: 'hold.ready_for_pickup',
      payload: { hold_id: hold.id, pickup_expires_at: '2026-11-21T17:00:00-05:00' },
    });
    // Advance clock past deadline, perform ONLY read calls (no write/event)
    ctx.virtual_now = '2026-11-22T10:00:00-05:00';
    const avail = plugin.handleTool(ctx, data, 'shelfmark-library.catalog.search', { available_only: true }).result.titles;
    assert.ok(avail.some((t) => t.id === 'ttl-915'), 'catalog.search must show ttl-915 available as soon as hold expires');
    const detail = plugin.handleTool(ctx, data, 'shelfmark-library.catalog.get', { title_id: 'ttl-915' }).result;
    assert.equal(detail.title.copies[0].status, 'available');
    assert.equal(detail.branches[0].available_copies, 1);
    // Underlying data remains unmutated on read
    assert.equal(data.holds.find((h) => h.id === hold.id).status, 'ready_for_pickup');
  }

  // 2. Copy in_transit (hld-403 on ttl-905) moves in_transit -> on_hold_shelf -> checked_out -> available without touching West End copy
  {
    const { ctx, data } = fresh();
    const t905 = data.titles.find((t) => t.id === 'ttl-905');
    const westCopyBefore = { ...t905.copies.find((c) => c.branch_id === 'br-westside') };
    plugin.applyEvent(ctx, data, {
      event_id: 'evt-403-ready',
      at: '2026-11-19T10:00:00-05:00',
      operation: 'hold.ready_for_pickup',
      payload: { hold_id: 'hld-403', pickup_expires_at: '2026-11-23T17:00:00-05:00' },
    });
    assert.equal(t905.copies.find((c) => c.copy_id === 'cp-905-1').status, 'on_hold_shelf');
    assert.deepEqual(t905.copies.find((c) => c.copy_id === 'cp-905-2'), westCopyBefore);

    plugin.applyEvent(ctx, data, {
      event_id: 'evt-403-co',
      at: '2026-11-19T12:00:00-05:00',
      operation: 'hold.checked_out',
      payload: { hold_id: 'hld-403', loan_id: 'ln-403-new', due_at: '2026-12-10T23:59:59-05:00' },
    });
    assert.equal(t905.copies.find((c) => c.copy_id === 'cp-905-1').status, 'checked_out');
    assert.deepEqual(t905.copies.find((c) => c.copy_id === 'cp-905-2'), westCopyBefore);

    plugin.applyEvent(ctx, data, {
      event_id: 'evt-403-ret',
      at: '2026-11-22T15:00:00-05:00',
      operation: 'loan.returned',
      payload: { loan_id: 'ln-403-new' },
    });
    assert.deepEqual(t905.copies.find((c) => c.copy_id === 'cp-905-1'), {
      copy_id: 'cp-905-1',
      branch_id: 'br-central',
      status: 'available',
    });
    assert.deepEqual(t905.copies.find((c) => c.copy_id === 'cp-905-2'), westCopyBefore);
  }

  // 3. hld-402 becoming ready_for_pickup when both copies were checked_out moves one copy to on_hold_shelf
  {
    const { ctx, data } = fresh();
    plugin.applyEvent(ctx, data, {
      event_id: 'evt-402-ready',
      at: '2026-11-19T10:00:00-05:00',
      operation: 'hold.ready_for_pickup',
      payload: { hold_id: 'hld-402', pickup_expires_at: '2026-11-23T17:00:00-05:00' },
    });
    const t902 = data.titles.find((t) => t.id === 'ttl-902');
    assert.ok(t902.copies.some((c) => c.status === 'on_hold_shelf' && c.branch_id === 'br-westside'));
  }

  // 4. Re-appealing a previously denied fine clears stale decision_note while keeping history
  {
    const { ctx, data } = fresh();
    plugin.handleTool(ctx, data, 'shelfmark-library.fine.dispute', {
      fine_id: 'fin-201',
      reason: 'returned_in_drop_box',
      evidence_note: 'First appeal',
      expected_version: 1,
      request_id: 'reappeal-1',
    });
    plugin.applyEvent(ctx, data, {
      event_id: 'evt-deny-201',
      at: '2026-11-19T14:00:00-05:00',
      operation: 'fine.dispute_decided',
      payload: { fine_id: 'fin-201', decision: 'open', note: 'Book not found in drop box log' },
    });
    assert.equal(data.fines.find((f) => f.id === 'fin-201').decision_note, 'Book not found in drop box log');
    plugin.handleTool(ctx, data, 'shelfmark-library.fine.dispute', {
      fine_id: 'fin-201',
      reason: 'item_already_returned',
      evidence_note: 'Second appeal with slip photo',
      expected_version: 2,
      request_id: 'reappeal-2',
    });
    const f201 = data.fines.find((f) => f.id === 'fin-201');
    assert.equal(f201.status, 'disputed');
    assert.equal(f201.decision_note, null);
    assert.equal(f201.dispute_note, 'Second appeal with slip photo');
  }
});

test('GUI openDialog ignores accidental double-click confirm within 500 ms and render preserves inner scroll containers', async () => {
  const vm = require('node:vm');
  const appSrc = fs.readFileSync(path.join(__dirname, '../gui/src/app.js'), 'utf8');

  class FakeNode {
    constructor(tag) {
      this.tagName = String(tag || '').toUpperCase();
      this.children = [];
      this.attrs = {};
      this.listeners = {};
      this.parentNode = null;
      this.className = '';
      this.value = '';
      this.checked = false;
      this.disabled = false;
      this.hidden = false;
      this.open = false;
      this.scrollTop = 0;
      this.scrollLeft = 0;
      this.textContent = '';
    }
    get id() { return this.attrs.id || ''; }
    set id(v) { this.attrs.id = String(v); }
    setAttribute(k, v) {
      this.attrs[k] = String(v);
      if (k === 'open') this.open = true;
    }
    getAttribute(k) { return this.attrs[k]; }
    append(...nodes) {
      for (const n of nodes) {
        if (n && typeof n === 'object') {
          n.parentNode = this;
          this.children.push(n);
        }
      }
    }
    appendChild(n) { this.append(n); return n; }
    replaceChildren(...nodes) {
      this.children = [];
      this.append(...nodes);
    }
    remove() {
      if (!this.parentNode) return;
      this.parentNode.children = this.parentNode.children.filter((c) => c !== this);
      this.parentNode = null;
    }
    addEventListener(evt, fn) {
      (this.listeners[evt] = this.listeners[evt] || []).push(fn);
    }
    async click() {
      for (const fn of (this.listeners.click || [])) await fn({ currentTarget: this, target: this, stopPropagation() {} });
    }
    showModal() { this.open = true; }
    close() {
      this.open = false;
      for (const fn of (this.listeners.close || [])) fn({ currentTarget: this, target: this });
    }
    walk(fn) {
      if (fn(this)) return this;
      for (const ch of this.children) {
        if (ch && typeof ch.walk === 'function') {
          const hit = ch.walk(fn);
          if (hit) return hit;
        }
      }
      return null;
    }
  }

  const root = new FakeNode('div');
  root.id = 'app';
  const body = new FakeNode('body');
  body.append(root);

  let fakeNow = 1_700_000_000_000;
  class FakeDate extends Date {
    constructor(...args) { super(...(args.length ? args : [fakeNow])); }
    static now() { return fakeNow; }
  }

  const fakeWindow = {
    scrollX: 0,
    scrollY: 0,
    scrollTo(x, y) { this.scrollX = x; this.scrollY = y; },
    addEventListener() {},
    location: { hash: '#/catalog' },
  };
  const fakeDoc = {
    body,
    adoptedStyleSheets: [],
    createElement: (tag) => new FakeNode(tag),
    createTextNode: (txt) => ({ textContent: String(txt) }),
    getElementById: (id) => body.walk((n) => n.id === id),
    querySelector: (sel) => {
      if (sel === 'dialog.active-modal') return body.walk((n) => n.tagName === 'DIALOG' && n.className.split(/\s+/).includes('active-modal'));
      if (sel.startsWith('.')) {
        const cls = sel.slice(1);
        return body.walk((n) => n.className.split(/\s+/).includes(cls));
      }
      if (sel.startsWith('#')) return body.walk((n) => n.id === sel.slice(1));
      return null;
    },
  };

  const sandbox = {
    window: fakeWindow,
    document: fakeDoc,
    location: fakeWindow.location,
    history: { replaceState() {} },
    URLSearchParams,
    Intl,
    Date: FakeDate,
    fetch: async () => ({ ok: false, json: async () => ({}) }),
    console,
    setTimeout,
    clearTimeout,
  };
  vm.createContext(sandbox);
  vm.runInContext(appSrc, sandbox);
  // Expose internal state and functions for direct behavioral assertions
  const api = vm.runInContext('({ state, openDialog, render, navigateTab })', sandbox);

  // 1. openDialog ignores clicks on dialog actions (#dialog-confirm-btn and Cancel) for 500 ms after opening
  let submitCalls = 0;
  const dlg = api.openDialog('Reserve Study Room', [], 'Confirm Reservation', async () => {
    submitCalls += 1;
  });
  const confirmBtn = fakeDoc.getElementById('dialog-confirm-btn');
  const cancelBtn = dlg.walk((n) => n.tagName === 'BUTTON' && n.children.some((c) => c.textContent === 'Cancel'));
  assert.ok(confirmBtn, 'dialog confirm button should exist');
  assert.ok(cancelBtn, 'dialog cancel button should exist');
  assert.equal(dlg.open, true);

  // Immediate second click of a double-click (0 ms, 200 ms, 499 ms) must be ignored on both Confirm and Cancel
  await confirmBtn.click();
  await cancelBtn.click();
  fakeNow += 200;
  await confirmBtn.click();
  await cancelBtn.click();
  fakeNow += 299;
  await confirmBtn.click();
  assert.equal(submitCalls, 0, 'confirm clicks within 500 ms of dialog open must be ignored');
  assert.equal(dlg.open, true, 'dialog must remain open waiting for a separate user decision');

  // Deliberate click at 500 ms submits cleanly and closes the dialog
  fakeNow += 1;
  await confirmBtn.click();
  assert.equal(submitCalls, 1, 'confirm click after 500 ms must submit');
  assert.equal(dlg.open, false, 'dialog should close after successful submission');

  // 2. render() preserves #records.scrollTop on narrow-screen list selection, and resets on subtab/tab change
  api.state.tab = 'borrowing';
  api.state.borrowingSubtab = 'history';
  api.state.cards = seed.managed_cards;
  api.state.titles = seed.titles;
  api.state.allTitlesUnfiltered = seed.titles;
  api.state.loans = seed.loans;
  api.state.holds = seed.holds;
  api.state.fines = seed.fines;
  api.state.rooms = seed.rooms;
  api.state.allRoomsUnfiltered = seed.rooms;
  api.state.bookings = seed.room_bookings;
  api.render();

  const recordsBefore = fakeDoc.getElementById('records');
  assert.ok(recordsBefore, '#records container should render in Borrowing > History');
  recordsBefore.scrollTop = 640;
  fakeWindow.scrollY = 95;
  api.state.selectedId = seed.loans[0].id;
  api.render();
  assert.equal(fakeDoc.getElementById('records').scrollTop, 640, '#records.scrollTop must be preserved on row tap');
  assert.equal(fakeWindow.scrollY, 95, 'window.scrollY must be preserved on row tap');

  // Switching subtab resets #records.scrollTop
  api.state.borrowingSubtab = 'current';
  api.render();
  assert.equal(fakeDoc.getElementById('records').scrollTop, 0, 'switching subtab should reset #records.scrollTop');

  // 3. render() preserves .sm-libcal-grid-wrap.scrollLeft across "Next ›" date shifts in Rooms
  api.state.tab = 'rooms';
  api.state.roomsSubtab = 'availability';
  api.state.roomDate = '2026-11-19';
  api.render();
  const gridBefore = fakeDoc.querySelector('.sm-libcal-grid-wrap');
  assert.ok(gridBefore, 'rooms grid wrapper should render');
  gridBefore.scrollLeft = 420;
  const nextDayBtn = body.walk((n) => n.tagName === 'BUTTON' && n.children.some((c) => c.textContent === 'Next ›'));
  assert.ok(nextDayBtn, 'Next › button should render in Rooms');
  await nextDayBtn.click();
  assert.equal(api.state.roomDate, '2026-11-20');
  assert.equal(fakeDoc.querySelector('.sm-libcal-grid-wrap').scrollLeft, 420, 'rooms grid scrollLeft must be preserved after Next day');
});

test('room_booking.no_show rejects events before start_at, hold reads expose branch closure, and dataset docs match fixtures', () => {
  const crypto = require('node:crypto');
  const { ctx, data } = fresh();

  // 1. room_booking.no_show before booking start_at must be rejected
  const targetBooking = data.room_bookings.find((b) => b.id === 'rmb-201');
  assert.ok(targetBooking && targetBooking.status === 'confirmed');
  const beforeStartIso = new Date(Date.parse(targetBooking.start_at) - 60_000).toISOString();
  assert.throws(
    () => plugin.applyEvent(ctx, data, {
      event_id: 'evt-noshow-early',
      at: beforeStartIso,
      operation: 'room_booking.no_show',
      payload: { booking_id: 'rmb-201', note: 'Premature no-show' },
    }),
    (e) => e.code === 'invalid_event' && /before its start time/i.test(e.message)
  );
  assert.equal(data.room_bookings.find((b) => b.id === 'rmb-201').status, 'confirmed');

  // At or after booking start_at succeeds
  const afterStartIso = new Date(Date.parse(targetBooking.start_at) + 15 * 60_000).toISOString();
  plugin.applyEvent(ctx, data, {
    event_id: 'evt-noshow-valid',
    at: afterStartIso,
    operation: 'room_booking.no_show',
    payload: { booking_id: 'rmb-201', note: 'Did not check in within 15 minutes' },
  });
  assert.equal(data.room_bookings.find((b) => b.id === 'rmb-201').status, 'no_show');

  // 2. branch.closure surfaces closure_reason in catalog.search and closure fields in hold.list / hold.get
  plugin.applyEvent(ctx, data, {
    event_id: 'evt-close-westside-holds',
    at: '2026-11-18T10:00:00-05:00',
    operation: 'branch.closure',
    payload: { branch_id: 'br-westside', closed_until: '2026-11-22T09:00:00-05:00', reason: 'Roof repair' },
  });
  const catRes = plugin.handleTool(ctx, data, 'shelfmark-library.catalog.search', {}).result;
  const westBranch = catRes.branches.find((b) => b.id === 'br-westside');
  assert.equal(westBranch.closed_now, true);
  assert.equal(westBranch.closed_until, '2026-11-22T09:00:00-05:00');
  assert.equal(westBranch.closure_reason, 'Roof repair');

  const holdsRes = plugin.handleTool(ctx, data, 'shelfmark-library.hold.list', {}).result;
  const h401 = holdsRes.holds.find((h) => h.id === 'hld-401');
  assert.equal(h401.pickup_branch_closed_now, true);
  assert.equal(h401.pickup_branch_closed_until, '2026-11-22T09:00:00-05:00');
  assert.equal(h401.pickup_branch_closure_reason, 'Roof repair');

  // 3. fine.preview_payment rejects already-paid fines
  plugin.handleTool(ctx, data, 'shelfmark-library.fine.pay', {
    card_id: 'card-leo',
    fine_ids: ['fin-202'],
    payment_method: 'card_on_file',
    expected_version: 1,
    request_id: 'pay-fin-202-preview-check',
  });
  assert.throws(
    () => plugin.handleTool(ctx, data, 'shelfmark-library.fine.preview_payment', {
      card_id: 'card-leo',
      fine_ids: ['fin-202'],
    }),
    (e) => e.code === 'invalid_state_transition' && /status 'paid'/i.test(e.message)
  );

  // 4. room.cancel rejects cancellation at exact booking end_at
  const b202 = data.room_bookings.find((b) => b.id === 'rmb-202');
  const endCtx = { ...ctx, virtual_now: b202.end_at };
  assert.throws(
    () => plugin.handleTool(endCtx, data, 'shelfmark-library.room.cancel', {
      booking_id: 'rmb-202',
      expected_version: 2,
      request_id: 'cancel-at-exact-end',
    }),
    (e) => e.code === 'invalid_state_transition' && /already ended/i.test(e.message)
  );

  // 5. Dataset manifests match actual fixture SHA-256 digests and record counts
  const appRoot = path.resolve(__dirname, '..');
  for (const [fxName, dsName] of [
    ['fixtures/minimal.json', 'contribution/dataset.json'],
    ['fixtures/full-window.json', 'contribution/dataset.full-window.json'],
  ]) {
    const rawFx = fs.readFileSync(path.join(appRoot, fxName));
    const digest = crypto.createHash('sha256').update(rawFx).digest('hex');
    const fx = JSON.parse(rawFx.toString('utf8'));
    const ds = JSON.parse(fs.readFileSync(path.join(appRoot, dsName), 'utf8'));
    const total = plugin.records(fx).length;
    assert.equal(ds.expected_counts.records, total, `${dsName} expected_counts.records`);
    assert.ok(ds.description.includes(digest), `${dsName} description must contain exact SHA-256 ${digest}`);
    assert.ok(ds.description.includes(`${total} records total`), `${dsName} description must contain ${total} records total`);
  }
});

test('multi-word accent/punctuation-insensitive search, corrected Open Library records, and fine title enrichment', () => {
  const fullData = JSON.parse(fs.readFileSync(path.join(__dirname, '../fixtures/full-window.json'), 'utf8'));
  const ctx = { virtual_now: '2026-11-18T09:00:00-05:00' };

  // 1. Multi-word, punctuation-insensitive, and accent-insensitive search
  const saltHit = plugin.handleTool(ctx, fullData, 'shelfmark-library.catalog.search', { query: 'salt fat acid heat' }).result;
  assert.ok(saltHit.titles.some((t) => t.id === 'ttl-1180'));
  const mcfHit = plugin.handleTool(ctx, fullData, 'shelfmark-library.catalog.search', { query: 'mcfadden housemaid' }).result;
  assert.ok(mcfHit.titles.some((t) => /housemaid/i.test(t.title) && /mcfadden/i.test(t.author)));
  const reneHit = plugin.handleTool(ctx, fullData, 'shelfmark-library.catalog.search', { query: 'Rene Redzepi' }).result;
  assert.ok(reneHit.titles.some((t) => t.id === 'ttl-1171'));

  // 2. Corrected Open Library catalogue metadata & Large Print / eBook formats
  const byId = new Map(fullData.titles.map((t) => [t.id, t]));
  assert.equal(byId.get('ttl-1148').isbn, '9781524763169');
  assert.equal(byId.get('ttl-1233').author, 'Lori Snyder');
  assert.ok(!/Revolutions have gripped/.test(byId.get('ttl-1233').description));
  for (const lpId of ['ttl-1030', 'ttl-1132', 'ttl-1197']) {
    assert.equal(byId.get(lpId).format, 'large_print');
  }
  assert.equal(byId.get('ttl-1180').format, 'ebook');
  assert.ok(/Young Readers Adaptation/i.test(byId.get('ttl-1209').title));
  assert.ok(/Third Edition/i.test(byId.get('ttl-904').title));

  // 3. Every fine in fine.list names its linked book and loan dates
  const finesRes = plugin.handleTool(ctx, fullData, 'shelfmark-library.fine.list', {}).result;
  assert.equal(finesRes.fines.length, 13);
  for (const f of finesRes.fines) {
    assert.ok(f.title_name && f.title_name.length > 0, `Fine ${f.id} missing title_name`);
    assert.ok(f.loan_checked_out_at && f.loan_due_at, `Fine ${f.id} missing loan dates`);
  }
});
