'use strict';
// W4: weather watches. A watch is a saved place, a time window, a forecast source and one
// to six alternative conditions. It is evaluated when it is created or edited and whenever
// new information arrives (an issuance of its source for its place, or an alert message
// for its zones).
// Time alone only ends it, and that is never stored: a watch is open while the supplied
// time is before its window end (model.watchOpen).
const { DAY, fail, ms, isoAt, hoursBetween, spoken, nextId } = require('./util.cjs');
const { index, objects, issuancesOf, latestMessage, effectiveMessage, alertOpen, sharesZone, watchOpen, watchStatus } = require('./model.cjs');
const { hourlyRows } = require('./rows.cjs');
const { VARIABLES, variableValue, defaultUnit, meets, round, severityRank } = require('./units.cjs');
const { record, createNotice } = require('./notices.cjs');
const { placeRef, needSaved, needSource, cleanLabel } = require('./places.cjs');

const MAX_OPEN = 20;
const MAX_WINDOW = 10 * DAY;

function normalizeConditions(list, units) {
  return list.map(c => {
    if (c.variable === 'alert') return { variable: 'alert', category: c.category ?? 'any', min_severity: c.min_severity ?? 'minor' };
    const unit = c.unit ?? defaultUnit(c.variable, units);
    if (!VARIABLES[c.variable].units.includes(unit)) fail('invalid_arguments', 'Unit ' + unit + ' does not fit ' + c.variable + '; use ' + VARIABLES[c.variable].units.join(' or ') + '.');
    return { variable: c.variable, op: c.op ?? 'gte', value: c.value, unit };
  });
}

// Evaluate a watch at time `at`. `previous` is passed only when new information arrives:
// if no window hour is left that has not started, the earlier hourly results stand.
// Returns null when there is nothing to re-evaluate.
function evaluate(data, watch, at, cause, previous) {
  const now = ms(at), ix = index(data), place = ix.places.get(watch.place_id), tz = place.timezone;
  const start = ms(watch.start), end = ms(watch.end);
  const hourlyIdx = [], alertIdx = [];
  watch.conditions.forEach((c, i) => (c.variable === 'alert' ? alertIdx : hourlyIdx).push(i));
  const results = watch.conditions.map((c, i) => ({ index: i, evaluable: false, met: false, matches: [] }));
  let issuanceRef = null, hours = { considered: 0, missing: [] };

  if (hourlyIdx.length) {
    const remaining = hoursBetween(start, end, tz).filter(h => h >= now);
    if (!remaining.length && previous) {
      if (!previous.conditions || previous.conditions.length !== results.length) return null;
      for (const i of hourlyIdx) results[i] = { ...previous.conditions[i], index: i };
      issuanceRef = previous.issuance ?? null;
      hours = { considered: previous.hours?.considered ?? 0, missing: previous.hours?.missing ?? [], frozen: true };
    } else {
      const issuance = issuancesOf(data, place.id, watch.source_id)[0];
      const rows = new Map((issuance ? hourlyRows(issuance, tz) : []).map(r => [ms(r.start), r]));
      const covered = remaining.filter(h => rows.has(h));
      if (issuance) issuanceRef = { id: issuance.id, issued_at: issuance.issued_at };
      hours = { considered: covered.length, missing: remaining.filter(h => !rows.has(h)).map(h => isoAt(h, tz)) };
      // An hour counts for a condition when its row has the variable. A row without a gust, from
      // an issuance that forecasts gusts, forecasts none; a variable the issuance does not
      // forecast at all (thunder in categories only, say) leaves the condition unevaluated.
      for (const i of hourlyIdx) {
        const c = watch.conditions[i], r = results[i], v = VARIABLES[c.variable];
        const forecasts = !issuance?.elements || issuance.elements.includes(v.element);
        let counted = 0;
        for (const h of covered) {
          const row = rows.get(h), value = variableValue(row, c.variable, c.unit);
          if (value === null) { if (forecasts && v.none) counted++; continue; }
          counted++;
          if (meets(c.op, value, c.value)) r.matches.push({ start: row.start, value: round(value, 2), unit: c.unit });
        }
        r.evaluable = counted > 0;
        r.met = r.matches.length > 0;
      }
    }
  }

  if (alertIdx.length) {
    const threads = data.alerts.filter(a => {
      const eff = effectiveMessage(a);
      return alertOpen(a, now) && sharesZone(place, a) && ms(eff.onset) < end && ms(eff.ends) > start;
    });
    for (const i of alertIdx) {
      const c = watch.conditions[i], r = results[i];
      r.evaluable = true;
      for (const a of threads) {
        const eff = effectiveMessage(a);
        if ((c.category === 'any' || c.category === a.category) && severityRank(eff.severity) >= severityRank(c.min_severity)) {
          r.matches.push({ alert_id: a.id, message_id: latestMessage(a).message_id, severity: eff.severity, category: a.category });
        }
      }
      r.met = r.matches.length > 0;
    }
  }

  const status = results.some(r => r.met) ? 'triggered' : hourlyIdx.length && hourlyIdx.every(i => !results[i].evaluable) ? 'no_data' : 'clear';
  return { status, evaluated_at: at, cause, issuance: issuanceRef, hours, conditions: results };
}

function present(data, ix, watch, now) {
  return {
    id: watch.id, label: watch.label, status: watchStatus(watch, now), place: placeRef(ix.places.get(watch.place_id)), source_id: watch.source_id,
    start: watch.start, end: watch.end, conditions: watch.conditions, linked_object: watch.linked_object ?? null,
    created_at: watch.created_at, updated_at: watch.updated_at ?? null, cancelled_at: watch.cancelled_at ?? null, evaluation: watch.evaluation,
  };
}
function needWatch(ix, id) {
  const watch = ix.watches.get(id);
  if (!watch) fail('not_found', 'No watch ' + id + '. Use watches.list.');
  return watch;
}
function checkWindow(start, end, now) {
  if (ms(start) >= ms(end)) fail('invalid_window', 'start must be before end.');
  if (ms(end) <= now) fail('invalid_window', 'The window is already over.');
  if (ms(end) - ms(start) > MAX_WINDOW) fail('invalid_window', 'A watch window can cover at most 10 days.');
}
const cause = (kind, args) => ({ kind, ...(args.request_id === undefined ? {} : { request_id: args.request_id }) });

function list(ctx, data, args) {
  const ix = index(data), now = ms(ctx.virtual_now);
  if (args.place_id !== undefined && !ix.places.has(args.place_id)) fail('not_found', 'No place ' + args.place_id + '.');
  const watches = data.watches.filter(w => (args.place_id === undefined || w.place_id === args.place_id) && (args.include_closed === true || watchOpen(w, now)))
    .sort((a, b) => ms(a.start) - ms(b.start) || (a.id < b.id ? -1 : 1));
  return { watches: watches.map(w => present(data, ix, w, now)) };
}

function get(ctx, data, args) {
  const ix = index(data);
  return { watch: present(data, ix, needWatch(ix, args.id), ms(ctx.virtual_now)) };
}

function create(ctx, data, args) {
  const ix = index(data), now = ms(ctx.virtual_now), { place, saved } = needSaved(ix, args.id);
  const source = needSource(ix, data, args.source_id);
  const conditions = normalizeConditions(args.conditions, data.preferences.units);
  checkWindow(args.start, args.end, now);
  if (data.watches.filter(w => watchOpen(w, now)).length >= MAX_OPEN) fail('limit_exceeded', 'An account can have at most ' + MAX_OPEN + ' open watches. Cancel one first.');
  const watch = {
    id: nextId(objects(data), 'w-'), seq: 0, label: args.label === undefined ? saved.label : cleanLabel(args.label),
    place_id: place.id, source_id: source.id, start: args.start, end: args.end, conditions,
    ...(args.linked_object === undefined ? {} : { linked_object: args.linked_object }), created_at: ctx.virtual_now,
  };
  watch.evaluation = evaluate(data, watch, ctx.virtual_now, cause('create', args));
  data.watches.push(watch);
  watch.seq = record(data, { at: ctx.virtual_now, actor: 'agent', action: 'watches.create', object_id: watch.id, request_id: args.request_id, details: { status: watch.evaluation.status } });
  return { id: watch.id, watch: present(data, ix, watch, now) };
}

function update(ctx, data, args) {
  const ix = index(data), now = ms(ctx.virtual_now), watch = needWatch(ix, args.id), patch = args.patch, changed = Object.keys(patch);
  if (!watchOpen(watch, now)) fail('invalid_state', 'Watch ' + watch.id + ' is ' + watchStatus(watch, now) + ' and can no longer be changed.');
  if (!changed.length) fail('invalid_arguments', 'patch names no field to change.');
  if (patch.label !== undefined) watch.label = cleanLabel(patch.label);
  if (patch.source_id !== undefined) watch.source_id = needSource(ix, data, patch.source_id).id;
  if (patch.conditions !== undefined) watch.conditions = normalizeConditions(patch.conditions, data.preferences.units);
  if (patch.start !== undefined) watch.start = patch.start;
  if (patch.end !== undefined) watch.end = patch.end;
  checkWindow(watch.start, watch.end, now);
  if (patch.linked_object === null) delete watch.linked_object; else if (patch.linked_object !== undefined) watch.linked_object = patch.linked_object;
  watch.updated_at = ctx.virtual_now;
  const before = watch.evaluation.status;
  watch.evaluation = evaluate(data, watch, ctx.virtual_now, cause('update', args));
  record(data, { at: ctx.virtual_now, actor: 'agent', action: 'watches.update', object_id: watch.id, request_id: args.request_id, details: { changed_fields: changed, from: before, to: watch.evaluation.status } });
  return { id: watch.id, watch: present(data, ix, watch, now) };
}

function cancel(ctx, data, args) {
  const ix = index(data), now = ms(ctx.virtual_now), watch = needWatch(ix, args.id);
  if (!watchOpen(watch, now)) fail('invalid_state', 'Watch ' + watch.id + ' is already ' + watchStatus(watch, now) + '.');
  watch.cancelled_at = ctx.virtual_now;
  record(data, { at: ctx.virtual_now, actor: 'agent', action: 'watches.cancel', object_id: watch.id, request_id: args.request_id });
  return { id: watch.id, watch: present(data, ix, watch, now) };
}

// What met a condition, in words: "gusts of 41 mph at Fri Dec 5 2025, 3:00 PM MST meet gusts >= 40 mph".
const WORDS = { pop: 'chance of precipitation', thunder_prob: 'chance of thunder', precip: 'precipitation', wind_gust: 'gusts', wind_speed: 'wind', temp: 'temperature', apparent_temp: 'feels-like temperature' };
function describe(data, watch, result, tz) {
  const c = watch.conditions[result.index], m = result.matches[0];
  if (c.variable === 'alert') {
    const thread = data.alerts.find(a => a.id === m.alert_id), eff = thread ? effectiveMessage(thread) : null;
    return 'the ' + (eff ? eff.event : 'alert') + ' (' + m.severity + ' ' + m.category.replace('_', ' ') + ') overlaps the watch window';
  }
  const unit = c.unit === '%' ? '%' : ' ' + c.unit;
  return WORDS[c.variable] + ' of ' + m.value + unit + ' at ' + spoken(m.start, tz) + ' meets ' + WORDS[c.variable] + (c.op === 'lte' ? ' <= ' : ' >= ') + c.value + unit;
}

// New information arrived for this watch at event time `at`. A change into `triggered`, or
// from `triggered` to `clear`, writes one notice; any other status change (between `clear`
// and `no_data`, or from `triggered` to `no_data`) is recorded in the activity log only.
// `news` says what arrived: { source_id } for an issuance, { alert } for an alert message.
function reevaluate(data, watch, at, kind, eventId, news) {
  const previous = watch.evaluation, next = evaluate(data, watch, at, { kind, event_id: eventId }, previous);
  if (!next) return;
  watch.evaluation = next;
  if (next.status === previous.status) return;
  record(data, { at, actor: 'event', action: 'watch.status_changed', object_id: watch.id, event_id: eventId, details: { from: previous.status, to: next.status } });
  const ix = index(data), place = ix.places.get(watch.place_id), tz = place.timezone;
  // The notice names the information the evaluation used from the source that just spoke.
  let basis = 'Latest information';
  if (news.alert) basis = ix.sources.get(news.alert.source_id).name + ' ' + effectiveMessage(news.alert).event + ' message of ' + spoken(latestMessage(news.alert).sent_at, tz);
  else if (next.issuance) basis = ix.sources.get(news.source_id).name + ' forecast issued ' + spoken(next.issuance.issued_at, tz);
  const span = spoken(watch.start, tz) + ' to ' + spoken(watch.end, tz);
  if (next.status === 'triggered') {
    const met = next.conditions.filter(r => r.met), all = met.flatMap(r => r.matches);
    const tally = [['hour', 'start'], ['alert', 'alert_id']].map(([word, key]) => [word, new Set(all.filter(m => m[key] !== undefined).map(m => m[key])).size])
      .filter(([, n]) => n > 0).map(([word, n]) => n + ' ' + word + (n === 1 ? '' : 's')).join(' and ');
    const verb = all.length === 1 ? ' meets' : ' meet';
    createNotice(data, at, {
      kind: 'watch.triggered', object: { type: 'watch', id: watch.id }, place_ids: [place.id],
      title: 'Watch triggered: ' + watch.label + ' (' + place.name + ')',
      body: basis + ': ' + describe(data, watch, met[0], tz) + '. In all, ' + tally + ' in the watch window (' + span + ')' + verb + ' a condition. Open Rainshadow for details.',
    }, eventId);
  } else if (previous.status === 'triggered' && next.status === 'clear') {
    createNotice(data, at, {
      kind: 'watch.cleared', object: { type: 'watch', id: watch.id }, place_ids: [place.id],
      title: 'Watch cleared: ' + watch.label + ' (' + place.name + ')',
      body: basis + ': no condition of this watch is met any more in the window ' + span + '.',
    }, eventId);
  }
}

module.exports = { MAX_OPEN, normalizeConditions, evaluate, reevaluate, list, get, create, update, cancel };
