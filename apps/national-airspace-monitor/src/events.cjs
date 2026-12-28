'use strict';
// Infra events (env.apply_event): the proposal's event operations plus the Mail delivery record. Every handler
// validates first and changes data only when the whole event is accepted, so a refused event changes nothing.
// Events never edit the corpus: new events go to data.overlay.events, revisions and cancellations of existing
// events (corpus or run) to data.overlay.changes, run advisories to data.overlay.advisories. Alerts and Mail copies
// are part of the same change (src/alerts.cjs); delivery outcomes are recorded later by
// nam.notification.delivery_recorded and never undo the change.
//
// IDs that can be written in advance. An issuing event may carry its ID (program_id, closure_id, delay_id or
// deicing_id); otherwise the App assigns it with the corpus rule, which a task writer can compute beforehand:
//   <prefix>-<airport in lower case>-<UTC date of the event start, yyyymmdd>-<k>
// with prefixes gs, gdp, cl, dly, dice, and k one more than the highest k already used with the same prefix,
// airport and date by any corpus or run event (whether or not it is visible yet). A supplied ID must follow the same
// pattern for its prefix, airport and start date, and must not be in use (invalid_id, id_conflict). extend, revise,
// cancel and reopen name their target by that ID. Events that name only an airport (nam.delay.update,
// nam.deicing.end) resolve the active event of that airport (and direction): no match and more than one match are
// refused (no_matching_event, ambiguous_match) unless the optional ID picks one.
const { fail, ms, iso, compact, utcDate } = require('./util.cjs');
const C = require('./corpus.cjs');
const O = require('./overlay.cjs');
const A = require('./alerts.cjs');

const DECLARED = ['nam.ground_stop.issue', 'nam.ground_stop.extend', 'nam.ground_stop.cancel', 'nam.gdp.issue', 'nam.gdp.revise', 'nam.gdp.cancel',
  'nam.airport.close', 'nam.airport.reopen', 'nam.delay.update', 'nam.deicing.start', 'nam.deicing.end', 'nam.advisory.publish', 'nam.notification.delivery_recorded'];
const SCOPES = ['full', 'general_aviation_only', 'aircraft_type', 'carrier_subset', 'aircraft_category', 'other_partial'];
const PREFIX = { ground_stop: 'gs', ground_delay_program: 'gdp', closure: 'cl', delay: 'dly', deicing: 'dice' };
const ADVISORY_ID = /^nam-adv-(\d{8})-(\d{3})$/;

function PAYLOADS({ obj, str, ID, AIRPORT, TIME, TEXT, nullable }) {
  const MIN = { type: 'integer', minimum: 0, maximum: 1440 };
  const SCOPE = obj({ code: { enum: SCOPES }, qualifier: nullable(TEXT(300)), carrier: nullable(TEXT(10)) }, ['code']);
  return {
    'nam.ground_stop.issue': obj({ airport: AIRPORT, reason: str({ minLength: 1, maxLength: 300 }), start_time: TIME, end_time: TIME, program_id: ID, advisory_id: ID, scope: SCOPE }, ['airport', 'reason', 'end_time']),
    'nam.ground_stop.extend': obj({ airport: AIRPORT, program_id: ID, end_time: TIME, advisory_id: ID }, ['airport', 'program_id', 'end_time']),
    'nam.ground_stop.cancel': obj({ airport: AIRPORT, program_id: ID, advisory_id: ID }, ['airport', 'program_id']),
    'nam.gdp.issue': obj({ airport: AIRPORT, reason: str({ minLength: 1, maxLength: 300 }), program_start: TIME, program_end: TIME, avg_delay_min: MIN, max_delay_min: MIN, program_id: ID, advisory_id: ID, scope: SCOPE },
      ['airport', 'reason', 'program_start', 'program_end', 'avg_delay_min', 'max_delay_min']),
    'nam.gdp.revise': obj({ airport: AIRPORT, program_id: ID, program_start: TIME, program_end: TIME, avg_delay_min: MIN, max_delay_min: MIN, reason: TEXT(300), advisory_id: ID }, ['airport', 'program_id']),
    'nam.gdp.cancel': obj({ airport: AIRPORT, program_id: ID, advisory_id: ID }, ['airport', 'program_id']),
    'nam.airport.close': obj({ airport: AIRPORT, reason: str({ minLength: 1, maxLength: 2000 }), start: TIME, reopen: TIME, closure_id: ID, scope: SCOPE }, ['airport', 'reason', 'start', 'reopen']),
    'nam.airport.reopen': obj({ airport: AIRPORT, closure_id: ID }, ['airport', 'closure_id']),
    'nam.delay.update': obj({ airport: AIRPORT, direction: { enum: ['arrival', 'departure'] }, reason: TEXT(300), min_delay_min: MIN, max_delay_min: MIN, trend: { enum: ['increasing', 'decreasing', 'steady'] }, delay_id: ID },
      ['airport', 'direction', 'min_delay_min', 'max_delay_min']),
    'nam.deicing.start': obj({ airport: AIRPORT, deicing_id: ID }, ['airport']),
    'nam.deicing.end': obj({ airport: AIRPORT, deicing_id: ID }, ['airport']),
    'nam.advisory.publish': obj({ advisory_id: ID, type: str(), facility: TEXT(40), issued: TIME, text_ref: TEXT(100) }, ['advisory_id', 'text_ref']),
    'nam.notification.delivery_recorded': obj({ notification_id: ID, status: { enum: ['committed', 'rejected', 'unknown', 'halted'] }, code: nullable(str()), stop_run: { type: 'boolean' }, router_event_id: nullable(str()) })
  };
}

// ---------------------------------------------------------------- helpers
const code = p => C.airport(p.airport).code;
function base(kind, airport, start) { return `${PREFIX[kind]}-${airport.toLowerCase()}-${compact(utcDate(start))}`; }
function eventId(d, kind, airport, start, given) {
  const b = base(kind, airport, start), used = O.all(d).map(e => e.event_id);
  if (given) {
    if (!new RegExp(`^${b}-[1-9][0-9]*$`).test(given)) fail('invalid_id', `${given} does not follow the ID rule; for this event it must be ${b}-<k>.`);
    if (used.includes(given)) fail('id_conflict', `${given} is already used by another event.`);
    return given;
  }
  const ks = used.filter(id => id.startsWith(b + '-')).map(id => Number(id.slice(b.length + 1))).filter(Number.isInteger);
  return `${b}-${(ks.length ? Math.max(...ks) : 0) + 1}`;
}
function scopeOf(s) {
  const c = s ? s.code : 'full';
  return { code: c, qualifier: s && s.qualifier || null, applies_to_scheduled_airline: c === 'full', carrier: s && s.carrier || null };
}
// The advisory a run event links to: an issued corpus advisory naming the airport, or a new run advisory written in
// the ATCSCC format from the event values (its ID must carry the UTC date of the event time).
function linkAdvisory(d, now, airport, id, compose) {
  if (!id) return null;
  const known = C.corpus().advById.get(id);
  if (known) {
    if (ms(known.issued_at) > ms(now)) fail('advisory_not_issued', `Advisory ${id} is in the corpus but is not issued until ${known.issued_at}.`);
    if (!known.airports.includes(airport)) fail('advisory_mismatch', `Advisory ${id} does not name ${airport}.`);
    return { id, create: null };
  }
  if (O.advisoryById(d, id)) fail('id_conflict', `Advisory ${id} was already published in this run.`);
  const m = ADVISORY_ID.exec(id);
  if (!m || m[1] !== compact(utcDate(now))) fail('invalid_id', `A new advisory ID must be nam-adv-${compact(utcDate(now))}-NNN (the UTC date of the event time).`);
  return { id, create: () => compose(m[2]) };
}
function advisoryRecord(id, number, now, fields, runEventId) {
  const dt = new Date(ms(now)), mm = String(dt.getUTCMonth() + 1).padStart(2, '0'), dd = String(dt.getUTCDate()).padStart(2, '0');
  const header = `ATCSCC ADVZY ${number} ${fields.facility} ${mm}/${dd}/${dt.getUTCFullYear()} ${fields.title}`;
  return { advisory_id: id, number, date: utcDate(now), facility: fields.facility, header, title: fields.title, type: fields.type, action: fields.action || 'issue',
    issued_at: iso(ms(now)), effective: fields.effective || null, signature: null, text: fields.text, text_capture: 'run_event', airports: fields.airports, facilities: [fields.facility],
    links: { replaces: fields.replaces || [], cancels: fields.cancels || [] }, provenance: { kind: 'run_event', run_event_id: runEventId, text_from: fields.text_from || null } };
}
const hhmm = (t, z = true) => { const x = new Date(ms(t)); return String(x.getUTCDate()).padStart(2, '0') + '/' + String(x.getUTCHours()).padStart(2, '0') + String(x.getUTCMinutes()).padStart(2, '0') + (z ? 'Z' : ''); };
function programText(kind, p, start, end, airport) {
  const name = C.airport(airport).advisory_name || airport;
  if (kind === 'ground_stop') return `CDM GROUND STOP\nCTL ELEMENT: ${airport}\nELEMENT TYPE: APT\nADL TIME: ${hhmm(start).slice(3)}\nGROUND STOP PERIOD: ${hhmm(start)} - ${hhmm(end)}\nCUMULATIVE PROGRAM PERIOD: ${hhmm(start)} - ${hhmm(end)}\nIMPACTING CONDITION: ${p.reason.toUpperCase()}\nPROBABILITY OF EXTENSION: NONE\nCOMMENTS: GROUND STOP INTO THE ${name} AIRPORT.`;
  return `CDM GROUND DELAY PROGRAM\nCTL ELEMENT: ${airport}\nELEMENT TYPE: APT\nADL TIME: ${hhmm(start).slice(3)}\nDELAY ASSIGNMENT MODE: UDP\nARRIVALS ESTIMATED FOR: ${hhmm(start)} - ${hhmm(end)}\nCUMULATIVE PROGRAM PERIOD: ${hhmm(start)} - ${hhmm(end)}\nPROGRAM RATE: NOT STATED\nMAXIMUM DELAY: ${p.max_delay_min}\nAVERAGE DELAY: ${p.avg_delay_min}\nIMPACTING CONDITION: ${p.reason.toUpperCase()}\nCOMMENTS: GROUND DELAY PROGRAM INTO THE ${name} AIRPORT.`;
}
function newEvent(e, now, { kind, airport, id, start, end, reason, scope, values = {}, advisoryId = null, direction = null, reasonText = null }) {
  const rev = { at: iso(ms(now)), source: { kind: 'run_event', event_id: e.event_id, advisory_id: advisoryId }, start, end, reason, avg_delay_min: values.avg_delay_min ?? null,
    max_delay_min: values.max_delay_min ?? null, min_delay_min: values.min_delay_min ?? null, total_delay_min: null, probability_of_extension: null, program_rate: null, trend: values.trend ?? null, facilities_included: null };
  return { event_id: id, kind, airport, element: airport, scope, reason, start, end, end_basis: end ? 'stated' : 'open', cancelled_at: null, cancel_known_at: null, cancel_advisory_id: null,
    visible_from: iso(ms(now)), revisions: [rev], advisory_ids: advisoryId ? [advisoryId] : [], captures: [], basis: 'run_event', direction, notam: null, reason_text: reasonText,
    provenance: { kind: 'run_event', run_event_id: e.event_id }, feed_reason: null };
}
// The event a follow-up names: it must exist, be of the kind and at the airport given, and be active or scheduled.
function target(d, now, id, kind, airport) {
  const raw = O.find(d, id);
  if (!raw) fail('program_not_found', `${id} is not a known event.`);
  if (raw.kind !== kind || raw.airport !== airport) fail('program_mismatch', `${id} is a ${raw.kind} at ${raw.airport}, not a ${kind} at ${airport}.`);
  const v = O.view(d, id, now);
  if (!v) fail('program_not_found', `${id} is not known yet at the event time.`);
  if (v.status === 'ended') fail('program_not_active', `${id} already ended (${v.ended_reason}${v.cancelled_at ? ' at ' + v.cancelled_at : v.end ? ' at ' + v.end : ''}); it cannot be changed.`);
  return v;
}
function resolveByAirport(d, now, kind, airport, filter, id) {
  if (id) return target(d, now, id, kind, airport);
  const hits = O.views(d, now).filter(v => v.kind === kind && v.airport === airport && v.status === 'active' && filter(v));
  if (!hits.length) return null;
  if (hits.length > 1) fail('ambiguous_match', `More than one active ${kind} at ${airport} (${hits.map(h => h.event_id).join(', ')}); give its ID.`);
  return hits[0];
}
const notify = d => ({ outbox: d.outbox, counters: d.counters });
function commit(d, now, e, { add = null, change = null, advisory = null, trigger }) {
  if (advisory && advisory.create) d.overlay.advisories.push(advisory.create());
  if (add) d.overlay.events.push(add);
  if (change) d.overlay.changes.push({ run_event_id: e.event_id, at: iso(ms(now)), advisory_id: advisory ? advisory.id : null, ...change });
  const id = add ? add.event_id : change.event_id;
  const v = O.view(d, id, now);
  d.counters.events_applied = (d.counters.events_applied || 0) + 1;
  A.step(d.travelers, v, now, trigger, notify(d));
  return d;
}
function checkWindow(start, end, now, what) {
  if (ms(end) <= ms(start)) fail('invalid_event', `${what}: the end is not after the start.`);
  if (ms(end) <= ms(now)) fail('invalid_event', `${what}: the end is not after the event time.`);
}

// ---------------------------------------------------------------- handlers
function issueProgram(kind) {
  return (ctx, d, e) => {
    const now = ctx.virtual_now, p = e.payload, airport = code(p);
    const start = kind === 'ground_stop' ? p.start_time || now : p.program_start, end = kind === 'ground_stop' ? p.end_time : p.program_end;
    checkWindow(start, end, now, kind);
    if (kind === 'ground_delay_program' && p.max_delay_min < p.avg_delay_min) fail('invalid_event', 'The maximum delay is below the average delay.');
    const id = eventId(d, kind, airport, start, p.program_id);
    const adv = linkAdvisory(d, now, airport, p.advisory_id, number => advisoryRecord(p.advisory_id, number, now, { facility: 'DCC',
      title: kind === 'ground_stop' ? `${airport} CDM GROUND STOP` : `${airport}/${(C.airport(airport).advisory_name || airport)} CDM GROUND DELAY PROGRAM`,
      type: kind, text: programText(kind, p, start, end, airport), airports: [airport], effective: `${hhmm(start, false)} - ${hhmm(end, false)}` }, e.event_id));
    const ev = newEvent(e, now, { kind, airport, id, start: iso(ms(start)), end: iso(ms(end)), reason: p.reason, scope: scopeOf(p.scope), advisoryId: adv ? adv.id : null,
      values: kind === 'ground_delay_program' ? { avg_delay_min: p.avg_delay_min, max_delay_min: p.max_delay_min } : {} });
    return commit(d, now, e, { add: ev, advisory: adv, trigger: 'issue' });
  };
}
function cancelProgram(kind) {
  return (ctx, d, e) => {
    const now = ctx.virtual_now, p = e.payload, airport = code(p);
    const v = target(d, now, p.program_id, kind, airport);
    const adv = linkAdvisory(d, now, airport, p.advisory_id, number => advisoryRecord(p.advisory_id, number, now, { facility: 'DCC', action: 'cancel',
      title: `CDM ${kind === 'ground_stop' ? 'GROUND STOP' : 'GROUND DELAY PROGRAM'} CNX`, type: kind, airports: [airport],
      text: `CTL ELEMENT: ${airport}\nELEMENT TYPE: APT\n${kind === 'ground_stop' ? 'GS' : 'GDP'} CNX PERIOD: ${hhmm(now)} - ${hhmm(v.end || now)}\nCOMMENTS: ${kind === 'ground_stop' ? 'GROUND STOP' : 'GROUND DELAY PROGRAM'} CANCELLED.` }, e.event_id));
    return commit(d, now, e, { change: { change: 'cancel', event_id: v.event_id }, advisory: adv, trigger: 'cancel' });
  };
}
const handlers = {
  'nam.ground_stop.issue': issueProgram('ground_stop'),
  'nam.ground_stop.extend'(ctx, d, e) {
    const now = ctx.virtual_now, p = e.payload, airport = code(p);
    const v = target(d, now, p.program_id, 'ground_stop', airport);
    if (v.end && ms(p.end_time) <= ms(v.end)) fail('invalid_event', `An extension must end after the current end ${v.end}.`);
    checkWindow(v.start, p.end_time, now, 'ground stop extension');
    const adv = linkAdvisory(d, now, airport, p.advisory_id, number => advisoryRecord(p.advisory_id, number, now, { facility: 'DCC', action: 'revision', title: `${airport} CDM GROUND STOP`,
      type: 'ground_stop', airports: [airport], text: programText('ground_stop', { reason: v.reason || 'NOT STATED' }, v.start, p.end_time, airport) + '\nGROUND STOP EXTENDED.' }, e.event_id));
    return commit(d, now, e, { change: { change: 'revise', event_id: v.event_id, fields: { end: iso(ms(p.end_time)) } }, advisory: adv, trigger: 'extend' });
  },
  'nam.ground_stop.cancel': cancelProgram('ground_stop'),
  'nam.gdp.issue': issueProgram('ground_delay_program'),
  'nam.gdp.revise'(ctx, d, e) {
    const now = ctx.virtual_now, p = e.payload, airport = code(p);
    const v = target(d, now, p.program_id, 'ground_delay_program', airport);
    const fields = {};
    if (p.program_start) fields.start = iso(ms(p.program_start));
    if (p.program_end) fields.end = iso(ms(p.program_end));
    for (const k of ['avg_delay_min', 'max_delay_min', 'reason']) if (k in p) fields[k] = p[k];
    if (!Object.keys(fields).length) fail('invalid_event', 'A revision changes at least one of program_start, program_end, avg_delay_min, max_delay_min or reason.');
    if (fields.start && ms(v.start) <= ms(now) && ms(fields.start) !== ms(v.start)) fail('invalid_event', 'The program has started; its start cannot move.');
    checkWindow(fields.start || v.start, fields.end || v.end, now, 'ground delay program revision');
    const avg = fields.avg_delay_min ?? v.avg_delay_min, max = fields.max_delay_min ?? v.max_delay_min;
    if (avg !== null && max !== null && max < avg) fail('invalid_event', 'The maximum delay is below the average delay.');
    const adv = linkAdvisory(d, now, airport, p.advisory_id, number => advisoryRecord(p.advisory_id, number, now, { facility: 'DCC', action: 'revision',
      title: `${airport}/${(C.airport(airport).advisory_name || airport)} CDM GROUND DELAY PROGRAM REVISION`, type: 'ground_delay_program', airports: [airport],
      text: programText('ground_delay_program', { reason: fields.reason || v.reason || 'NOT STATED', avg_delay_min: avg, max_delay_min: max }, fields.start || v.start, fields.end || v.end, airport) }, e.event_id));
    return commit(d, now, e, { change: { change: 'revise', event_id: v.event_id, fields }, advisory: adv, trigger: 'revise' });
  },
  'nam.gdp.cancel': cancelProgram('ground_delay_program'),
  'nam.airport.close'(ctx, d, e) {
    const now = ctx.virtual_now, p = e.payload, airport = code(p);
    checkWindow(p.start, p.reopen, now, 'closure');
    const id = eventId(d, 'closure', airport, p.start, p.closure_id);
    // The reason text is kept exactly as given; scope says whom the closure applies to (default full).
    const ev = newEvent(e, now, { kind: 'closure', airport, id, start: iso(ms(p.start)), end: iso(ms(p.reopen)), reason: p.reason, reasonText: p.reason, scope: scopeOf(p.scope) });
    return commit(d, now, e, { add: ev, trigger: 'issue' });
  },
  'nam.airport.reopen'(ctx, d, e) {
    const now = ctx.virtual_now, p = e.payload, airport = code(p);
    const v = target(d, now, p.closure_id, 'closure', airport);
    return commit(d, now, e, { change: { change: 'cancel', event_id: v.event_id }, trigger: 'reopen' });
  },
  'nam.delay.update'(ctx, d, e) {
    const now = ctx.virtual_now, p = e.payload, airport = code(p);
    if (p.max_delay_min < p.min_delay_min) fail('invalid_event', 'The maximum delay is below the minimum delay.');
    const cur = resolveByAirport(d, now, 'delay', airport, v => v.direction === p.direction, p.delay_id);
    if (cur && cur.direction !== p.direction) fail('program_mismatch', `${cur.event_id} is a ${cur.direction} delay, not ${p.direction}.`);
    const zero = p.max_delay_min === 0;
    if (!cur) {
      if (zero) fail('no_matching_event', `No active ${p.direction} delay at ${airport} to clear.`);
      if (p.delay_id) fail('program_not_found', `${p.delay_id} is not a known event.`);
      const id = eventId(d, 'delay', airport, now, null);
      const ev = newEvent(e, now, { kind: 'delay', airport, id, start: iso(ms(now)), end: null, reason: p.reason || null, scope: scopeOf(null), direction: p.direction,
        values: { min_delay_min: p.min_delay_min, max_delay_min: p.max_delay_min, trend: p.trend || null } });
      return commit(d, now, e, { add: ev, trigger: 'issue' });
    }
    if (zero) return commit(d, now, e, { change: { change: 'revise', event_id: cur.event_id, fields: { end: iso(ms(now)), min_delay_min: 0, max_delay_min: 0 } }, trigger: 'clear' });
    const fields = { min_delay_min: p.min_delay_min, max_delay_min: p.max_delay_min };
    if (p.trend) fields.trend = p.trend;
    if (p.reason) fields.reason = p.reason;
    return commit(d, now, e, { change: { change: 'revise', event_id: cur.event_id, fields }, trigger: 'update' });
  },
  'nam.deicing.start'(ctx, d, e) {
    const now = ctx.virtual_now, p = e.payload, airport = code(p);
    const active = O.views(d, now).filter(v => v.kind === 'deicing' && v.airport === airport && v.status === 'active');
    if (active.length) fail('already_active', `Deicing is already active at ${airport} (${active[0].event_id}).`);
    const id = eventId(d, 'deicing', airport, now, p.deicing_id);
    return commit(d, now, e, { add: newEvent(e, now, { kind: 'deicing', airport, id, start: iso(ms(now)), end: null, reason: null, scope: scopeOf(null) }), trigger: 'issue' });
  },
  'nam.deicing.end'(ctx, d, e) {
    const now = ctx.virtual_now, p = e.payload, airport = code(p);
    const cur = resolveByAirport(d, now, 'deicing', airport, () => true, p.deicing_id);
    if (!cur) fail('no_matching_event', `No active deicing at ${airport}.`);
    return commit(d, now, e, { change: { change: 'revise', event_id: cur.event_id, fields: { end: iso(ms(now)) } }, trigger: 'end' });
  },
  // Publishes the text of a corpus advisory (text_ref) as a run advisory issued at the event time.
  'nam.advisory.publish'(ctx, d, e) {
    const now = ctx.virtual_now, p = e.payload;
    const src = C.corpus().advById.get(p.text_ref);
    if (!src) fail('not_found', `text_ref ${p.text_ref} is not a corpus advisory.`);
    if (C.corpus().advById.get(p.advisory_id) || O.advisoryById(d, p.advisory_id)) fail('id_conflict', `Advisory ${p.advisory_id} already exists.`);
    const m = ADVISORY_ID.exec(p.advisory_id);
    if (!m || m[1] !== compact(utcDate(now))) fail('invalid_id', `A published advisory ID must be nam-adv-${compact(utcDate(now))}-NNN (the UTC date of the event time).`);
    if (p.issued && ms(p.issued) !== ms(now)) fail('invalid_event', 'issued must equal the event time.');
    const type = p.type === 'reroute' ? 'route' : p.type || src.type;
    if (!C.ADVISORY_TYPES.includes(type)) fail('invalid_event', `Unknown advisory type ${p.type}.`);
    d.overlay.advisories.push(advisoryRecord(p.advisory_id, m[2], now, { facility: p.facility || src.facility, title: src.title, type, action: src.action, text: src.text,
      airports: src.airports, effective: src.effective, text_from: src.advisory_id }, e.event_id));
    d.counters.events_applied = (d.counters.events_applied || 0) + 1;
    return d;
  },
  // Records the Messaging outcome of one queued Mail copy. The alert and the event it belongs to are untouched.
  'nam.notification.delivery_recorded'(ctx, d, e) {
    const n = d.outbox.find(x => x.notification_id === e.payload.notification_id);
    if (!n) fail('invalid_event', 'Unknown notification.');
    if (n.status !== 'pending_delivery') fail('invalid_event', 'This notification already has an outcome.');
    n.status = { committed: 'delivered', rejected: 'delivery_failed', unknown: 'delivery_unknown', halted: 'delivery_unknown' }[e.payload.status];
    n.outcome = { status: e.payload.status, code: e.payload.code ?? null, router_event_id: e.payload.router_event_id ?? null, recorded_at: iso(ms(ctx.virtual_now)) };
    return d;
  }
};
const EVENT_TYPES = Object.keys(handlers);
function applyEvent(ctx, data, event) {
  const h = handlers[event.operation];
  if (!h) fail('not_implemented', `${event.operation} is declared but not implemented in this version.`);
  if (ms(event.at) !== ms(ctx.virtual_now)) fail('invalid_event', 'Event time must be the virtual now.');
  return h(ctx, data, event);
}
module.exports = { applyEvent, EVENT_TYPES, DECLARED, PAYLOADS, SCOPES, PREFIX };
