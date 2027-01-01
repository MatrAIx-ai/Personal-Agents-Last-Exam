'use strict';
// Trusted scenario driver. It is never exposed through the browser or Agent tool catalog.
const {instant, statusTime, terminal} = require('../src/domain.cjs');
function nextAction(snapshot, scenario) {
  const {data, virtual_now: now, epoch} = snapshot;
  const trip = data.trips.find(t => !terminal.has(t.status));
  const atLeast = at => Date.parse(at) < Date.parse(now) ? now : at;
  function event(operation, payload, at, suffix) {
    return {name: 'env.apply_event', args: {event: {event_id: 'demo-' + epoch + '-' + suffix, at: atLeast(at), operation, payload}}};
  }
  if (!trip) {
    const failed = data.trips.find(t => !t.provenance && t.status === 'unavailable');
    if (scenario === 'unavailable-retry' && failed && !data.supply_available) return event('uber.supply.set', {available: true}, instant(failed.updated_at, 30), failed.id + '-restore');
    return null;
  }
  const quote = data.quotes.find(q => q.id === trip.quote_id);
  const transition = (status, at) => event('uber.ride.transition', {trip_id: trip.id, status, ...(status === 'matched' ? {driver_id: data.config.driver_id} : {})}, at, trip.id + '-' + status);
  if (trip.status === 'scheduled') {
    if (['free-cancellation', 'paid-cancellation'].includes(scenario)) {
      const virtual_now = instant(trip.scheduled_pickup_at, scenario === 'free-cancellation' ? -3600 : -3599);
      if (Date.parse(now) >= Date.parse(virtual_now)) return null;
      return {name: 'env.advance_time', args: {virtual_now, request_id: 'demo-' + epoch + '-' + trip.id + '-reserved-cancel-window'}};
    }
    return transition('requested', require('../src/domain.cjs').dispatchTime(data, trip));
  }
  if (trip.status === 'requested') {
    if (scenario === 'unavailable-retry' && trip.id === data.trips.find(t => !t.provenance)?.id) {
      if (data.supply_available) return event('uber.supply.set', {available: false}, now, trip.id + '-no-supply');
      return transition('unavailable', instant(trip.updated_at, 30));
    }
    if (!data.supply_available) return event('uber.supply.set', {available: true}, now, trip.id + '-supply');
    return transition('matched', instant(trip.updated_at, 30));
  }
  if (trip.status === 'matched' && scenario === 'driver-cancellation' && trip.id === data.trips.find(t => !t.provenance)?.id) return transition('driver_cancelled', instant(trip.updated_at, 30));
  if (trip.status === 'matched') return transition('arriving', instant(trip.updated_at, 30));
  if (trip.status === 'arriving') {
    const matched = statusTime(trip, 'matched');
    if (['free-cancellation', 'paid-cancellation'].includes(scenario)) {
      const virtual_now = instant(matched, scenario === 'free-cancellation' ? 120 : 121);
      if (Date.parse(now) >= Date.parse(virtual_now)) return null;
      return {name: 'env.advance_time', args: {virtual_now, request_id: 'demo-' + epoch + '-' + trip.id + '-cancel-window'}};
    }
    return transition('arrived', instant(matched, quote.pickup_eta_s));
  }
  if (trip.status === 'arrived') return transition('in_progress', new Date(Math.max(Date.parse(instant(trip.updated_at, 30)), Date.parse(trip.scheduled_pickup_at || trip.updated_at))).toISOString());
  if (trip.status === 'in_progress') return transition('completed', instant(trip.updated_at, quote.duration_s));
  return null;
}
function startDriver(infra, scenario, stepMs = 3000, onError = console.error) {
  let timer, stopped = false, pending = Promise.resolve();
  async function tick() {
    if (stopped) return;
    try {
      const state = await infra.call('env.snapshot');
      const action = nextAction(state.snapshot, scenario);
      if (action) {
        const r = await infra.call(action.name, {...action.args, expected_version: state.version});
        if (!['committed', 'stale_version'].includes(r.status)) throw new Error(JSON.stringify(r));
      }
    } catch (error) { onError(error); }
    if (!stopped) timer = setTimeout(() => { pending = tick(); }, stepMs);
  }
  timer = setTimeout(() => { pending = tick(); }, stepMs);
  return async () => { stopped = true; clearTimeout(timer); await pending; };
}
module.exports = {nextAction, startDriver};
