'use strict';
// Biometrics: weight, blood pressure and glucose readings. Values are checked against data/plausibility.json
// in the unit given, stored in that original unit, and converted exactly when read.
const data = require('./data.cjs');
const {fail, nextId, idNumber, checkRange, localDate, round, log} = require('./common.cjs');

const KG_PER_LB = 0.45359237;
const MGDL_PER_MMOLL = 18.0182;
const KIND_UNITS = {weight: ['kg', 'lb'], blood_pressure: ['mmHg'], glucose: ['mg/dL', 'mmol/L']};
const FIELDS = {weight: ['weight'], blood_pressure: ['systolic', 'diastolic', 'pulse'], glucose: ['glucose']};
const REQUIRED = {weight: ['weight'], blood_pressure: ['systolic', 'diastolic'], glucose: ['glucose']};
const ALL_FIELDS = ['weight', 'systolic', 'diastolic', 'pulse', 'glucose'];

// Bounds per (kind, unit). Blood-pressure parts and pulse have one unit each, so their unit is not matched.
function bound(kind, unit) {
  const bounds = data.get().bounds;
  const b = bounds.find(x => x.kind === kind && x.unit === unit) ||
    (['systolic', 'diastolic', 'pulse'].includes(kind) ? bounds.find(x => x.kind === kind) : undefined);
  if (!b) fail('invalid_arguments', 'No plausibility bound is defined for this reading unit.');
  return b;
}
// Builds and checks the values of a reading. Throws implausible_value for any out-of-bounds value.
function checkReading(kind, unit, values, context) {
  if (!KIND_UNITS[kind].includes(unit)) fail('invalid_arguments', 'This unit does not fit the reading kind.');
  for (const field of ALL_FIELDS) {
    if (values[field] !== undefined && !FIELDS[kind].includes(field)) fail('invalid_arguments', 'A ' + kind + ' reading has no ' + field + ' value.');
  }
  for (const field of REQUIRED[kind]) if (values[field] === undefined) fail('invalid_arguments', 'A ' + kind + ' reading needs ' + field + '.');
  if (kind === 'glucose' && !context) fail('invalid_arguments', 'A glucose reading needs a context.');
  if (kind !== 'glucose' && context) fail('invalid_arguments', 'Only glucose readings have a context.');
  for (const field of FIELDS[kind]) {
    if (values[field] === undefined) continue;
    const b = bound(field, unit);
    if (!(values[field] >= b.min && values[field] <= b.max)) fail('implausible_value', 'The ' + field + ' value is outside the plausible range.');
  }
  if (kind === 'blood_pressure' && !(values.systolic > values.diastolic)) fail('implausible_value', 'Systolic must be higher than diastolic.');
}
const pickValues = source => Object.fromEntries(ALL_FIELDS.filter(f => source[f] !== undefined).map(f => [f, source[f]]));

// ---- conversion and views ----
function convert(kind, unit, values, target) {
  if (unit === target) return {...values};
  if (kind === 'weight') return {weight: round(unit === 'lb' ? values.weight * KG_PER_LB : values.weight / KG_PER_LB)};
  if (kind === 'glucose') return {glucose: round(unit === 'mmol/L' ? values.glucose * MGDL_PER_MMOLL : values.glucose / MGDL_PER_MMOLL)};
  return {...values};
}
function preferredUnit(state, kind) {
  if (kind === 'weight') return state.profile.units.mass === 'oz' ? 'lb' : 'kg';
  if (kind === 'glucose') return state.profile.units.glucose;
  return 'mmHg';
}
function view(state, b) {
  const unit = preferredUnit(state, b.kind);
  return {id: b.id, kind: b.kind, taken_at: b.taken_at, date: localDate(b.taken_at, state.profile.time_zone), unit: b.unit,
    values: {...b.values}, context: b.context, source: b.source, device_label: b.device_label, rev: b.rev,
    preferred: {unit, values: convert(b.kind, b.unit, b.values, unit)}};
}
const byTime = (a, b) => Date.parse(a.taken_at) - Date.parse(b.taken_at) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
function onDate(state, date) {
  const tz = state.profile.time_zone;
  return state.biometrics.filter(b => localDate(b.taken_at, tz) === date).sort(byTime).map(b => view(state, b));
}
// date -> body weight in kg from the latest weight reading on or before that local date (or null).
function weightLookup(state) {
  const tz = state.profile.time_zone;
  const weights = state.biometrics.filter(b => b.kind === 'weight').sort(byTime)
    .map(b => ({date: localDate(b.taken_at, tz), kg: b.unit === 'lb' ? b.values.weight * KG_PER_LB : b.values.weight}));
  return date => {
    let kg = null;
    for (const w of weights) { if (w.date > date) break; kg = w.kg; }
    return kg;
  };
}

// ---- tools ----
function list(ctx, state, args) {
  checkRange(args.from, args.to);
  const tz = state.profile.time_zone;
  const readings = state.biometrics.filter(b => (args.kind === undefined || b.kind === args.kind) &&
    localDate(b.taken_at, tz) >= args.from && localDate(b.taken_at, tz) <= args.to).sort(byTime).map(b => view(state, b));
  return {from: args.from, to: args.to, readings};
}
function find(state, id) {
  const b = state.biometrics.find(x => x.id === id);
  if (!b) fail('not_found', 'No reading has this ID.');
  return b;
}
// A reading is a measurement already taken: one dated after the current (virtual) time is refused.
function notInFuture(ctx, takenAt) {
  if (Date.parse(takenAt) > Date.parse(ctx.virtual_now)) fail('implausible_value', 'A reading cannot be dated after the current time.');
}
function add(ctx, state, args) {
  notInFuture(ctx, args.taken_at);
  const values = pickValues(args), context = args.context ?? null;
  checkReading(args.kind, args.unit, values, context);
  const b = {id: nextId(state, 'biometric'), kind: args.kind, taken_at: args.taken_at, values, unit: args.unit, context,
    source: 'manual', device_label: null, rev: 1};
  state.biometrics.push(b);
  log(ctx, 'morselog.reading_added', {record_id: b.id, kind: b.kind});
  return {reading: view(state, b)};
}
function update(ctx, state, args) {
  const b = find(state, args.reading_id);
  const changed = ['taken_at', 'unit', 'context', ...ALL_FIELDS].filter(k => args[k] !== undefined);
  if (!changed.length) fail('invalid_arguments', 'Give at least one field to change.');
  const main = REQUIRED[b.kind][0];
  if (args.unit !== undefined && args.unit !== b.unit && args[main] === undefined && b.kind !== 'blood_pressure') {
    fail('invalid_arguments', 'A new unit needs the ' + main + ' value in that unit.');
  }
  const values = {...b.values, ...pickValues(args)}, unit = args.unit ?? b.unit, context = args.context ?? b.context;
  checkReading(b.kind, unit, values, context);
  if (args.taken_at !== undefined) notInFuture(ctx, args.taken_at);
  Object.assign(b, {taken_at: args.taken_at ?? b.taken_at, values, unit, context, rev: b.rev + 1});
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
    if (!unit) fail('invalid_event', 'Weight and glucose readings need a unit.');
    const values = pickValues(r), context = r.context ?? null;
    try { checkReading(r.kind, unit, values, context); } catch (e) {
      if (e.code === 'invalid_arguments') fail('invalid_event', e.message);
      throw e;
    }
    notInFuture(ctx, r.taken_at);   // the event's own time is the current time
    batch.push({id: r.reading_id, kind: r.kind, taken_at: r.taken_at, values, unit, context, source: 'device', device_label, rev: 1});
  }
  state.biometrics.push(...batch);
  log(ctx, 'morselog.readings_imported', {count: batch.length, event_id: event.event_id});
  return state;
}

module.exports = {KIND_UNITS, checkReading, onDate, weightLookup, list, add, update, remove, importReadings, view};
