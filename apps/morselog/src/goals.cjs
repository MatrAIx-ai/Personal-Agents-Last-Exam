'use strict';
// Weight goals. A goal sets the energy target through a target version, so targets keep one history; one goal is active
// at a time. Energy = what the person uses at rest and in daily life, minus or plus the weekly rate.
const biometrics = require('./biometrics.cjs');
const profile = require('./profile.cjs');
const targets = require('./targets.cjs');
const {fail, copy, nextId, requireDate, isDate, addDays, daysBetween, today, round, log} = require('./common.cjs');

const KG_PER_LB = 0.45359237;
const KCAL_PER_KG = 7700;                    // the usual figure for a kilogram of body weight (about 3,500 kcal a pound)
const MAX_KG_PER_WEEK = 1;
const SAME_KG = 0.05;                        // a goal this close to the present weight keeps it
const GOAL_KG = [20, 350];                   // the plausible weights of data/plausibility.json

// The check-in looks at the last four weeks. The energy worked out from the diary needs a weight line and nearly every day logged.
const CHECK = {every: 7, days: 28, readings: 5, span: 14, logged: 20};

const directionOf = g => (g.goal_kg === g.start_kg ? 'maintain' : g.goal_kg < g.start_kg ? 'lose' : 'gain');
const sign = direction => ({lose: -1, maintain: 0, gain: 1})[direction];
const energyFor = (maintenance, direction, rate) => Math.round(maintenance + sign(direction) * rate * KCAL_PER_KG / 7);
const active = state => state.weight_goals.find(g => g.status === 'active') || null;
function view(state, g) {
  const version = state.target_versions.find(v => v.id === g.target_version_id);
  return {...copy(g), checked_on: g.checked_on ?? null, direction: directionOf(g), energy_kcal: version?.energy ? version.energy.kcal : null};
}

function progressOf(g, date, kg) {
  const direction = directionOf(g), left = direction === 'maintain' ? 0 : round(Math.abs(kg - g.goal_kg)), whole = Math.abs(g.goal_kg - g.start_kg);
  const reached = direction === 'lose' ? kg <= g.goal_kg : direction === 'gain' ? kg >= g.goal_kg : Math.abs(kg - g.goal_kg) <= 1;
  const done = sign(direction) * (kg - g.start_kg);
  return {current_kg: round(kg), remaining_kg: reached ? 0 : left, percent: direction === 'maintain' || reached ? 100 : Math.max(0, Math.round(done / whole * 100)), reached,
    expected_on: reached || direction === 'maintain' ? null : addDays(date, Math.ceil(left / g.kg_per_week * 7))};
}

// The line through the last four weeks' weights, the energy eaten on their logged days, and from both the energy that would
// have kept the planned rate: what was eaten, less what the pace was over the plan (or more, when it was under).
function checkIn(state, g, date) {
  const from = addDays(date, 1 - CHECK.days), byDay = new Map(biometrics.weights(state).filter(w => w.date >= from && w.date <= date).map(w => [w.date, w.kg]));
  const points = [...byDay].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([d, value]) => ({date: d, value})), pace = require('./reports.cjs').weeklyTrend(points);
  const eaten = require('./diary.cjs').energyByDay(state, from, addDays(date, -1)), average = eaten.length ? eaten.reduce((a, x) => a + x, 0) / eaten.length : null;   // the last day is not over yet
  const enough = pace !== null && points.length >= CHECK.readings && daysBetween(points[0].date, points[points.length - 1].date) >= CHECK.span && eaten.length >= CHECK.logged;
  const planned = sign(directionOf(g)) * g.kg_per_week, bmr = profile.expenditure(state, date, 0, 0).bmr;
  const last = g.checked_on ?? g.effective_from, next = addDays(last, CHECK.every);
  return {last_on: last, next_on: next, due: date >= next, from, readings: points.length, pace_kg_per_week: pace, planned_kg_per_week: round(planned), logged_days: eaten.length,
    average_kcal: average === null ? null : Math.round(average), measured_kcal: enough ? Math.max(bmr, Math.round(average - (pace - planned) * KCAL_PER_KG / 7)) : null};
}

function get(ctx, state, args) {
  const date = args.date === undefined ? today(ctx, state) : requireDate(args.date);
  const all = [...state.weight_goals].reverse(), g = all.find(x => x.status === 'active' && x.effective_from <= date) || null;
  const kg = biometrics.weightLookup(state)(date), maintenance = profile.maintenance(state, date);
  const from = [addDays(date, -89), ...(g ? [g.effective_from] : [])].sort()[0];
  const byDay = new Map(biometrics.weights(state).filter(w => w.date >= from && w.date <= date).map(w => [w.date, round(w.kg)]));   // the day's last reading
  return {date, goal: g && view(state, g), progress: g && kg !== null ? progressOf(g, date, kg) : null,
    past: all.filter(x => x.status === 'ended').map(x => view(state, x)), weights: [...byDay].slice(-2000).map(([d, value]) => ({date: d, kg: value})),
    maintenance_kcal: maintenance, minimum_kcal: profile.expenditure(state, date, 0, 0).bmr,
    suggested_kcal: g && maintenance !== null && kg !== null ? energyFor(maintenance, directionOf(g), g.kg_per_week) : null, kcal_per_kg: KCAL_PER_KG,
    check_in: g && kg !== null ? checkIn(state, g, date) : null};
}

function endActive(state) {
  const g = active(state);
  if (g) g.status = 'ended';
  return g;
}
const inKg = (value, unit) => round(unit === 'lb' ? value * KG_PER_LB : value);

function set(ctx, state, args) {
  const from = args.effective_from === undefined ? today(ctx, state) : requireDate(args.effective_from, 'effective date');
  const start = biometrics.weightLookup(state)(from), rate = inKg(args.rate_per_week ?? 0, args.unit);
  if (start === null) fail('invalid_state', 'Log a weight first: a goal starts from the present weight.');
  let goal = inKg(args.goal_weight, args.unit);
  if (!(goal >= GOAL_KG[0] && goal <= GOAL_KG[1])) fail('implausible_value', 'The goal weight is outside the plausible range.');
  if (!(rate >= 0)) fail('invalid_range', 'The weekly rate is a positive number, whether losing or gaining.');
  if (rate > MAX_KG_PER_WEEK) fail('invalid_range', 'The weekly rate is at most 1 kg (2.2 lb).');
  if (Math.abs(goal - start) < SAME_KG) goal = round(start);
  const record = {start_kg: round(start), goal_kg: goal, kg_per_week: goal === round(start) ? 0 : rate}, direction = directionOf(record);
  if (direction !== 'maintain' && !rate) fail('invalid_range', 'Give a weekly rate above 0 to reach a different weight.');
  const maintenance = profile.maintenance(state, from), bmr = profile.expenditure(state, from, 0, 0).bmr, kcal = energyFor(maintenance, direction, record.kg_per_week);
  if (kcal < bmr) {
    fail('invalid_range', 'This rate needs ' + kcal + ' kcal a day, below your basal metabolic rate of ' + bmr + ' kcal. Choose a slower rate, at most ' +
      Math.max(0, Math.floor((maintenance - bmr) * 7 / KCAL_PER_KG * 100) / 100) + ' kg a week.');
  }
  const {target_version} = targets.set(ctx, state, {effective_from: from, energy: {kcal}, override_reason: args.override_reason,
    reason: 'Weight goal: ' + (direction === 'maintain' ? 'keep the present weight' : direction + ' weight') + '.'});
  endActive(state);
  const g = {id: nextId(state, 'weight_goal'), created_at: ctx.virtual_now, effective_from: from, ...record, target_version_id: target_version.id, status: 'active'};
  state.weight_goals.push(g);
  log(ctx, 'morselog.weight_goal_set', {record_id: g.id, target_version_id: target_version.id});
  return {goal: view(state, g), target_version};
}

// The weekly check-in: the goal, its start and its progress stay; only the energy moves, or nothing does.
function check(ctx, state, args) {
  const g = active(state), date = today(ctx, state);
  if (!g || g.effective_from > date) fail('invalid_state', 'There is no active weight goal.');
  const figures = get(ctx, state, {date});
  if (args.energy !== 'keep' && !figures.check_in) fail('invalid_state', 'Log a weight first: the check-in starts from it.');
  let version = null;
  if (args.energy !== 'keep') {
    const kcal = args.energy === 'measured' ? figures.check_in.measured_kcal : figures.suggested_kcal;
    if (kcal === null) fail('invalid_state', 'The diary does not hold enough of the last four weeks to work the energy out from it: at least ' + CHECK.readings + ' weights over ' + CHECK.span + ' days and food on ' + CHECK.logged + ' days.');
    if (kcal < figures.minimum_kcal) fail('invalid_range', 'The planned rate needs ' + kcal + ' kcal a day now, below your basal metabolic rate of ' + figures.minimum_kcal + ' kcal. Choose a slower rate.');
    version = targets.set(ctx, state, {effective_from: date, energy: {kcal}, override_reason: args.override_reason, reason: 'Weight goal: weekly check-in.'}).target_version;
    g.target_version_id = version.id;
  }
  g.checked_on = date;
  log(ctx, 'morselog.weight_goal_checked', {record_id: g.id, energy: args.energy});
  return {goal: view(state, g), target_version: version};
}

function end(ctx, state, args) {
  if (!active(state)) fail('invalid_state', 'There is no active weight goal.');
  let version = null;
  if (args.energy === 'maintenance') {
    const kcal = profile.maintenance(state, today(ctx, state));
    if (kcal === null) fail('invalid_state', 'Log a weight first: maintenance energy needs it.');
    version = targets.set(ctx, state, {effective_from: today(ctx, state), energy: {kcal}, override_reason: args.override_reason, reason: 'Weight goal ended: maintenance energy.'}).target_version;
  }
  const g = endActive(state);
  log(ctx, 'morselog.weight_goal_ended', {record_id: g.id});
  return {goal: view(state, g), target_version: version};
}

function validate(d, {bad}) {
  const versions = new Set(d.target_versions.map(v => v.id));
  if (d.weight_goals.filter(g => g.status === 'active').length > 1) bad('Only one weight goal can be active.');
  for (const g of d.weight_goals) {
    if (!isDate(g.effective_from) || (g.checked_on !== undefined && (!isDate(g.checked_on) || g.checked_on < g.effective_from))) bad('Weight goal ' + g.id + ' has an invalid date.');
    if (g.target_version_id !== null && !versions.has(g.target_version_id)) bad('Weight goal ' + g.id + ' names an unknown target version.');
    if (!(g.kg_per_week >= 0 && g.kg_per_week <= MAX_KG_PER_WEEK) || (g.kg_per_week === 0) !== (g.goal_kg === g.start_kg)) bad('Weight goal ' + g.id + ' has an invalid rate.');
    for (const kg of [g.start_kg, g.goal_kg]) if (!(kg >= GOAL_KG[0] && kg <= GOAL_KG[1])) bad('Weight goal ' + g.id + ' has an implausible weight.');
  }
}

module.exports = {get, set, end, check, validate};
