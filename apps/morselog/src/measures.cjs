'use strict';
// What a reading can measure: the built-in measures of data/measures.json (weight, blood pressure and glucose keep
// their own value names, the others take `value`) and the account's custom measures (kind = the custom measure's id).
const data = require('./data.cjs');
const {measures} = require('../data/measures.json');
const {fail, round} = require('./common.cjs');

const CUSTOM_ID = /^cm-/;
const FIELDS = {weight: ['weight'], blood_pressure: ['systolic', 'diastolic', 'pulse'], glucose: ['glucose']};
const REQUIRED = {weight: ['weight'], blood_pressure: ['systolic', 'diastolic'], glucose: ['glucose']};
// The profile unit setting (profile.units) that picks between a measure's first and second unit.
const FIRST_UNIT = {mass: 'g', glucose: 'mg/dL'};

const define = m => ({id: m.id, name: m.name, category: m.category, about: m.about, words: m.words || '', custom: false, status: 'active',
  prefer: m.prefer || null, range: m.range || null, fields: FIELDS[m.id] || ['value'], required: REQUIRED[m.id] || ['value'],
  units: m.units.map(u => ({unit: u.unit, factor: u.factor ?? 1, offset: u.offset ?? 0}))});
const defineCustom = m => ({id: m.id, name: m.name, category: m.category, about: 'Your own measure', words: '', custom: true, status: m.status,
  prefer: null, range: [m.minimum, m.maximum], fields: ['value'], required: ['value'], units: [{unit: m.unit, factor: 1, offset: 0}]});
const BUILT_IN = new Map(measures.map(m => [m.id, define(m)]));

const isCustom = kind => CUSTOM_ID.test(kind);
function find(state, kind) {
  const custom = isCustom(kind) && state ? state.custom_measures.find(m => m.id === kind) : null;
  const m = custom ? defineCustom(custom) : BUILT_IN.get(kind);
  if (!m) fail('invalid_arguments', 'There is no such measure; measures.list names every one.');
  return m;
}
const all = state => [...BUILT_IN.values(), ...state.custom_measures.map(defineCustom)];

const toBase = (u, value) => value * u.factor + u.offset;
const fromBase = (u, value) => (value - u.offset) / u.factor;
function convert(measure, unit, values, target) {
  if (unit === target) return {...values};
  const from = measure.units.find(u => u.unit === unit), to = measure.units.find(u => u.unit === target);
  return Object.fromEntries(Object.entries(values).map(([field, v]) => [field, round(fromBase(to, toBase(from, v)))]));
}
// A person who weighs in stone reads every other measure in the first, metric unit.
function preferredUnit(state, measure) {
  if (measure.prefer === 'mass' && state.profile.units.mass === 'st') return (measure.units.find(u => u.unit === 'st') || measure.units[0]).unit;
  const second = measure.prefer && measure.units[1] && state.profile.units[measure.prefer] !== FIRST_UNIT[measure.prefer];
  return measure.units[second ? 1 : 0].unit;
}
// The plausible range {min, max} of one value in the unit it is given in (either side null = open).
function bounds(measure, field, unit) {
  if (measure.range) {
    const u = measure.units.find(x => x.unit === unit);
    const [min, max] = measure.range.map(x => (x === null ? null : Number(fromBase(u, x).toPrecision(4))));
    return {min, max};
  }
  // Blood-pressure parts and pulse have one unit each, so their unit is not matched.
  const list = data.get().bounds;
  return list.find(b => b.kind === field && b.unit === unit) || list.find(b => b.kind === field && measure.id === 'blood_pressure');
}

module.exports = {BUILT_IN, isCustom, find, all, convert, preferredUnit, bounds};
