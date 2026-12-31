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
    if (scenario === 'unavailable-retry' && failed && !data.supply_available) return event('lyft.supply.set', {available: true}, instant(failed.updated_at, 30), failed.id + '-restore');
    return null;
  }
  const quote = data.quotes.find(q => q.id === trip.quote_id);
  const transition = (status, at) => event('lyft.ride.transition', {trip_id: trip.id, status, ...(status === 'matched' ? {driver_id: data.config.driver_id} : {})}, at, trip.id + '-' + status);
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
      if (data.supply_available) return event('lyft.supply.set', {available: false}, now, trip.id + '-no-supply');
      return transition('unavailable', instant(trip.updated_at, 30));
    }
    if (!data.supply_available || data.unavailable_products.includes(quote.ride_type)) return transition('unavailable', instant(trip.updated_at, 30));
    return transition('matched', instant(trip.updated_at, 30));
  }
  if (trip.status === 'matched' && scenario === 'driver-cancellation' && trip.id === data.trips.find(t => !t.provenance)?.id) return transition('driver_cancelled', instant(trip.updated_at, 30));
  if (trip.status === 'matched') {
    const delay = quote.ride_type === 'wait_save' && scenario.endsWith('-cancellation') ? 0 : 30;
    return transition('arriving', instant(trip.updated_at, delay));
  }
  if (trip.status === 'arriving') {
    const matched = statusTime(trip, 'matched');
    if (['free-cancellation', 'paid-cancellation'].includes(scenario)) {
      const virtual_now = instant(quote.ride_type === 'wait_save' ? trip.created_at : matched, data.config.free_cancel_s + (scenario === 'free-cancellation' ? 0 : 1));
      if (Date.parse(now) >= Date.parse(virtual_now)) return null;
      return {name: 'env.advance_time', args: {virtual_now, request_id: 'demo-' + epoch + '-' + trip.id + '-cancel-window'}};
    }
    return transition('arrived', instant(matched, quote.pickup_eta_s));
  }
  if (trip.status === 'arrived') return transition('in_progress', new Date(Math.max(Date.parse(instant(trip.updated_at, 30)), Date.parse(trip.scheduled_pickup_at || trip.updated_at))).toISOString());
  if (trip.status === 'in_progress') return transition('completed', instant(statusTime(trip,'in_progress'), trip.changes?.at(-1).duration_s ?? quote.duration_s));
  return null;
}
// Human-paced demos advance the virtual clock between lifecycle events.
// The same ride can also be replayed directly from its transition timestamps.
function sampleMotion(state, action) {
  const status=action?.args.event?.payload.status;
  if (!['arrived','completed'].includes(status)) return action;
  const {data,virtual_now}=state.snapshot;
  const trip=data.trips.find(t=>!terminal.has(t.status));
  const begin=Date.parse(statusTime(trip,status==='arrived'?'matched':'in_progress'));
  const end=Date.parse(action.args.event.at), now=Date.parse(virtual_now);
  const q=data.quotes.find(q=>q.id===trip.quote_id);
  const steps=status==='arrived'?4:8;
  const samples=Array.from({length:steps-1},(_,i)=>begin+Math.floor((end-begin)*(i+1)/steps));
  if(status==='completed' && q.stop_id) samples.push(begin+q.stop_after_s*1000,begin+(q.stop_after_s+q.stop_wait_s)*1000);
  const next=samples.sort((a,b)=>a-b).find(at=>at>now && at<end);
  if(!next) return action;
  return {name:'env.advance_time',args:{virtual_now:new Date(next).toISOString(),
    request_id:'motion-'+state.version.epoch+'-'+trip.id+'-'+next}};
}
function startDriver(infra, scenario, stepMs = 3000, onError = console.error) {
  let timer, stopped = false, pending = Promise.resolve(), reservationKey, releaseAt;
  async function tick() {
    if (stopped) return;
    try {
      const state = await infra.call('env.snapshot');
      // Give a human time to manage a reservation before the accelerated clock jumps.
      // Scripted event replay uses nextAction directly and never waits on wall time.
      const scheduled = state.snapshot.data.trips.find(t => t.status === 'scheduled');
      const key = scheduled && [state.version.epoch, scheduled.id, scheduled.scheduled_pickup_at].join('/');
      if (key !== reservationKey) {
        reservationKey = key;
        releaseAt = Date.now() + 60000;
      }
      let action = scheduled && Date.now() < releaseAt ? null : nextAction(state.snapshot, scenario);
      if (stepMs>=1000) action=sampleMotion(state,action);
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
module.exports = {nextAction, startDriver, sampleMotion};
