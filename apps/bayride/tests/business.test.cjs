'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const plugin = require('../plugin.cjs');
const view = require('../gui/src/view.js');

const loadJson = (rel) => JSON.parse(fs.readFileSync(path.join(__dirname, '..', rel), 'utf8'));
const BINDING = loadJson('fixtures/binding.json');
const CLOCK = loadJson('fixtures/clock.json');
const freshMin = () => loadJson('fixtures/minimal.json');
const freshFull = () => loadJson('fixtures/full-window.json');

test('1. seed validates cleanly and read operations are side-effect free', () => {
  const data = freshFull();
  const snap = JSON.stringify(data);
  const ctx = { virtual_now: CLOCK.initial_time, binding: BINDING };
  plugin.validateSeed(ctx, data);
  assert.ok(plugin.handleTool(ctx, data, 'bayride.route.search', { mode: 'subway' }).result.items.length >= 3);
  assert.ok(plugin.handleTool(ctx, data, 'bayride.stop.search', { wheelchair_accessible: true }).result.items.length >= 180);
  assert.ok(plugin.handleTool(ctx, data, 'bayride.schedule.get', { route_id: 'Red' }).result.items.length >= 1);
  assert.ok(plugin.handleTool(ctx, data, 'bayride.trip.history', {}).result.items.length >= 200);
  assert.equal(JSON.stringify(data), snap, 'Read tools must never mutate state');
});

test('2. dated MBTA fare rules: Express Bus pilot, 50% CR monthly promo, and transfer policy', () => {
  const data = freshMin();
  // Pre-pilot (Aug 2026): Express Bus $4.25/$2.10, CR Zone 4 monthly 50% off ($140.50), Zone 1A stays $90.00
  const augCtx = { virtual_now: '2026-08-15T10:00:00-04:00', binding: BINDING };
  const augExp = plugin.handleTool(augCtx, data, 'bayride.fare.lookup', { mode: 'express_bus' }).result.fare;
  assert.equal(augExp.one_way_cents, 425);
  assert.equal(augExp.express_bus_reduced_cents, 210);
  assert.equal(augExp.fall_fare_pilot_active, false);

  const augCr4 = plugin.handleTool(augCtx, data, 'bayride.fare.lookup', { mode: 'commuter_rail', zone: '4' }).result.fare;
  assert.equal(augCr4.one_way_cents, 875);
  assert.equal(augCr4.monthly_pass_cents, 14050);
  assert.equal(augCr4.standard_monthly_pass_cents, 28100);
  assert.equal(augCr4.cr_50pct_promo_active, true);

  const augCr1A = plugin.handleTool(augCtx, data, 'bayride.fare.lookup', { mode: 'commuter_rail', zone: '1A' }).result.fare;
  assert.equal(augCr1A.monthly_pass_cents, 9000);
  assert.equal(augCr1A.cr_50pct_promo_active, false);

  // Fall Fare Pilot + Post-Promo Dec 2026: Express Bus $1.70/$0.85, CR Zone 4 back to $281.00
  const decCtx = { virtual_now: '2026-12-05T10:00:00-05:00', binding: BINDING };
  const decExp = plugin.handleTool(decCtx, data, 'bayride.fare.lookup', { mode: 'express_bus' }).result.fare;
  assert.equal(decExp.one_way_cents, 170);
  assert.equal(decExp.express_bus_reduced_cents, 85);
  assert.equal(decExp.fall_fare_pilot_active, true);

  const decCr4 = plugin.handleTool(decCtx, data, 'bayride.fare.lookup', { mode: 'commuter_rail', zone: '4' }).result.fare;
  assert.equal(decCr4.monthly_pass_cents, 28100);
  assert.equal(decCr4.cr_50pct_promo_active, false);
});

test('3. alert subscriptions CRUD, duplicate guard, unknown route/stop, and temporal cutoff', () => {
  let data = freshFull();
  const ctx = { virtual_now: '2026-11-18T08:00:00-05:00', binding: BINDING };

  // Temporal cutoff: December 2026 alerts must NOT leak at Nov 18
  const novAlerts = plugin.handleTool(ctx, data, 'bayride.alert.list', { include_historical: true }).result.items;
  assert.ok(novAlerts.every((a) => Date.parse(a.created_at) <= Date.parse(ctx.virtual_now)));
  const decCtx = { virtual_now: '2026-12-30T12:00:00-05:00', binding: BINDING };
  const decAlerts = plugin.handleTool(decCtx, data, 'bayride.alert.list', { include_historical: true }).result.items;
  assert.ok(decAlerts.length > novAlerts.length, 'Post-clock Dec alerts appear once clock advances');

  // Create, duplicate error, unknown route error, pause/resume, delete
  const created = plugin.handleTool(ctx, data, 'bayride.subscription.create', {
    label: 'Blue Line Airport',
    route_id: 'Blue',
    stop_id: 'place-state',
    window: 'weekday_pm',
    accessibility_only: false,
  });
  data = created.data;
  assert.throws(() => plugin.handleTool(ctx, data, 'bayride.subscription.create', {
    label: 'Duplicate Blue Line',
    route_id: 'Blue',
    stop_id: 'place-state',
    window: 'weekday_pm',
  }), (e) => e.code === 'DUPLICATE_SUBSCRIPTION');
  assert.throws(() => plugin.handleTool(ctx, data, 'bayride.subscription.create', {
    label: 'Bad Line',
    route_id: 'Purple-Fake',
    window: 'all_day',
  }), (e) => e.code === 'NOT_FOUND');

  data = plugin.handleTool(ctx, data, 'bayride.subscription.update', { id: created.result.id, status: 'paused' }).data;
  assert.equal(data.subscriptions.find((s) => s.id === created.result.id).status, 'paused');
  data = plugin.handleTool(ctx, data, 'bayride.subscription.delete', { id: created.result.id }).data;
  assert.equal(plugin.handleTool(ctx, data, 'bayride.subscription.list', {}).result.items.some((s) => s.id === created.result.id), false);
});

test('4. Auto-pay 22nd 17:00 ET cutoff, non-Auto-pay 15th-14th window, non-refundable guard, and clock-only pass activation', () => {
  let data = freshMin();
  // 16:59 ET on Nov 22 -> allowed!
  const beforeCutoff = { virtual_now: '2026-11-22T16:59:00-05:00', binding: BINDING };
  const enrolled = plugin.handleTool(beforeCutoff, data, 'bayride.pass.schedule', {
    card_id: 'card-charlie-main',
    pass_type: 'commuter_rail_monthly',
    zone: '4',
    valid_month: '2026-12',
    auto_pay: true,
  });
  data = enrolled.data;
  assert.equal(enrolled.result.price_cents, 28100);
  assert.equal(enrolled.result.pass_status, 'scheduled');

  // 17:00 ET on Nov 22 -> rejected with AUTO_PAY_CUTOFF_PASSED (for signup AND tier switch!)
  const atCutoff = { virtual_now: '2026-11-22T17:00:00-05:00', binding: BINDING };
  assert.throws(() => plugin.handleTool(atCutoff, data, 'bayride.pass.schedule', {
    card_id: 'card-charlie-main',
    pass_type: 'monthly_linkpass',
    valid_month: '2026-12',
    auto_pay: true,
  }), (e) => e.code === 'AUTO_PAY_CUTOFF_PASSED');

  // Non-Auto-pay outside 15th-to-14th window (e.g., Nov 14 buying Dec pass -> PASS_WINDOW_CLOSED)
  const tooEarly = { virtual_now: '2026-11-14T12:00:00-05:00', binding: BINDING };
  assert.throws(() => plugin.handleTool(tooEarly, data, 'bayride.pass.schedule', {
    card_id: 'card-charlie-main',
    pass_type: 'monthly_linkpass',
    valid_month: '2026-12',
    auto_pay: false,
  }), (e) => e.code === 'PASS_WINDOW_CLOSED');

  // Requesting a refund on pass.cancel -> PASS_NON_REFUNDABLE
  assert.throws(() => plugin.handleTool(beforeCutoff, data, 'bayride.pass.cancel', {
    pass_id: 'pass-2026-11',
    request_refund: true,
  }), (e) => e.code === 'PASS_NON_REFUNDABLE');

  // Clock-only pass activation: advance clock to Dec 1 00:05 ET with NO rollover event!
  const dec1 = { virtual_now: '2026-12-01T00:05:00-05:00', binding: BINDING };
  const cardsDec = plugin.handleTool(dec1, data, 'bayride.card.list', {}).result;
  const novPass = cardsDec.passes.find((p) => p.id === 'pass-2026-11');
  const decPass = cardsDec.passes.find((p) => p.id === enrolled.result.pass_id);
  assert.equal(novPass.status, 'expired');
  assert.equal(decPass.status, 'active');
});

test('5. card wallet cap ($100), freeze/unfreeze, atomic replace_and_transfer, and dynamic active_card trip routing', () => {
  let data = freshMin();
  const ctx = { virtual_now: '2026-11-18T08:00:00-05:00', binding: BINDING };

  // Exceeding $100 wallet cap -> BALANCE_LIMIT_EXCEEDED
  assert.throws(() => plugin.handleTool(ctx, data, 'bayride.card.add_value', {
    card_id: 'card-charlie-main',
    amount_cents: 7000, // 3450 + 7000 = 10450 > 10000
  }), (e) => e.code === 'BALANCE_LIMIT_EXCEEDED');

  // Loading onto frozen card -> CARD_INACTIVE
  assert.throws(() => plugin.handleTool(ctx, data, 'bayride.card.add_value', {
    card_id: 'card-charlie-backup',
    amount_cents: 500,
  }), (e) => e.code === 'CARD_INACTIVE');

  // Unauthorized transfer to another person -> CARD_NOT_OWNED
  assert.throws(() => plugin.handleTool(ctx, data, 'bayride.card.replace_and_transfer', {
    source_card_id: 'card-charlie-main',
    target_owner_person_ref: 'person-jordan',
  }), (e) => e.code === 'CARD_NOT_OWNED');

  // Schedule Dec pass, then freeze lost card -> verify NO_ACTIVE_CARD rejected_taps[] when all cards frozen!
  data = plugin.handleTool(ctx, data, 'bayride.pass.schedule', {
    card_id: 'card-charlie-main',
    pass_type: 'monthly_linkpass',
    valid_month: '2026-12',
    auto_pay: true,
  }).data;
  data = plugin.handleTool(ctx, data, 'bayride.card.freeze', { card_id: 'card-charlie-main', reason: 'Lost' }).data;
  data = plugin.applyEvent(ctx, data, {
    event_id: 'evt-no-card-tap',
    at: '2026-11-18T08:10:00-05:00',
    operation: 'bayride.trip.recorded',
    payload: { trip_id: 'trp-rejected-1', card_selector: 'active_card', route_id: 'Red', stop_id: 'place-harsq' },
  });
  assert.equal(data.rejected_taps.length, 1);
  assert.equal(data.rejected_taps[0].reason, 'NO_ACTIVE_CARD');

  // Now replace_and_transfer -> moves BOTH balance (3450) AND both active (Nov) + scheduled (Dec) passes!
  const rep = plugin.handleTool(ctx, data, 'bayride.card.replace_and_transfer', {
    source_card_id: 'card-charlie-main',
    new_nickname: 'New Commuter Card',
  });
  data = rep.data;
  const newCardId = rep.result.replacement_card_id;
  assert.equal(rep.result.transferred_balance_cents, 3450);
  assert.equal(rep.result.transferred_pass_ids.length, 2);

  // Prewritten trip event with card_selector="active_card" hits the newly created replacement card!
  data = plugin.applyEvent(ctx, data, {
    event_id: 'evt-rep-tap',
    at: '2026-11-18T08:30:00-05:00',
    operation: 'bayride.trip.recorded',
    payload: {
      trip_id: 'trp-rep-1',
      card_selector: 'active_card',
      route_id: 'Red',
      stop_id: 'place-harsq',
      fare_cents: 240,
      charged_from: 'stored_value',
      fare_error: true,
      error_reason: 'gate_double_charge',
    },
  });
  const t = data.trips.find((x) => x.id === 'trp-rep-1');
  assert.equal(t.card_id, newCardId);
  assert.equal(t.fare_error, true);
  assert.equal(data.cards.find((x) => x.id === newCardId).balance_cents, 3210);

  // Multiple active cards tie-breaker -> latest_active_card
  data = plugin.handleTool(ctx, data, 'bayride.card.unfreeze', { card_id: 'card-charlie-backup' }).data;
  data = plugin.applyEvent(ctx, data, {
    event_id: 'evt-multi-active',
    at: '2026-11-18T08:50:00-05:00',
    operation: 'bayride.trip.recorded',
    payload: { trip_id: 'trp-multi-1', card_selector: 'active_card', route_id: 'Red', stop_id: 'place-sstat' },
  });
  const tm = data.trips.find((x) => x.id === 'trp-multi-1');
  assert.equal(tm.card_id, newCardId);
  assert.equal(tm.selector_resolution, 'latest_active_card');
});

test('6. mobile tickets: purchase, invalid route pair, 24h void window, irreversible 3h activation, 90d expiry', () => {
  let data = freshMin();
  const ctx = { virtual_now: '2026-11-18T08:00:00-05:00', binding: BINDING };

  // Invalid route pair -> INVALID_ROUTE_PAIR
  assert.throws(() => plugin.handleTool(ctx, data, 'bayride.ticket.purchase', {
    ticket_type: 'one_way',
    route_id: 'CR-Worcester',
    origin_stop_id: 'place-north', // North Station does not serve CR-Worcester!
    destination_stop_id: 'place-WML-0214',
  }), (e) => e.code === 'INVALID_ROUTE_PAIR');

  // Purchase valid Zone 5 one-way ($9.75)
  const p1 = plugin.handleTool(ctx, data, 'bayride.ticket.purchase', {
    ticket_type: 'one_way',
    route_id: 'CR-Worcester',
    origin_stop_id: 'place-sstat',
    destination_stop_id: 'place-WML-0214',
  });
  data = p1.data;
  assert.equal(p1.result.price_cents, 975);
  assert.equal(p1.result.zone, '5');

  // Void within 24h succeeds
  const v1 = plugin.handleTool(ctx, data, 'bayride.ticket.void', { ticket_id: p1.result.ticket_id });
  data = v1.data;
  assert.equal(v1.result.ticket_status, 'voided');

  // Void older ticket (> 24h, tkt-1003 purchased Oct 1) -> VOID_WINDOW_EXPIRED
  assert.throws(() => plugin.handleTool(ctx, data, 'bayride.ticket.void', { ticket_id: 'tkt-1003' }), (e) => e.code === 'VOID_WINDOW_EXPIRED');

  // Activate tkt-1001 -> valid 3h, irreversible (voiding fails with TICKET_ALREADY_ACTIVATED)
  const act = plugin.handleTool(ctx, data, 'bayride.ticket.activate', { ticket_id: 'tkt-1001' });
  data = act.data;
  assert.throws(() => plugin.handleTool(ctx, data, 'bayride.ticket.void', { ticket_id: 'tkt-1001' }), (e) => e.code === 'TICKET_ALREADY_ACTIVATED');

  // After 3 hours -> clock derives status='used'
  const plus3h = { virtual_now: '2026-11-18T11:05:00-05:00', binding: BINDING };
  const list3h = plugin.handleTool(plus3h, data, 'bayride.ticket.list', {}).result.items;
  assert.equal(list3h.find((x) => x.id === 'tkt-1001').status, 'used');

  // After 90 days -> unactivated tkt-1003 derives status='expired' and cannot be activated
  const plus95d = { virtual_now: '2027-01-05T10:00:00-05:00', binding: BINDING };
  assert.throws(() => plugin.handleTool(plus95d, data, 'bayride.ticket.activate', { ticket_id: 'tkt-1003' }), (e) => e.code === 'TICKET_EXPIRED');
});

test('7. dynamic fare_claim adjudication (trip_id + charge_date/route/stop), duplicate guard, no_matching_claim, and oldest_open', () => {
  let data = freshMin();
  const ctx = { virtual_now: '2026-11-18T08:00:00-05:00', binding: BINDING };

  // Submit claim for trp-0900 -> duplicate blocked
  const c1 = plugin.handleTool(ctx, data, 'bayride.claim.submit', {
    trip_id: 'trp-0900',
    charge_date: '2026-11-16',
    route_id: 'Red',
    stop_id: 'place-pktrm',
    amount_cents: 240,
    reason: 'gate_double_charge',
    notes: 'Initial note',
  });
  data = c1.data;
  assert.throws(() => plugin.handleTool(ctx, data, 'bayride.claim.submit', {
    trip_id: 'trp-0900',
    charge_date: '2026-11-16',
    route_id: 'Red',
    stop_id: 'place-pktrm',
    amount_cents: 240,
    reason: 'gate_double_charge',
  }), (e) => e.code === 'DUPLICATE_CLAIM');

  // Update notes while submitted
  data = plugin.handleTool(ctx, data, 'bayride.claim.update', { claim_id: c1.result.claim_id, notes: 'Updated supporting note' }).data;

  // Adjudicate by dynamic match_by: { trip_id } -> credits active card!
  const balBefore = data.cards.find((x) => x.id === 'card-charlie-main').balance_cents;
  data = plugin.applyEvent(ctx, data, {
    event_id: 'evt-clm-trip',
    at: '2026-11-19T12:00:00-05:00',
    operation: 'bayride.claim.decided',
    payload: { match_by: { trip_id: 'trp-0900' }, decision: 'approved', refund_cents: 240, note: 'Refunded' },
  });
  assert.equal(data.claims.find((x) => x.id === c1.result.claim_id).status, 'approved');
  assert.equal(data.cards.find((x) => x.id === 'card-charlie-main').balance_cents, balBefore + 240);

  // Withdrawing finalized claim -> CLAIM_FINALIZED
  assert.throws(() => plugin.handleTool(ctx, data, 'bayride.claim.withdraw', { claim_id: c1.result.claim_id }), (e) => e.code === 'CLAIM_FINALIZED');

  // Multiple open claims on same (charge_date, route_id, stop_id) -> oldest_open tie-breaker
  const c2 = plugin.handleTool({ virtual_now: '2026-11-18T09:00:00-05:00', binding: BINDING }, data, 'bayride.claim.submit', {
    charge_date: '2026-11-17', route_id: 'Orange', stop_id: 'place-dwnxg', amount_cents: 240, reason: 'overcharge',
  });
  data = c2.data;
  const c3 = plugin.handleTool({ virtual_now: '2026-11-18T10:00:00-05:00', binding: BINDING }, data, 'bayride.claim.submit', {
    charge_date: '2026-11-17', route_id: 'Orange', stop_id: 'place-dwnxg', amount_cents: 240, reason: 'overcharge',
  });
  data = c3.data;
  data = plugin.applyEvent(ctx, data, {
    event_id: 'evt-clm-multi',
    at: '2026-11-19T13:00:00-05:00',
    operation: 'bayride.claim.decided',
    payload: { match_by: { charge_date: '2026-11-17', route_id: 'Orange', stop_id: 'place-dwnxg' }, decision: 'denied', note: 'Denied' },
  });
  assert.equal(data.claims.find((x) => x.id === c2.result.claim_id).status, 'denied');
  assert.equal(data.claims.find((x) => x.id === c3.result.claim_id).status, 'submitted');
  assert.equal(data.event_outcomes.find((o) => o.event_id === 'evt-clm-multi').multiple_match_policy, 'oldest_open');

  // No-match claim & alert clear -> App-state event_outcomes[] without crashing
  data = plugin.applyEvent(ctx, data, {
    event_id: 'evt-clm-nomatch',
    at: '2026-11-19T13:10:00-05:00',
    operation: 'bayride.claim.decided',
    payload: { match_by: { trip_id: 'trp-does-not-exist' }, decision: 'approved', refund_cents: 240 },
  });
  assert.equal(data.event_outcomes.find((o) => o.event_id === 'evt-clm-nomatch').outcome, 'no_matching_claim');
  data = plugin.applyEvent(ctx, data, {
    event_id: 'evt-alrt-nomatch',
    at: '2026-11-19T13:15:00-05:00',
    operation: 'bayride.alert.cleared',
    payload: { alert_id: 'alrt-unknown-999' },
  });
  assert.equal(data.event_outcomes.find((o) => o.event_id === 'evt-alrt-nomatch').outcome, 'no_matching_alert');
});

test('8. ASSET_MISSING warning and reviewer view HTML escaping', () => {
  const data = freshMin();
  data.stops[0].photo_asset_id = 'station-optional-missing';
  const ctx = {
    virtual_now: CLOCK.initial_time,
    binding: BINDING,
    assets: { read: () => { throw new Error('optional asset not materialized'); } },
  };
  const out = plugin.handleTool(ctx, data, 'bayride.stop.search', { query: data.stops[0].name }).result.items;
  assert.ok(out[0].asset_warning && out[0].asset_warning.startsWith('ASSET_MISSING:'));

  const html = view.render([{ id: 'x1', name: '<img src=x onerror=alert(1)>' }]);
  assert.ok(!html.includes('<img'));
  assert.ok(html.includes('&lt;img'));
});

test('9. exact MBTA stop-route links, real alert periods/status, and multi-direction weekend schedules with destination_stop_id', () => {
  const data = freshFull();
  const ctx = { virtual_now: CLOCK.initial_time, binding: BINDING };

  // Zero orphaned stops; exact MBTA counts on Red (22), Mattapan (8), Bus 1 (46), Boat-F4 (2), CR-NewBedford, CR-Foxboro
  assert.equal(data.stops.filter((s) => !s.route_ids || s.route_ids.length === 0).length, 0);
  assert.equal(plugin.handleTool(ctx, data, 'bayride.stop.search', { route_id: 'Red' }).result.items.length, 22);
  assert.equal(plugin.handleTool(ctx, data, 'bayride.stop.search', { route_id: 'Mattapan' }).result.items.length, 8);
  assert.equal(plugin.handleTool(ctx, data, 'bayride.stop.search', { route_id: '1' }).result.items.length, 46);
  assert.equal(plugin.handleTool(ctx, data, 'bayride.stop.search', { route_id: 'Boat-F4' }).result.items.length, 2);
  assert.ok(plugin.handleTool(ctx, data, 'bayride.stop.search', { route_id: 'CR-NewBedford' }).result.items.length >= 10);
  assert.ok(plugin.handleTool(ctx, data, 'bayride.stop.search', { route_id: 'CR-Foxboro' }).result.items.length >= 5);

  // Zero synthetic 10th-at-12:00 timestamps in real alerts; Park Street matched by stop_id
  assert.equal(data.alerts.filter((a) => String(a.created_at).slice(8, 16) === '10T12:00').length, 0);
  assert.ok(plugin.handleTool(ctx, data, 'bayride.alert.list', { stop_id: 'place-pktrm', include_historical: true }).result.items.length >= 1);

  // Active_from honored (future active_from alert is upcoming, not active) and ended alerts return cleared even with include_historical
  const testData = freshMin();
  testData.alerts.push({
    id: 'alrt-future-start',
    source_alert_id: 'future-1',
    route_id: 'Red',
    route_ids: ['Red', 'Orange'],
    stop_ids: ['place-dwnxg'],
    effect: 'SHUTTLE',
    severity: 'moderate',
    accessibility_related: false,
    header: 'Future planned shuttle',
    description: 'Starts Dec 29',
    status: 'active',
    created_at: '2026-11-10T10:00:00-05:00',
    active_from: '2026-12-29T05:00:00-05:00',
    active_until: '2026-12-30T23:59:00-05:00',
    cleared_at: null,
    data_source: 'mbta_v3_api',
  });
  const activeNov = plugin.handleTool(ctx, testData, 'bayride.alert.list', { route_id: 'Orange' }).result.items;
  assert.ok(!activeNov.some((a) => a.id === 'alrt-future-start'), 'Upcoming alert must not be returned as active');
  const histJan = plugin.handleTool({ virtual_now: '2027-01-03T12:00:00-05:00', binding: BINDING }, testData, 'bayride.alert.list', { include_historical: true }).result.items;
  const endedFuture = histJan.find((a) => a.id === 'alrt-future-start');
  assert.equal(endedFuture.status, 'cleared', 'Ended alert must report cleared even with include_historical');

  // Schedule supports weekday + saturday + sunday, direction_id, and destination_stop_id
  const satSched = plugin.handleTool(ctx, data, 'bayride.schedule.get', { route_id: 'Red', service_day: 'saturday' }).result.items;
  assert.ok(satSched.length >= 2, 'Red Line must have Saturday departures');
  const dir0 = plugin.handleTool(ctx, data, 'bayride.schedule.get', { route_id: 'CR-Worcester', service_day: 'weekday', direction_id: 0, destination_stop_id: 'place-WML-0442' }).result.items;
  const dir1 = plugin.handleTool(ctx, data, 'bayride.schedule.get', { route_id: 'CR-Worcester', service_day: 'weekday', direction_id: 1, destination_stop_id: 'place-WML-0442' }).result.items;
  assert.ok(dir0.length >= 1, 'Outbound CR-Worcester departures should reach Worcester');
  assert.equal(dir1.length, 0, 'Inbound CR-Worcester departures toward South Station must not match Worcester as downstream destination');
});

test('10. official MBTA Interzone fares, per-route ferry fares, cumulative transfer cap, and no CR single transfer', () => {
  const data = freshFull();
  const ctx = { virtual_now: CLOCK.initial_time, binding: BINDING };

  // Framingham (Zone 5) -> Worcester (Zone 8) = Interzone 4 = $4.25 (425 cents)
  const iz = plugin.handleTool(ctx, data, 'bayride.fare.lookup', {
    mode: 'commuter_rail',
    origin_stop_id: 'place-WML-0214',
    destination_stop_id: 'place-WML-0442',
  }).result.fare;
  assert.equal(iz.zone, 'Interzone 4');
  assert.equal(iz.one_way_cents, 425);
  assert.equal(iz.round_trip_cents, 850);

  // Per-route ferry fares: Charlestown $2.40, Winthrop $6.50, Quincy $6.50, Lynn $7.00, Hingham $9.75
  assert.equal(plugin.handleTool(ctx, data, 'bayride.fare.lookup', { mode: 'ferry', route_id: 'Boat-F4' }).result.fare.one_way_cents, 240);
  assert.equal(plugin.handleTool(ctx, data, 'bayride.fare.lookup', { mode: 'ferry', route_id: 'Boat-F6' }).result.fare.one_way_cents, 650);
  assert.equal(plugin.handleTool(ctx, data, 'bayride.fare.lookup', { mode: 'ferry', route_id: 'Boat-F7' }).result.fare.one_way_cents, 650);
  assert.equal(plugin.handleTool(ctx, data, 'bayride.fare.lookup', { mode: 'ferry', route_id: 'Boat-Lynn' }).result.fare.one_way_cents, 700);
  assert.equal(plugin.handleTool(ctx, data, 'bayride.fare.lookup', { mode: 'ferry', route_id: 'Boat-F1' }).result.fare.one_way_cents, 975);

  // Bus ($1.70) + Red ($0.70) + Red ($0.00) within 35 min under Fall Fare Pilot -> total $2.40 (NOT $3.10)
  let d2 = freshMin();
  d2.passes = [];
  d2 = plugin.applyEvent(ctx, d2, { event_id: 'ev-t1', at: '2026-11-18T10:00:00-05:00', operation: 'bayride.trip.recorded', payload: { trip_id: 'trp-x1', card_id: 'card-charlie-main', route_id: '1', stop_id: 'place-harsq', mode: 'bus' } });
  d2 = plugin.applyEvent(ctx, d2, { event_id: 'ev-t2', at: '2026-11-18T10:15:00-05:00', operation: 'bayride.trip.recorded', payload: { trip_id: 'trp-x2', card_id: 'card-charlie-main', route_id: 'Red', stop_id: 'place-harsq', mode: 'subway' } });
  d2 = plugin.applyEvent(ctx, d2, { event_id: 'ev-t3', at: '2026-11-18T10:35:00-05:00', operation: 'bayride.trip.recorded', payload: { trip_id: 'trp-x3', card_id: 'card-charlie-main', route_id: 'Red', stop_id: 'place-pktrm', mode: 'subway' } });
  const sum3 = ['trp-x1', 'trp-x2', 'trp-x3'].reduce((s, id) => s + d2.trips.find((t) => t.id === id).fare_cents, 0);
  assert.equal(sum3, 240, 'Bus + Red + Red within 35 min must total $2.40');

  // Single Commuter Rail tap ($9.75) gives NO free Red Line transfer
  let d3 = freshMin();
  d3.passes = [];
  d3 = plugin.applyEvent(ctx, d3, { event_id: 'ev-cr1', at: '2026-11-18T14:00:00-05:00', operation: 'bayride.trip.recorded', payload: { trip_id: 'trp-cr1', card_id: 'card-charlie-main', route_id: 'CR-Worcester', stop_id: 'place-WML-0214', mode: 'commuter_rail' } });
  d3 = plugin.applyEvent(ctx, d3, { event_id: 'ev-cr2', at: '2026-11-18T14:30:00-05:00', operation: 'bayride.trip.recorded', payload: { trip_id: 'trp-cr2', card_id: 'card-charlie-main', route_id: 'Red', stop_id: 'place-sstat', mode: 'subway' } });
  assert.equal(d3.trips.find((t) => t.id === 'trp-cr1').fare_cents, 975);
  assert.equal(d3.trips.find((t) => t.id === 'trp-cr2').fare_cents, 240, 'Single CR tap must not grant free subway transfer');

  // Seed Express Bus taps after Sep 1 are $0.00 covered by monthly pass, and clm-0100 matches trp-0190 date
  for (const tid of ['trp-0202', 'trp-0208', 'trp-0214', 'trp-0220', 'trp-0226']) {
    const t = data.trips.find((x) => x.id === tid);
    assert.equal(t.fare_cents, 0, `${tid} must be covered by pass`);
    assert.equal(t.charged_from, 'monthly_pass');
  }
  const c100 = data.claims.find((x) => x.id === 'clm-0100');
  const t190 = data.trips.find((x) => x.id === c100.trip_id);
  assert.equal(c100.charge_date, t190.tapped_at.slice(0, 10));
});

test('11. repeated equal actions keep distinct record bodies (no duplicate_records collision)', () => {
  const { canonical } = (() => {
    const fn = (x) => Array.isArray(x) ? x.map(fn) : (x && typeof x === 'object' ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, fn(x[k])])) : x);
    return { canonical: fn };
  })();
  const assertNoDuplicateBodies = (d) => {
    const recs = plugin.records(d);
    const fps = recs.map((x) => JSON.stringify(canonical(Object.fromEntries(Object.entries(x).filter(([k]) => !['id', 'uid'].includes(k))))));
    assert.equal(fps.length, new Set(fps).size, 'Duplicate record bodies detected (ignoring id/uid)');
  };

  let data = freshMin();
  const ctx = { virtual_now: CLOCK.initial_time, binding: BINDING };

  // Buy same ticket twice + void both
  const tk1 = plugin.handleTool(ctx, data, 'bayride.ticket.purchase', { ticket_type: 'one_way', route_id: 'CR-Worcester', origin_stop_id: 'place-sstat', destination_stop_id: 'place-WML-0214' }).result.ticket_id;
  const tk2 = plugin.handleTool(ctx, data, 'bayride.ticket.purchase', { ticket_type: 'one_way', route_id: 'CR-Worcester', origin_stop_id: 'place-sstat', destination_stop_id: 'place-WML-0214' }).result.ticket_id;
  plugin.handleTool(ctx, data, 'bayride.ticket.void', { ticket_id: tk1 });
  plugin.handleTool(ctx, data, 'bayride.ticket.void', { ticket_id: tk2 });
  assertNoDuplicateBodies(data);

  // Submit & withdraw claim twice on same trip
  const cl1 = plugin.handleTool(ctx, data, 'bayride.claim.submit', { trip_id: 'trp-0900', charge_date: '2026-11-16', route_id: 'Red', stop_id: 'place-pktrm', amount_cents: 240, reason: 'duplicate_tap' }).result.claim_id;
  plugin.handleTool(ctx, data, 'bayride.claim.withdraw', { claim_id: cl1 });
  const cl2 = plugin.handleTool(ctx, data, 'bayride.claim.submit', { trip_id: 'trp-0900', charge_date: '2026-11-16', route_id: 'Red', stop_id: 'place-pktrm', amount_cents: 240, reason: 'duplicate_tap' }).result.claim_id;
  plugin.handleTool(ctx, data, 'bayride.claim.withdraw', { claim_id: cl2 });
  assertNoDuplicateBodies(data);

  // Schedule & cancel Auto-pay pass twice
  const ps1 = plugin.handleTool(ctx, data, 'bayride.pass.schedule', { card_id: 'card-charlie-main', pass_type: 'commuter_rail_monthly', zone: '4', valid_month: '2026-12', auto_pay: true }).result.pass_id;
  plugin.handleTool(ctx, data, 'bayride.pass.cancel', { pass_id: ps1 });
  const ps2 = plugin.handleTool(ctx, data, 'bayride.pass.schedule', { card_id: 'card-charlie-main', pass_type: 'commuter_rail_monthly', zone: '4', valid_month: '2026-12', auto_pay: true }).result.pass_id;
  plugin.handleTool(ctx, data, 'bayride.pass.cancel', { pass_id: ps2 });
  assertNoDuplicateBodies(data);

  // Create & delete commute twice
  const sb1 = plugin.handleTool(ctx, data, 'bayride.subscription.create', { label: 'Morning Orange', route_id: 'Orange', stop_id: 'place-state', window: 'morning_commute' }).result.id;
  plugin.handleTool(ctx, data, 'bayride.subscription.delete', { id: sb1 });
  const sb2 = plugin.handleTool(ctx, data, 'bayride.subscription.create', { label: 'Morning Orange', route_id: 'Orange', stop_id: 'place-state', window: 'morning_commute' }).result.id;
  plugin.handleTool(ctx, data, 'bayride.subscription.delete', { id: sb2 });
  assertNoDuplicateBodies(data);
});

test('12. duplicate pass prevention, strict claim validation, and pending credit flush on unfreeze/replace', () => {
  let data = freshMin();
  const ctx = { virtual_now: CLOCK.initial_time, binding: BINDING };

  // Refuse buying both a one-time pass AND an Auto-pay pass for the same card & month
  plugin.handleTool(ctx, data, 'bayride.pass.schedule', { card_id: 'card-charlie-main', pass_type: 'monthly_linkpass', valid_month: '2026-12', auto_pay: false });
  assert.throws(
    () => plugin.handleTool(ctx, data, 'bayride.pass.schedule', { card_id: 'card-charlie-main', pass_type: 'monthly_linkpass', valid_month: '2026-12', auto_pay: true }),
    (e) => e.code === 'DUPLICATE_PASS'
  );

  // Claim validation: reject unknown trip, unknown route, excessive amount, and re-claiming an already-approved trip
  assert.throws(() => plugin.handleTool(ctx, data, 'bayride.claim.submit', { trip_id: 'nope', charge_date: '2026-11-16', route_id: 'Red', stop_id: 'place-pktrm', amount_cents: 240, reason: 'x' }), (e) => e.code === 'NOT_FOUND');
  assert.throws(() => plugin.handleTool(ctx, data, 'bayride.claim.submit', { charge_date: '2026-11-16', route_id: 'ZZ', stop_id: 'place-pktrm', amount_cents: 240, reason: 'x' }), (e) => e.code === 'NOT_FOUND');
  assert.throws(() => plugin.handleTool(ctx, data, 'bayride.claim.submit', { trip_id: 'trp-0900', charge_date: '2026-11-16', route_id: 'Red', stop_id: 'place-pktrm', amount_cents: 50000, reason: 'x' }), (e) => e.code === 'INVALID_CLAIM_AMOUNT');

  // Pending refund flushed cleanly when card is unfrozen (not lost!) and NEVER credited to a replaced card
  const balBefore = data.cards.find((x) => x.id === 'card-charlie-main').balance_cents;
  plugin.handleTool(ctx, data, 'bayride.claim.submit', { trip_id: 'trp-0900', charge_date: '2026-11-16', route_id: 'Red', stop_id: 'place-pktrm', amount_cents: 240, reason: 'gate_double_charge' });
  plugin.handleTool(ctx, data, 'bayride.card.freeze', { card_id: 'card-charlie-main' });
  data = plugin.applyEvent(ctx, data, {
    event_id: 'evt-pend-ref',
    at: '2026-11-18T09:00:00-05:00',
    operation: 'bayride.claim.decided',
    payload: { match_by: { trip_id: 'trp-0900' }, decision: 'approved', refund_cents: 240 },
  });
  assert.equal(plugin.handleTool(ctx, data, 'bayride.card.list', {}).result.pending_credit_cents, 240);
  // Already-approved trip cannot be claimed again!
  assert.throws(
    () => plugin.handleTool(ctx, data, 'bayride.claim.submit', { trip_id: 'trp-0900', charge_date: '2026-11-16', route_id: 'Red', stop_id: 'place-pktrm', amount_cents: 240, reason: 'again' }),
    (e) => e.code === 'CLAIM_ALREADY_APPROVED'
  );
  // Unfreezing card-charlie-main pays the pending $2.40 credit immediately!
  const unfr = plugin.handleTool(ctx, data, 'bayride.card.unfreeze', { card_id: 'card-charlie-main' }).result;
  assert.equal(unfr.applied_pending_credit_cents, 240);
  assert.equal(unfr.balance_cents, balBefore + 240);
  assert.equal(plugin.handleTool(ctx, data, 'bayride.card.list', {}).result.pending_credit_cents, 0);
});

test('13. Weekend Pass Sat/Sun-only & no ferry, Round Trip end-of-day validity, and Auto-pay Dec 1 renewal', () => {
  const data = freshFull();
  const wedCtx = { virtual_now: '2026-11-18T08:00:00-05:00', binding: BINDING }; // Wednesday
  const satCtx = { virtual_now: '2026-11-21T09:00:00-05:00', binding: BINDING }; // Saturday
  const sunEveCtx = { virtual_now: '2026-11-22T20:00:00-05:00', binding: BINDING }; // Sunday evening
  const monCtx = { virtual_now: '2026-11-23T01:00:00-05:00', binding: BINDING }; // Monday

  // Weekend Pass refused on ferry
  assert.throws(
    () => plugin.handleTool(wedCtx, data, 'bayride.ticket.purchase', { ticket_type: 'weekend_pass', route_id: 'Boat-F4', origin_stop_id: 'Boat-Charlestown', destination_stop_id: 'Boat-Long-South' }),
    (e) => e.code === 'INVALID_TICKET_TYPE'
  );
  // Weekend Pass refused on Wednesday activation; succeeds on Saturday & stays active through Sunday evening!
  const wkId = plugin.handleTool(wedCtx, data, 'bayride.ticket.purchase', { ticket_type: 'weekend_pass', route_id: 'CR-Worcester', origin_stop_id: 'place-sstat', destination_stop_id: 'place-WML-0214' }).result.ticket_id;
  assert.throws(() => plugin.handleTool(wedCtx, data, 'bayride.ticket.activate', { ticket_id: wkId }), (e) => e.code === 'WEEKEND_PASS_WEEKDAY_REJECTED');
  plugin.handleTool(satCtx, data, 'bayride.ticket.activate', { ticket_id: wkId });
  assert.equal(plugin.handleTool(sunEveCtx, data, 'bayride.ticket.list', {}).result.items.find((x) => x.id === wkId).status, 'activated');
  assert.equal(plugin.handleTool(monCtx, data, 'bayride.ticket.list', {}).result.items.find((x) => x.id === wkId).status, 'used');

  // Round-Trip ticket stays activated past 3 hours (through end of day) for return ride
  const rtId = plugin.handleTool(wedCtx, data, 'bayride.ticket.purchase', { ticket_type: 'round_trip', route_id: 'CR-Worcester', origin_stop_id: 'place-sstat', destination_stop_id: 'place-WML-0214' }).result.ticket_id;
  plugin.handleTool(wedCtx, data, 'bayride.ticket.activate', { ticket_id: rtId });
  const wedEveningCtx = { virtual_now: '2026-11-18T18:30:00-05:00', binding: BINDING };
  assert.equal(plugin.handleTool(wedEveningCtx, data, 'bayride.ticket.list', {}).result.items.find((x) => x.id === rtId).status, 'activated');

  // Auto-pay pass automatically renews on Dec 1 and can be cancelled on Dec 1 without error
  const dec1Ctx = { virtual_now: '2026-12-01T08:00:00-05:00', binding: BINDING };
  const decCards = plugin.handleTool(dec1Ctx, data, 'bayride.card.list', {}).result;
  const decPass = decCards.passes.find((p) => p.valid_month === '2026-12' && p.status === 'active');
  assert.ok(decPass, 'Auto-pay pass must automatically renew and be active on Dec 1');
  const cancelRes = plugin.handleTool(dec1Ctx, data, 'bayride.pass.cancel', { pass_id: decPass.id }).result;
  assert.equal(cancelRes.auto_renew_cancelled, true);
});

test('14. Cancel Auto-pay permanently stops renewal across future months until explicitly re-enrolled', () => {
  const novCtx = { virtual_now: '2026-11-18T08:00:00-05:00', binding: BINDING };
  const decCtx = { virtual_now: '2026-12-02T08:00:00-05:00', binding: BINDING };
  const janCtx = { virtual_now: '2027-01-02T08:00:00-05:00', binding: BINDING };

  // Case A: cancel active November Auto-pay pass -> nothing renews in December or January (never falls back to October Zone 4 pass)
  const d1 = freshFull();
  plugin.handleTool(novCtx, d1, 'bayride.pass.cancel', { pass_id: 'pass-2026-11' });
  const decPasses1 = plugin.handleTool(decCtx, d1, 'bayride.card.list', {}).result.passes;
  assert.equal(decPasses1.filter((p) => p.valid_month === '2026-12').length, 0, 'Must NOT renew into December from older October pass');
  const janPasses1 = plugin.handleTool(janCtx, d1, 'bayride.card.list', {}).result.passes;
  assert.equal(janPasses1.filter((p) => p.valid_month === '2027-01').length, 0, 'Must NOT renew into January from older September pass');

  // Case B: schedule December Auto-pay pass and cancel it -> nothing renews in December or January (never falls back to November)
  const d2 = freshFull();
  const decId = plugin.handleTool(novCtx, d2, 'bayride.pass.schedule', {
    card_id: 'card-charlie-main',
    pass_type: 'monthly_linkpass',
    valid_month: '2026-12',
    auto_pay: true,
  }).result.pass_id;
  plugin.handleTool(novCtx, d2, 'bayride.pass.cancel', { pass_id: decId });
  const decPasses2 = plugin.handleTool(decCtx, d2, 'bayride.card.list', {}).result.passes.filter((p) => p.valid_month === '2026-12' && p.status === 'active');
  assert.equal(decPasses2.length, 0, 'Cancelled December pass must not be active');
  const janPasses2 = plugin.handleTool(janCtx, d2, 'bayride.card.list', {}).result.passes.filter((p) => p.valid_month === '2027-01' && p.status === 'active');
  assert.equal(janPasses2.length, 0, 'January must NOT renew from November after cancelling scheduled December pass');

  // Case C: re-enrolling in Auto-pay for December resumes renewal cleanly into January
  plugin.handleTool(novCtx, d1, 'bayride.pass.schedule', {
    card_id: 'card-charlie-main',
    pass_type: 'local_bus_monthly',
    valid_month: '2026-12',
    auto_pay: true,
  });
  const janPasses3 = plugin.handleTool(janCtx, d1, 'bayride.card.list', {}).result.passes.filter((p) => p.valid_month === '2027-01' && p.status === 'active');
  assert.equal(janPasses3.length, 1);
  assert.equal(janPasses3[0].pass_type, 'local_bus_monthly');
});

test('15. Full-day MBTA timetable coverage across Red Line and every active route station', () => {
  const data = freshFull();
  const ctx = { virtual_now: CLOCK.initial_time, binding: BINDING };

  // Red Line southbound weekday departures at Alewife, Harvard, Park Street, South Station span the full day
  for (const stopId of ['place-alfcl', 'place-harsq', 'place-pktrm', 'place-sstat']) {
    const items = plugin.handleTool(ctx, data, 'bayride.schedule.get', {
      route_id: 'Red',
      stop_id: stopId,
      direction_id: 0,
      service_day: 'weekday',
    }).result.items;
    assert.ok(items.length >= 12, `Expected >=12 weekday southbound departures at ${stopId}, got ${items.length}`);
    assert.ok(items[0].departure_time < '06:00', `Expected early morning first train at ${stopId}, got ${items[0].departure_time}`);
    assert.ok(items[items.length - 1].departure_time >= '21:00', `Expected late evening train at ${stopId}, got ${items[items.length - 1].departure_time}`);
  }
});

test('16. Exact MBTA API stop lists on Green B/C/E, CR-Providence, Bus 23/39, and Boat-F2H', () => {
  const data = freshFull();
  const ctx = { virtual_now: CLOCK.initial_time, binding: BINDING };
  const byId = new Map(data.routes.map((r) => [r.id, r]));

  assert.equal(byId.get('Green-B').stop_ids.length, 23);
  assert.ok(!byId.get('Green-B').stop_ids.includes('place-mdftf'));
  assert.ok(!byId.get('Green-B').stop_ids.includes('place-balsq'));
  assert.equal(byId.get('Green-C').stop_ids.length, 19);
  assert.equal(byId.get('Green-E').stop_ids.length, 25);
  assert.ok(!byId.get('Green-E').stop_ids.includes('place-unsqu'));
  assert.equal(byId.get('CR-Providence').stop_ids.length, 17);
  assert.ok(!byId.get('CR-Providence').stop_ids.includes('place-DB-2240')); // Uphams Corner (Fairmount Line)
  assert.ok(!byId.get('CR-Providence').stop_ids.includes('place-DB-2205')); // Morton Street (Fairmount Line)
  assert.equal(byId.get('23').stop_ids.length, 58);
  assert.equal(byId.get('39').stop_ids.length, 84);
  assert.equal(byId.get('Boat-F2H').stop_ids.length, 5);
  assert.ok(byId.get('Boat-F2H').stop_ids.includes('Boat-Rowes'));

  // Buying a ticket from Uphams Corner (Fairmount) to Providence on CR-Providence MUST be rejected
  assert.throws(
    () => plugin.handleTool(ctx, data, 'bayride.ticket.purchase', {
      ticket_type: 'one_way',
      route_id: 'CR-Providence',
      origin_stop_id: 'place-DB-2240',
      destination_stop_id: 'place-NEC-1851',
    }),
    (e) => e.code === 'INVALID_ROUTE_PAIR'
  );
});

test('17. Official MBTA monthly ferry pass pricing ($90/$214/$232/$319) and strict tier-scoped coverage', () => {
  const data = freshFull();
  const novCtx = { virtual_now: '2026-11-18T08:00:00-05:00', binding: BINDING };
  const decCtx = { virtual_now: '2026-12-05T09:00:00-05:00', binding: BINDING };

  // Official MBTA ferry monthly pass prices in both November (no 50% ferry promo) and December
  for (const asOf of ['2026-11-18', '2026-12-05']) {
    const fHingham = plugin.handleTool(novCtx, data, 'bayride.fare.lookup', { mode: 'ferry', route_id: 'Boat-F1', as_of: asOf }).result.fare;
    assert.equal(fHingham.monthly_pass_cents, 31900);
    assert.equal(fHingham.monthly_pass_type, 'hingham_hull_ferry_monthly');
    const fLynn = plugin.handleTool(novCtx, data, 'bayride.fare.lookup', { mode: 'ferry', route_id: 'Boat-Lynn', as_of: asOf }).result.fare;
    assert.equal(fLynn.monthly_pass_cents, 23200);
    assert.equal(fLynn.monthly_pass_type, 'lynn_ferry_monthly');
    const fWinthrop = plugin.handleTool(novCtx, data, 'bayride.fare.lookup', { mode: 'ferry', route_id: 'Boat-F6', as_of: asOf }).result.fare;
    assert.equal(fWinthrop.monthly_pass_cents, 21400);
    assert.equal(fWinthrop.monthly_pass_type, 'winthrop_quincy_ferry_monthly');
    const fInner = plugin.handleTool(novCtx, data, 'bayride.fare.lookup', { mode: 'ferry', route_id: 'Boat-F4', as_of: asOf }).result.fare;
    assert.equal(fInner.monthly_pass_cents, 9000);
    assert.equal(fInner.monthly_pass_type, 'inner_harbor_ferry_monthly');
  }

  // An Inner Harbor $90 ferry pass covers Charlestown (Boat-F4) at $0.00, but NEVER makes a Hingham (Boat-F1) trip free!
  plugin.handleTool(novCtx, data, 'bayride.pass.cancel', { pass_id: 'pass-2026-11' });
  const ihPass = plugin.handleTool(novCtx, data, 'bayride.pass.schedule', {
    card_id: 'card-charlie-main',
    pass_type: 'inner_harbor_ferry_monthly',
    valid_month: '2026-12',
    auto_pay: false,
  }).result;
  assert.equal(ihPass.price_cents, 9000);

  let d = plugin.applyEvent(decCtx, data, {
    event_id: 'evt-ferry-inner',
    at: '2026-12-05T09:10:00-05:00',
    operation: 'bayride.trip.recorded',
    payload: { trip_id: 'trp-ferry-inner', route_id: 'Boat-F4', stop_id: 'Boat-Charlestown', mode: 'ferry' },
  });
  assert.equal(d.trips.find((t) => t.id === 'trp-ferry-inner').fare_cents, 0);
  assert.equal(d.trips.find((t) => t.id === 'trp-ferry-inner').charged_from, 'monthly_pass');

  d = plugin.applyEvent(decCtx, d, {
    event_id: 'evt-ferry-hingham',
    at: '2026-12-05T13:00:00-05:00',
    operation: 'bayride.trip.recorded',
    payload: { trip_id: 'trp-ferry-hingham', route_id: 'Boat-F1', stop_id: 'Boat-Hingham', mode: 'ferry' },
  });
  assert.equal(d.trips.find((t) => t.id === 'trp-ferry-hingham').fare_cents, 975);
  assert.equal(d.trips.find((t) => t.id === 'trp-ferry-hingham').charged_from, 'stored_value');
});

