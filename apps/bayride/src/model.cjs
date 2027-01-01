'use strict';

const { assertAccountBinding, fail, parseMs } = require('./common.cjs');

function checkUnique(arr, label, accountId = null) {
  const seen = new Set();
  for (const r of arr || []) {
    if (seen.has(r.id)) fail('invalid_seed', `Duplicate ${label} id: ${r.id}`);
    seen.add(r.id);
    if (accountId && r.account_id !== accountId) {
      fail('invalid_seed', `${label} ${r.id} does not belong to account ${accountId}`);
    }
  }
  return seen;
}

function validateSeed(ctx, data) {
  assertAccountBinding(ctx, data);
  const routeIds = checkUnique(data.routes, 'route');
  const stopIds = checkUnique(data.stops, 'stop');
  checkUnique(data.schedules, 'schedule');
  checkUnique(data.alerts, 'alert');
  const cardIds = checkUnique(data.cards, 'card', data.account_id);
  checkUnique(data.passes, 'pass', data.account_id);
  checkUnique(data.trips, 'trip', data.account_id);
  checkUnique(data.tickets, 'ticket', data.account_id);
  checkUnique(data.subscriptions, 'subscription', data.account_id);
  checkUnique(data.claims, 'claim', data.account_id);

  for (const p of data.passes || []) {
    if (!cardIds.has(p.card_id)) fail('invalid_seed', `Pass ${p.id} references unknown card ${p.card_id}`);
    parseMs(p.purchased_at);
    parseMs(p.updated_at);
  }
  for (const t of data.trips || []) {
    if (!cardIds.has(t.card_id)) fail('invalid_seed', `Trip ${t.id} references unknown card ${t.card_id}`);
    parseMs(t.tapped_at);
  }
  for (const tk of data.tickets || []) {
    if (!routeIds.has(tk.route_id)) fail('invalid_seed', `Ticket ${tk.id} references unknown route ${tk.route_id}`);
    if (!stopIds.has(tk.origin_stop_id) || !stopIds.has(tk.destination_stop_id)) {
      fail('invalid_seed', `Ticket ${tk.id} references unknown stop`);
    }
    parseMs(tk.purchased_at);
    parseMs(tk.expires_at);
  }
  for (const sub of data.subscriptions || []) {
    if (!routeIds.has(sub.route_id)) fail('invalid_seed', `Subscription ${sub.id} references unknown route ${sub.route_id}`);
  }
  if (!Array.isArray(data.event_outcomes)) data.event_outcomes = [];
  if (!Array.isArray(data.rejected_taps)) data.rejected_taps = [];
}

function records(data) {
  return [
    ...(data.routes || []),
    ...(data.stops || []),
    ...(data.schedules || []),
    ...(data.alerts || []),
    ...(data.cards || []),
    ...(data.passes || []),
    ...(data.trips || []),
    ...(data.tickets || []),
    ...(data.subscriptions || []),
    ...(data.claims || []),
  ];
}

function objects(data) {
  return records(data).map((r) => r.id);
}

function references() {
  return [];
}

function assetReferences(data) {
  const refs = [
    { asset_id: 'map-subway-2022', object_id: 'Red', object_type: 'route' },
  ];
  for (const s of data.stops || []) {
    if (s.photo_asset_id) {
      refs.push({ asset_id: s.photo_asset_id, object_id: s.id, object_type: 'station' });
    }
  }
  return refs;
}

module.exports = { validateSeed, records, objects, references, assetReferences };
