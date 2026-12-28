'use strict';
// The timetable as the run sees it: catalog trains with the run's event overlay
// (operator delays and cancellations, fare changes) applied. The overlay lives
// in App state (train_updates, fare_changes); the catalog itself never changes.
const K = require('./catalog.cjs');

const latest = (list, test) => { let hit = null; for (const x of list || []) if (test(x)) hit = x; return hit; };
function trainUpdate(data, key) { return latest(data.train_updates, u => u.train_key === key); }
function fareChange(data, key, fareId) { return latest(data.fare_changes, c => c.train_key === key && c.fare_id === fareId); }

function overlay(data, train) {
  if (!train) return null;
  const update = trainUpdate(data, train.train_key);
  train.service_status = update ? update.status : 'scheduled';
  train.delay = update && update.status === 'delayed'
    ? { delay_minutes: update.delay_minutes, estimated_departure: update.estimated_departure, estimated_arrival: update.estimated_arrival, reason: update.reason }
    : null;
  train.cancellation_reason = update && update.status === 'cancelled' ? update.reason : null;
  for (const fare of train.fares) {
    const change = fareChange(data, train.train_key, fare.id);
    fare.changed_by_event = change ? change.event_id : null;
    if (change) { fare.price_cents = change.price_cents; fare.points = K.pointsForCents(change.price_cents); fare.sold_out = change.sold_out; }
  }
  const open = train.fares.filter(f => !f.sold_out).map(f => f.price_cents);
  train.lowest_cents = open.length ? Math.min(...open) : null;
  return train;
}
const liveTrain = (data, key) => overlay(data, K.getTrain(key));
const liveSearch = (data, from, to, date) => K.searchRoute(from, to, date).map(t => overlay(data, t));

module.exports = { liveTrain, liveSearch, trainUpdate, fareChange };
