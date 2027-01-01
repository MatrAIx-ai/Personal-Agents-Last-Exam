'use strict';
// Biometrics: readings of the measures in src/measures.cjs. Values are checked against the plausible range of the measure
// in the unit given, stored in that original unit, and converted when read.
const measures = require('./measures.cjs');
const {fail, nextId, idNumber, checkRange, localDate, log} = require('./common.cjs');

const KG_PER = {kg: 1, lb: 0.45359237, st: 6.35029318};      // a body weight's units
const ALL_FIELDS = ['weight', 'systolic', 'diastolic', 'pulse', 'glucose', 'value'];

// How a message names a measure ("blood pressure", "VO2 max"; the person's own measures as they wrote them) and a range.
const plainName = m => (m.custom ? m.name : m.name.split(' ').map(w => (/^[A-Z][a-z]+$/.test(w) ? w.toLowerCase() : w)).join(' '));
const aReading = m => (/^[aeiou]/i.test(m.name) ? 'An ' : 'A ') + plainName(m) + ' reading';
function rangeText({min, max, unit}) {
  const n = x => x.toLocaleString('en-US', {maximumFractionDigits: 2}), u = /^\//.test(unit) ? '' : unit === '%' ? '%' : ' ' + unit;
  return (min === null ? 'at most ' + n(max) : max === null ? 'at least ' + n(min) : n(min) + ' to ' + n(max)) + u;
}

// Checks the values of a reading. Throws implausible_value for any out-of-bounds value. Without `state` a reading of a
// custom measure is not judged here (src/body.cjs checks those when a seed is validated).
function checkReading(kind, unit, values, context, state) {
  if (!state && measures.isCustom(kind)) return;
  const m = measures.find(state, kind);
  if (!m.units.some(u => u.unit === unit)) fail('invalid_arguments', 'This unit does not fit the measure; it uses ' + m.units.map(u => u.unit).join(' or ') + '.');
  for (const field of ALL_FIELDS) {
    if (values[field] !== undefined && !m.fields.includes(field)) fail('invalid_arguments', aReading(m) + ' has no ' + field + ' value.');
  }
  for (const field of m.required) if (values[field] === undefined) fail('invalid_arguments', aReading(m) + (m.required.length > 1 ? ' needs both numbers.' : ' needs a value.'));
  if (kind === 'glucose' && !context) fail('invalid_arguments', 'A blood glucose reading needs a context: fasting, before a meal or after a meal.');
  if (kind !== 'glucose' && context) fail('invalid_arguments', 'Only blood glucose readings have a context.');
  for (const field of m.fields) {
    if (values[field] === undefined) continue;
    const range = {unit, ...measures.bounds(m, field, unit)}, {min, max} = range;
    if ((min !== null && values[field] < min) || (max !== null && values[field] > max)) {
      fail('implausible_value', 'This ' + (m.fields.length > 1 ? field : plainName(m)) + ' reading is outside the plausible range (' + rangeText(range) + ').');
    }
  }
  if (kind === 'blood_pressure' && !(values.systolic > values.diastolic)) fail('implausible_value', 'The systolic number must be higher than the diastolic one.');
}
const pickValues = source => Object.fromEntries(ALL_FIELDS.filter(f => source[f] !== undefined).map(f => [f, source[f]]));

// ---- views ----
function view(state, b) {
  const m = measures.find(state, b.kind), unit = measures.preferredUnit(state, m);
  return {id: b.id, kind: b.kind, name: m.name, category: m.category, taken_at: b.taken_at, date: localDate(b.taken_at, state.profile.time_zone), unit: b.unit,
    values: {...b.values}, context: b.context, group: b.group ?? null, source: b.source, device_label: b.device_label, rev: b.rev,
    preferred: {unit, values: measures.convert(m, b.unit, b.values, unit)}};
}
const byTime = (a, b) => Date.parse(a.taken_at) - Date.parse(b.taken_at) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
function onDate(state, date) {
  const tz = state.profile.time_zone;
  return state.biometrics.filter(b => localDate(b.taken_at, tz) === date).sort(byTime).map(b => view(state, b));
}
// Every weight reading in kg with its local date, oldest first.
function weights(state) {
  const tz = state.profile.time_zone;
  return state.biometrics.filter(b => b.kind === 'weight').sort(byTime)
    .map(b => ({id: b.id, date: localDate(b.taken_at, tz), kg: b.values.weight * KG_PER[b.unit]}));
}
// date -> body weight in kg from the latest weight reading on or before that local date (or null).
function weightLookup(state) {
  const list = weights(state);
  return date => {
    let kg = null;
    for (const w of list) { if (w.date > date) break; kg = w.kg; }
    return kg;
  };
}

// ---- tools ----
function list(ctx, state, args) {
  checkRange(args.from, args.to);
  if (args.kind !== undefined) measures.find(state, args.kind);
  const tz = state.profile.time_zone;
  const readings = state.biometrics.filter(b => (args.kind === undefined || b.kind === args.kind) &&
    localDate(b.taken_at, tz) >= args.from && localDate(b.taken_at, tz) <= args.to).sort(byTime).map(b => view(state, b));
  return {from: args.from, to: args.to, readings};
}
function find(state, id) {
  const b = state.biometrics.find(x => x.id === id);
  if (!b) fail('not_found', 'There is no such reading.');
  return b;
}
// A reading is a measurement already taken: one dated after the current (virtual) time is refused.
function notInFuture(ctx, takenAt) {
  if (Date.parse(takenAt) > Date.parse(ctx.virtual_now)) fail('implausible_value', 'A reading cannot be dated after the current time.');
}
// A weight far from the last one is most often a wrong unit or a slip, so the person is asked before it is saved. Devices are not.
const FAR = 0.15, RECENT_MS = 30 * 86400000;
function confirmWeight(state, b, confirmed) {
  if (b.kind !== 'weight' || confirmed) return;
  const at = Date.parse(b.taken_at), kg = x => x.values.weight * KG_PER[x.unit];
  const last = state.biometrics.filter(x => x.kind === 'weight' && x.id !== b.id && Date.parse(x.taken_at) <= at && at - Date.parse(x.taken_at) <= RECENT_MS).sort(byTime).pop();
  if (!last || Math.abs(kg(b) - kg(last)) <= FAR * kg(last) + 1e-9) return;
  const write = (x, unit) => (x / KG_PER[unit]).toLocaleString('en-US', {maximumFractionDigits: 1}) + ' ' + unit, day = localDate(last.taken_at, state.profile.time_zone);
  const on = new Date(day + 'T00:00:00Z').toLocaleDateString('en-US', {timeZone: 'UTC', month: 'long', day: 'numeric'});
  fail('confirm_needed', write(kg(b), b.unit) + ' is ' + Math.round(100 * Math.abs(kg(b) - kg(last)) / kg(last)) + '% ' + (kg(b) > kg(last) ? 'more' : 'less') + ' than the last weight, ' + write(kg(last), last.unit) +
    (last.unit === b.unit ? '' : ' (' + write(kg(last), b.unit) + ')') + ' on ' + on + '. Check the number and the unit. If both are right, confirm it to save it.');
}
function assertActive(state, kind) {
  if (measures.find(state, kind).status === 'archived') fail('invalid_state', 'This custom measure is archived and takes no new readings.');
}
function add(ctx, state, args) {
  const taken_at = args.taken_at ?? ctx.virtual_now;
  notInFuture(ctx, taken_at);
  assertActive(state, args.kind);
  const values = pickValues(args), context = args.context ?? null;
  checkReading(args.kind, args.unit, values, context, state);
  const b = {id: nextId(state, 'biometric'), kind: args.kind, taken_at, values, unit: args.unit, context,
    source: 'manual', device_label: null, rev: 1, ...(args.group ? {group: args.group} : {})};
  confirmWeight(state, b, args.confirmed);
  state.biometrics.push(b);
  log(ctx, 'morselog.reading_added', {record_id: b.id, kind: b.kind});
  return {reading: view(state, b)};
}
function update(ctx, state, args) {
  const b = find(state, args.reading_id);
  const changed = ['taken_at', 'unit', 'context', 'group', ...ALL_FIELDS].filter(k => args[k] !== undefined);
  if (!changed.length) fail('invalid_arguments', 'Give at least one change.');
  const main = measures.find(state, b.kind).required[0];
  if (args.unit !== undefined && args.unit !== b.unit && args[main] === undefined && b.kind !== 'blood_pressure') {
    fail('invalid_arguments', 'A new unit needs the value in that unit too.');
  }
  const values = {...b.values, ...pickValues(args)}, unit = args.unit ?? b.unit, context = args.context ?? b.context;
  checkReading(b.kind, unit, values, context, state);
  if (args.taken_at !== undefined) notInFuture(ctx, args.taken_at);
  if (changed.some(k => k !== 'group')) confirmWeight(state, {...b, taken_at: args.taken_at ?? b.taken_at, values, unit}, args.confirmed);
  Object.assign(b, {taken_at: args.taken_at ?? b.taken_at, values, unit, context, rev: b.rev + 1});
  if (args.group) b.group = args.group; else if (args.group === null) delete b.group;
  log(ctx, 'morselog.reading_updated', {record_id: b.id, changed_fields: changed});
  return {reading: view(state, b)};
}
function remove(ctx, state, args) {
  const b = find(state, args.reading_id), reading = view(state, b);
  state.biometrics.splice(state.biometrics.indexOf(b), 1);
  log(ctx, 'morselog.reading_deleted', {record_id: b.id});
  return {reading};
}

// morselog.biometrics.imported: a device batch is stored whole or not at all.
function importReadings(ctx, state, event) {
  const {device_label, readings} = event.payload, ids = new Set(state.biometrics.map(b => b.id)), batch = [];
  for (const r of readings) {
    if (ids.has(r.reading_id)) fail('invalid_event', 'A reading in the batch reuses an existing reading ID.');
    // IDs in the App's own bio-NNNNNN sequence are reserved for readings the App creates.
    if (idNumber('biometric', r.reading_id) !== null) fail('invalid_event', 'Device reading IDs must not use the App\'s own "bio-" + number form.');
    ids.add(r.reading_id);
    const unit = r.unit ?? (r.kind === 'blood_pressure' ? 'mmHg' : undefined);
    if (!unit) fail('invalid_event', 'Every reading but blood pressure needs a unit.');
    const values = pickValues(r), context = r.context ?? null;
    try { assertActive(state, r.kind); checkReading(r.kind, unit, values, context, state); } catch (e) {
      if (e.code === 'invalid_arguments' || e.code === 'invalid_state') fail('invalid_event', e.message);
      throw e;
    }
    notInFuture(ctx, r.taken_at);   // the event's own time is the current time
    batch.push({id: r.reading_id, kind: r.kind, taken_at: r.taken_at, values, unit, context, source: 'device', device_label, rev: 1});
  }
  state.biometrics.push(...batch);
  log(ctx, 'morselog.readings_imported', {count: batch.length, event_id: event.event_id});
  return state;
}

module.exports = {KG_PER, checkReading, onDate, weights, weightLookup, list, add, update, remove, importReadings, view};
