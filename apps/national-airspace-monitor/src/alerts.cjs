'use strict';
// Alert records and Mail copies. An alert is part of the business change that caused it (an Infra event, or a corpus
// event when the seed history is built). Rules per traveler and event (matching rules: src/matching.cjs):
//  - issue, extend, revise: when the preferences allow, one alert per saved trip with newly affected legs (legs
//    already alerted for this event are not alerted again). When no trip alert is raised and the traveler follows
//    the airport and has had no alert for this event yet, one followed-airport alert. The first alert of a traveler
//    for an event has kind "issued", later ones "updated".
//  - cancel, reopen, end, clear: one "cleared" alert for each trip or followed airport alerted earlier for the event.
// When the traveler has email on, a Mail copy is queued in the outbox (status pending_delivery). src/publisher.cjs
// publishes it through Messaging and records the outcome with nam.notification.delivery_recorded. A failed delivery
// never removes or changes the alert or the event.
const { ms, nextId } = require('./util.cjs');
const M = require('./matching.cjs');
const C = require('./corpus.cjs');

const LABEL = { ground_stop: 'Ground stop', ground_delay_program: 'Ground delay program', closure: 'Closure', delay: 'Delays', deicing: 'Deicing', airspace_flow_program: 'Airspace flow program' };
const NOUN = { ground_stop: 'a ground stop', ground_delay_program: 'a ground delay program', closure: 'a closure', delay: 'delays', deicing: 'deicing' };

function zoneOf(code) { const a = C.corpus().airportByCode.get(code); return a && a.tz ? a.tz : 'UTC'; }
function clock(t, code) {
  const f = new Intl.DateTimeFormat('en-US', { timeZone: zoneOf(code), hour: 'numeric', minute: '2-digit', timeZoneName: 'short' });
  return f.format(new Date(ms(t)));
}
function dayName(t, code) { return new Intl.DateTimeFormat('en-US', { timeZone: zoneOf(code), month: 'short', day: 'numeric' }).format(new Date(ms(t))); }
const place = code => { const a = C.corpus().airportByCode.get(code); return a && a.name ? `${a.name} (${code})` : code; };

function describe(v, now) {
  const at = place(v.airport), code = v.airport, reason = v.reason ? ` Reason: ${v.reason}.` : '';
  const until = v.end ? ` until ${clock(v.end, code)}` : '';
  const started = ms(v.start) > ms(now) ? ` from ${clock(v.start, code)} (${dayName(v.start, code)})` : '';
  switch (v.kind) {
    case 'ground_stop': return `A ground stop is in effect at ${at}${started}${until}.${reason}` + (v.scope && v.scope.code !== 'full' ? ` Scope: ${v.scope.code}${v.scope.qualifier ? ' (' + v.scope.qualifier + ')' : ''}.` : '');
    case 'ground_delay_program': return `A ground delay program is in effect at ${at}${started || ` from ${clock(v.start, code)}`}${until}` +
      (v.avg_delay_min !== null ? `, average delay ${v.avg_delay_min} min` : '') + (v.max_delay_min !== null ? `, maximum ${v.max_delay_min} min` : '') + `.${reason}`;
    case 'closure': return `${at} is closed${started || ` from ${clock(v.start, code)} (${dayName(v.start, code)})`}${v.end ? ` until ${clock(v.end, code)} (${dayName(v.end, code)})` : ''}. ` +
      `Scope: ${v.scope.code}. Closure text: ${v.reason_text || v.reason}`;
    case 'delay': return `${v.direction === 'departure' ? 'Departure' : 'Arrival'} delays at ${at}` +
      (v.min_delay_min !== null || v.max_delay_min !== null ? ` of ${v.min_delay_min !== null ? v.min_delay_min + ' to ' : 'up to '}${v.max_delay_min} min` : '') + (v.trend ? `, ${v.trend}` : '') + `.${reason}`;
    case 'deicing': return `Deicing is in progress at ${at}.`;
    default: return `${LABEL[v.kind]} at ${at}.`;
  }
}
function legLine(trip, l) {
  const leg = trip.legs.find(x => x.leg_id === l.leg_id);
  const verb = l.side === 'departure' ? 'departs' : 'arrives';
  return `Leg ${leg.from} to ${leg.to}${leg.carrier ? ' (' + leg.carrier + (leg.flight_number ? ' ' + leg.flight_number : '') + ')' : ''} ${verb} ${l.airport} at ${clock(l.time, l.airport)} on ${dayName(l.time, l.airport)}.`;
}
function compose(v, now, kind, target, trip) {
  const code = v.airport, label = LABEL[v.kind];
  if (kind === 'cleared') {
    const how = v.kind === 'delay' ? 'have ended' : v.ended_reason === 'cancelled' || v.cancelled_at ? 'was cancelled' : 'has ended';
    const title = `${label} at ${code} ${how}`;
    const detail = `The ${label.toLowerCase()} at ${place(code)} ${how} (${clock(now, code)} on ${dayName(now, code)}).` + (trip ? ` It earlier affected your saved trip "${trip.name}".` : '');
    return { title, detail };
  }
  const head = describe(v, now);
  if (trip) {
    const first = target.legs[0];
    const verb = v.kind === 'delay' ? (kind === 'updated' ? 'now affect' : 'affect') : (kind === 'updated' ? 'now affects' : 'affects');
    const title = `${label} at ${code} ${verb} your trip on ${dayName(first.time, first.airport)}`;
    return { title, detail: `${head}\nYour saved trip "${trip.name}":\n${target.legs.map(l => legLine(trip, l)).join('\n')}` };
  }
  return { title: `${label} at ${code}, an airport you follow`, detail: head };
}

function record(t, now, fields) {
  const a = { alert_id: nextId(t.counters, 'al-' + t.account_id.replace('nam-traveler-', '')), at: now, acknowledged_at: null, notification_id: null, ...fields };
  t.alerts.push(a);
  return a;
}
function queue(outbox, counters, t, a, now) {
  if (!t.preferences.email) return null;
  const n = { notification_id: nextId(counters, 'nt'), account_id: t.account_id, alert_id: a.alert_id, time: now, recipient_person_id: t.owner_person_id,
    title: a.title.slice(0, 200), body: (a.detail + `\n\nSee ${a.trip_id ? 'Account > Saved trips > ' + a.trip_id : 'the airport page for ' + a.airport} in National Airspace Monitor.`).slice(0, 20000),
    route_id: a.trip_id ? 'account-trip' : 'airport', object_id: a.trip_id || a.airport, status: 'pending_delivery', outcome: null };
  outbox.push(n);
  a.notification_id = n.notification_id;
  return n;
}

// Applies one event step (trigger: issue, extend, revise, update, cancel, reopen, end, clear) for every traveler.
// v is the event view at now. Returns the new alerts. notify: { outbox, counters } to queue Mail copies, or null.
function step(travelers, v, now, trigger, notify) {
  const created = [];
  const clearing = ['cancel', 'reopen', 'end', 'clear'].includes(trigger);
  for (const t of travelers) {
    const prior = t.alerts.filter(a => a.event_id === v.event_id);
    const add = (kind, target, trip) => {
      const text = compose(v, now, kind, target, trip);
      const a = record(t, now, { kind, trigger, event_id: v.event_id, event_kind: v.kind, airport: v.airport, reason: trip ? 'saved_trip' : 'followed_airport',
        trip_id: trip ? trip.trip_id : null, legs: target && target.legs ? target.legs : [], ...text });
      if (notify) queue(notify.outbox, notify.counters, t, a, now);
      created.push(a);
    };
    if (clearing) {
      const done = new Set(prior.filter(a => a.kind === 'cleared').map(a => a.trip_id || 'airport'));
      const targets = [...new Set(prior.filter(a => a.kind !== 'cleared').map(a => a.trip_id || 'airport'))].filter(k => !done.has(k));
      for (const k of targets) add('cleared', null, k === 'airport' ? null : t.trips.find(x => x.trip_id === k) || { trip_id: k, name: k, legs: [] });
      continue;
    }
    const ev = M.evaluate(t, v, now);
    if (!ev.preferences.ok) continue;
    const seen = new Set(prior.flatMap(a => a.legs.map(l => `${a.trip_id}|${l.leg_id}|${l.side}`)));
    let first = prior.length === 0, any = false;
    for (const x of ev.trips) {
      const legs = x.legs.filter(l => !seen.has(`${x.trip_id}|${l.leg_id}|${l.side}`));
      if (!legs.length) continue;
      add(first ? 'issued' : 'updated', { legs }, t.trips.find(tr => tr.trip_id === x.trip_id));
      first = false; any = true;
    }
    if (!any && ev.followed && prior.length === 0) add('issued', null, null);
  }
  return created;
}

// Seed history: the same rules over corpus events up to the seed time (issue at visible_from, each later revision,
// and the cancellation once its advisory was sent). No Mail copies: the history predates the run.
function history(travelers, until) {
  const steps = [];
  for (const e of C.corpus().events) {
    if (ms(e.visible_from) > ms(until)) continue;
    steps.push({ at: e.visible_from, e, trigger: 'issue' });
    for (const r of e.revisions) if (ms(r.at) > ms(e.visible_from) && ms(r.at) <= ms(until)) steps.push({ at: r.at, e, trigger: 'revise' });
    if (e.cancel_known_at && ms(e.cancel_known_at) <= ms(until)) steps.push({ at: e.cancel_known_at, e, trigger: 'cancel' });
  }
  steps.sort((a, b) => ms(a.at) - ms(b.at) || a.e.event_id.localeCompare(b.e.event_id) || ['issue', 'revise', 'cancel'].indexOf(a.trigger) - ['issue', 'revise', 'cancel'].indexOf(b.trigger));
  for (const s of steps) {
    const v = C.eventView(s.e, s.at);
    if (v) step(travelers, v, s.at, s.trigger, null);
  }
}
module.exports = { step, history, compose, describe, clock, LABEL };
