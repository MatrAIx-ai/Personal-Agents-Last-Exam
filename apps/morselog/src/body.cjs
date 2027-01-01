'use strict';
// The body area: profile and settings (profile.cjs), weight goals (goals.cjs), macro schedule (macros.cjs) and, here,
// the list of measures with the account's custom ones. See src/areas.cjs for the shape every area exports.
const biometrics = require('./biometrics.cjs');
const goals = require('./goals.cjs');
const macros = require('./macros.cjs');
const measures = require('./measures.cjs');
const profile = require('./profile.cjs');
const targets = require('./targets.cjs');
const {presets} = require('../data/macro-presets.json');
const {fail, copy, nextId, requireDate, localDate, today, log} = require('./common.cjs');

const fold = name => name.trim().toLocaleLowerCase('en-US');
const MAX_VALUE = 1e6;

function measureView(state, m, readings, latest) {
  return {kind: m.id, name: m.name, category: m.category, custom: m.custom, status: m.status, about: m.about, words: m.words, values: [...m.fields],
    units: m.units.map(({unit}) => ({unit, ranges: m.fields.map(value => { const {min, max} = measures.bounds(m, value, unit); return {value, minimum: min, maximum: max}; })})),
    preferred_unit: measures.preferredUnit(state, m), readings, latest: latest ? biometrics.view(state, latest) : null};
}
function measuresList(ctx, state, args) {
  const date = args.date === undefined ? today(ctx, state) : requireDate(args.date), seen = new Map();
  for (const b of state.biometrics) {
    if (localDate(b.taken_at, state.profile.time_zone) > date) continue;
    const s = seen.get(b.kind) || {readings: 0, latest: null};
    s.readings++;
    if (!s.latest || Date.parse(b.taken_at) >= Date.parse(s.latest.taken_at)) s.latest = b;
    seen.set(b.kind, s);
  }
  return {date, now: ctx.virtual_now, measures: measures.all(state).filter(m => args.include_archived || m.status === 'active')
    .map(m => measureView(state, m, seen.get(m.id)?.readings ?? 0, seen.get(m.id)?.latest))};
}
function checkMeasure(m) {
  if (!m.name.trim() || !m.unit.trim()) fail('invalid_arguments', 'A measure needs a name and a unit.');
  for (const side of ['minimum', 'maximum']) if (m[side] !== null && !(Math.abs(m[side]) <= MAX_VALUE)) fail('invalid_range', 'A limit is between -1,000,000 and 1,000,000.');
  if (m.minimum !== null && m.maximum !== null && !(m.minimum < m.maximum)) fail('invalid_range', 'The minimum must be below the maximum.');
}
const activeNames = state => measures.all(state).filter(m => m.status === 'active').map(m => fold(m.name));
function measuresCreate(ctx, state, args) {
  const m = {name: args.name.trim(), unit: args.unit.trim(), category: args.category, minimum: args.minimum ?? null, maximum: args.maximum ?? null, status: 'active'};
  checkMeasure(m);
  if (activeNames(state).includes(fold(m.name))) fail('duplicate_name', 'A measure already has this name.');
  const record = {id: nextId(state, 'custom_measure'), ...m};
  state.custom_measures.push(record);
  log(ctx, 'morselog.custom_measure_created', {record_id: record.id});
  return {measure: measureView(state, measures.find(state, record.id), 0, null)};
}
function measuresArchive(ctx, state, args) {
  const m = state.custom_measures.find(x => x.id === args.measure_id);
  if (!m) fail('not_found', 'There is no such custom measure.');
  if (m.status === 'archived') fail('invalid_state', 'This custom measure is already archived.');
  m.status = 'archived';
  log(ctx, 'morselog.custom_measure_archived', {record_id: m.id});
  return {measure: measuresList(ctx, state, {include_archived: true}).measures.find(x => x.kind === m.id)};
}

// One read for the Targets page: the targets of a date with everything they rest on.
function overview(ctx, state, args) {
  const date = args.date === undefined ? today(ctx, state) : requireDate(args.date), {internal, date: _date, ...view} = targets.forDate(state, date);
  return {date, targets: {...view, default_kcal: internal.default_kcal, held: internal.held}, ...profile.get(ctx, state, {date}), goals: goals.get(ctx, state, {date}),
    ...profile.settingsGet(ctx, state), devices: require('./people.cjs').devices(state), presets: copy(presets), versions: copy(targets.ordered(state).reverse())};
}

function validate(d, helpers) {
  const {bad, within} = helpers, names = activeNames(d), ids = new Set(d.custom_measures.map(m => m.id));
  if (new Set(names).size !== names.length) bad('Two active measures share a name.');
  for (const m of d.custom_measures) {
    if (!measures.isCustom(m.id)) bad('Custom measure ' + m.id + ' must have an ID that starts with cm-.');
    within('Custom measure ' + m.id, () => checkMeasure(m));
  }
  for (const b of d.biometrics) if (measures.isCustom(b.kind)) {
    if (!ids.has(b.kind)) bad('Reading ' + b.id + ' names an unknown custom measure.');
    within('Reading ' + b.id, () => biometrics.checkReading(b.kind, b.unit, b.values, b.context, d));
  }
  for (const part of [profile, goals, macros]) part.validate(d, helpers);
}

module.exports = {
  reads: {'profile.get': profile.get, 'goals.get': goals.get, 'measures.list': measuresList, 'macros.list': macros.list, 'settings.get': profile.settingsGet, 'targets.overview': overview},
  writes: {
    'profile.update': profile.update, 'goals.set': goals.set, 'goals.check_in': goals.check, 'goals.end': goals.end,
    'measures.create': measuresCreate, 'measures.archive': measuresArchive,
    'macros.save_template': macros.saveTemplate, 'macros.archive_template': macros.archiveTemplate, 'macros.set_schedule': macros.setSchedule, 'macros.set_day': macros.setDay,
    'settings.update': profile.settingsUpdate
  },
  events: {}, validate, expenditure: profile.expenditure
};
