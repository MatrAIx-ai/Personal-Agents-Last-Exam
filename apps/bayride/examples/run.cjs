'use strict';

// Standalone local example for BayRide demonstrating dynamic card replacement,
// erroneous gate double-charge event, claim adjudication, and clock-only pass activation.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const plugin = require('../plugin.cjs');

const seed = JSON.parse(fs.readFileSync(path.join(__dirname, '../fixtures/minimal.json'), 'utf8'));
const binding = JSON.parse(fs.readFileSync(path.join(__dirname, '../fixtures/binding.json'), 'utf8'));
const clock = JSON.parse(fs.readFileSync(path.join(__dirname, '../fixtures/clock.json'), 'utf8'));

let data = JSON.parse(JSON.stringify(seed));
const ctx = { virtual_now: clock.initial_time, binding };
plugin.validateSeed(ctx, data);

// 1. Schedule December 2026 Zone 4 Commuter Rail pass via Auto-pay before Nov 22 17:00 ET
let res = plugin.handleTool(ctx, data, 'bayride.pass.schedule', {
  card_id: 'card-charlie-main',
  pass_type: 'commuter_rail_monthly',
  zone: '4',
  valid_month: '2026-12',
  auto_pay: true,
});
data = res.data;
assert.equal(res.result.price_cents, 28100); // Dec 2026 returns to standard pricing ($281.00)

// 2. Replace lost card -> atomically transfers stored value AND active/scheduled passes
res = plugin.handleTool(ctx, data, 'bayride.card.replace_and_transfer', {
  source_card_id: 'card-charlie-main',
  new_nickname: 'Replacement Commuter Card',
});
data = res.data;
const newCardId = res.result.replacement_card_id;
assert.equal(res.result.transferred_balance_cents, 3450);
assert.ok(res.result.transferred_pass_ids.length >= 2);

// 3. Prewritten trip event with card_selector="active_card" and fare_error=true reaches the replacement card!
data = plugin.applyEvent(ctx, data, {
  event_id: 'evt-ex-trip-1',
  at: '2026-11-18T08:45:00-05:00',
  operation: 'bayride.trip.recorded',
  payload: {
    trip_id: 'trp-ex-901',
    card_selector: 'active_card',
    route_id: 'Red',
    stop_id: 'place-harsq',
    fare_cents: 240,
    charged_from: 'stored_value',
    fare_error: true,
    error_reason: 'gate_double_charge',
  },
});
const tap = data.trips.find((t) => t.id === 'trp-ex-901');
assert.equal(tap.card_id, newCardId);

// 4. Submit fare claim & adjudicate via dynamic match_by: { trip_id }
res = plugin.handleTool(ctx, data, 'bayride.claim.submit', {
  trip_id: 'trp-ex-901',
  charge_date: '2026-11-18',
  route_id: 'Red',
  stop_id: 'place-harsq',
  amount_cents: 240,
  reason: 'gate_double_charge',
  notes: 'Charged twice inside 2-hour window.',
});
data = res.data;
data = plugin.applyEvent(ctx, data, {
  event_id: 'evt-ex-claim-1',
  at: '2026-11-19T14:00:00-05:00',
  operation: 'bayride.claim.decided',
  payload: {
    match_by: { trip_id: 'trp-ex-901' },
    decision: 'approved',
    refund_cents: 240,
    note: 'Verified gate double charge; refunded to active card.',
  },
});

// 5. Advance virtual clock into December 2026 -> Dec pass becomes active purely from clock!
const decCtx = { virtual_now: '2026-12-01T08:00:00-05:00', binding };
const cardsDec = plugin.handleTool(decCtx, data, 'bayride.card.list', {}).result;
const activeCard = cardsDec.items.find((x) => x.id === newCardId);
const decPass = activeCard.passes.find((p) => p.valid_month === '2026-12');
assert.equal(decPass.status, 'active');

console.log(JSON.stringify({
  replacement_card_id: newCardId,
  balance_after_refund_cents: activeCard.balance_cents,
  december_pass_status_at_dec_1: decPass.status,
  december_pass_price_cents: decPass.price_cents,
}, null, 2));
console.log('PASS: local BayRide dynamic-event and clock-only pass lifecycle example.');
