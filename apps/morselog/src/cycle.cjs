'use strict';
// The menstrual cycle, for a person who turns it on: the periods they record, and from their own dates the day of the cycle,
// its phase and when the next period may start. `state.periods` and `state.cycle` exist only once the feature was used.
const {fail, nextId, requireDate, isDate, addDays, daysBetween, today, log} = require('./common.cjs');

const DEFAULT = {tracking: false, length_days: 28, period_days: 5};
const LIMITS = {length_days: [15, 60], period_days: [1, 15]};
const LUTEAL_DAYS = 14;                      // the usual length of the phase before a period; the rest of a cycle varies
const RECENT = 6, LATE_DAYS = 7, SHORTEST = 10;

const settingsOf = state => ({...DEFAULT, ...state.cycle});
const periodsOf = state => [...(state.periods || [])].sort((a, b) => (a.start < b.start ? -1 : 1));
const mean = xs => Math.round(xs.reduce((a, x) => a + x, 0) / xs.length);
const lengthOf = p => daysBetween(p.start, p.end) + 1;

// The person's own lengths once two are known, and until then what they entered.
function usual(state, periods = periodsOf(state)) {
  const s = settingsOf(state), gaps = periods.slice(1).map((p, i) => daysBetween(periods[i].start, p.start)).filter(n => n >= LIMITS.length_days[0] && n <= LIMITS.length_days[1]).slice(-RECENT);
  const bleeding = periods.filter(p => p.end).map(lengthOf).slice(-RECENT);
  return {length_days: gaps.length > 1 ? mean(gaps) : s.length_days, period_days: bleeding.length > 1 ? mean(bleeding) : s.period_days, cycles: gaps.length};
}
// date -> {day, phase}, both null when nothing can be said: before the first period, long after the last, or in a pregnancy.
function phaser(state) {
  const periods = periodsOf(state), own = usual(state, periods), pregnant = date => state.profile.life_stage.some(s => s.kind === 'pregnancy' && s.from <= date && (s.to === null || date <= s.to));
  return date => {
    const i = periods.findLastIndex(p => p.start <= date);
    if (i < 0 || pregnant(date)) return {day: null, phase: null};
    const p = periods[i], next = periods[i + 1], length = next ? daysBetween(p.start, next.start) : own.length_days, day = daysBetween(p.start, date) + 1;
    if (day > (next ? LIMITS.length_days[1] : length + LATE_DAYS)) return {day: null, phase: null};
    const phase = day <= (p.end ? lengthOf(p) : own.period_days) ? 'period' : day > length ? null : day > length - LUTEAL_DAYS ? 'luteal' : 'follicular';
    return {day, phase};
  };
}
// What the diary shows of a day: null unless the person tracks the cycle.
const onDate = (state, date) => (settingsOf(state).tracking ? phaser(state)(date) : null);
const phaseOn = state => { const at = settingsOf(state).tracking ? phaser(state) : null; return date => (at ? at(date).phase : null); };

const view = p => ({id: p.id, start: p.start, end: p.end, days: p.end ? lengthOf(p) : null});
function get(ctx, state, args) {
  const date = args.date === undefined ? today(ctx, state) : requireDate(args.date), periods = periodsOf(state), own = usual(state, periods), at = phaser(state)(date);
  const last = periods.filter(p => p.start <= date).pop() || null, next = at.day === null ? null : addDays(last.start, own.length_days);
  return {date, ...settingsOf(state), usual: own, ...at, next_period: next, periods: periods.reverse().map(view), total: periods.length};
}

function checkPeriod(state, p, now) {
  if (now && p.start > now) fail('implausible_value', 'A period is recorded once it has begun.');
  if (p.end !== null) {
    if (p.end < p.start) fail('invalid_date_range', 'The last day comes before the first.');
    if (now && p.end > now) fail('implausible_value', 'The last day cannot be later than today. Leave it out until then.');
    if (lengthOf(p) > LIMITS.period_days[1]) fail('implausible_value', 'A period lasts at most ' + LIMITS.period_days[1] + ' days here. Check the dates.');
  }
  for (const o of state.periods || []) if (o.id !== p.id && Math.abs(daysBetween(o.start, p.start)) < SHORTEST) fail('invalid_state', 'Another period begins within ' + SHORTEST + ' days of this one.');
  if ((state.periods || []).some(o => o.id !== p.id && o.start < p.start ? o.end !== null && o.end >= p.start : o.id !== p.id && p.end !== null && p.end >= o.start)) fail('invalid_state', 'This overlaps another period.');
}
const find = (state, id) => (state.periods || []).find(p => p.id === id) || fail('not_found', 'There is no such period.');
function add(ctx, state, args) {
  const p = {id: 'new', start: requireDate(args.start), end: args.end === undefined ? null : requireDate(args.end)};
  checkPeriod(state, p, today(ctx, state));
  p.id = nextId(state, 'period');
  (state.periods ||= []).push(p);
  log(ctx, 'morselog.period_logged', {record_id: p.id});
  return {period: view(p)};
}
function update(ctx, state, args) {
  const p = find(state, args.period_id);
  if (args.start === undefined && args.end === undefined) fail('invalid_arguments', 'Give the first day, the last day or both.');
  const next = {id: p.id, start: args.start === undefined ? p.start : requireDate(args.start), end: args.end === undefined ? p.end : args.end === null ? null : requireDate(args.end)};
  checkPeriod(state, next, today(ctx, state));
  Object.assign(p, next);
  log(ctx, 'morselog.period_updated', {record_id: p.id});
  return {period: view(p)};
}
function remove(ctx, state, args) {
  const p = find(state, args.period_id);
  state.periods.splice(state.periods.indexOf(p), 1);
  log(ctx, 'morselog.period_deleted', {record_id: p.id});
  return {period: view(p)};
}
function set(ctx, state, args) {
  const changed = ['tracking', 'length_days', 'period_days'].filter(k => args[k] !== undefined);
  if (!changed.length) fail('invalid_arguments', 'Give at least one change: tracking, the length of the cycle or of the period.');
  const next = {...settingsOf(state), ...Object.fromEntries(changed.map(k => [k, args[k]]))};
  checkSettings(next);
  state.cycle = next;
  log(ctx, 'morselog.cycle_set', {changed_fields: changed});
  return {cycle: {...next}};
}
function checkSettings(s) {
  for (const [key, [lo, hi]] of Object.entries(LIMITS)) if (!(Number.isInteger(s[key]) && s[key] >= lo && s[key] <= hi)) {
    fail('invalid_range', (key === 'length_days' ? 'A cycle' : 'A period') + ' lasts from ' + lo + ' to ' + hi + ' whole days here.');
  }
}

function validate(d, {bad, within}) {
  if (d.cycle) within('The cycle settings', () => checkSettings(d.cycle));
  const periods = periodsOf(d);
  periods.forEach((p, i) => {
    if (!isDate(p.start) || (p.end !== null && !isDate(p.end))) bad('Period ' + p.id + ' has an invalid date.');
    within('Period ' + p.id, () => checkPeriod({periods: i ? [periods[i - 1]] : []}, p));
  });
}

module.exports = {reads: {'cycle.get': get}, writes: {'cycle.log': add, 'cycle.update': update, 'cycle.delete': remove, 'cycle.set': set}, events: {}, validate, onDate, phaseOn};
