'use strict';
// Reports, all read-only and computed when read: a day's target scores and nutrient balances, the dashboard, the summary
// of a date range and the CSV export. Every figure uses the targets in effect on its own date.
const {resolver, leaves} = require('./foods.cjs');
const units = require('./units.cjs');
const nutrients = require('./nutrients.cjs');
const targets = require('./targets.cjs');
const measures = require('./measures.cjs');
const biometrics = require('./biometrics.cjs');
const {MEALS, fail, requireDate, addDays, daysBetween, today, round} = require('./common.cjs');

// The diary uses scoresFor(), and the other areas load in any order, so these are looked up when a report is read.
const diary = () => require('./diary.cjs');
const activity = () => require('./activity.cjs');
const body = () => require('./body.cjs');

const MAX_DAYS = 366, MAX_FOOD_DAYS = 31, MAX_CSV = 1500000, HISTORY_DAYS = 56, TREND_DAYS = 28;

// ---- target scores ----
// Each group lists nutrients with a target. Bone, immune, antioxidant and metabolism follow the nutrients whose role
// Commission Regulation (EU) No 432/2012 recognizes: "normal bones", "immune system", "protection of cells from oxidative
// stress" and "energy-yielding metabolism".
const SCORES = [
  ['vitamins', 'Vitamins', ['thiamin', 'riboflavin', 'niacin', 'pantothenic_acid', 'vitamin_b6', 'vitamin_b12', 'folate', 'vitamin_a', 'vitamin_c',
    'vitamin_d', 'vitamin_e', 'vitamin_k', 'choline']],
  ['minerals', 'Minerals', ['calcium', 'copper', 'iron', 'magnesium', 'manganese', 'phosphorus', 'potassium', 'selenium', 'sodium', 'zinc']],
  ['electrolytes', 'Electrolytes', ['sodium', 'potassium', 'calcium', 'magnesium']],
  ['bone', 'Bone Health', ['calcium', 'vitamin_d', 'vitamin_k', 'magnesium', 'phosphorus', 'manganese', 'zinc', 'protein']],
  ['antioxidants', 'Antioxidants', ['vitamin_c', 'vitamin_e', 'selenium', 'zinc', 'copper', 'manganese', 'riboflavin']],
  ['immune', 'Immune Support', ['vitamin_a', 'vitamin_b6', 'vitamin_b12', 'vitamin_c', 'vitamin_d', 'folate', 'copper', 'iron', 'selenium', 'zinc']],
  ['metabolism', 'Metabolism', ['thiamin', 'riboflavin', 'niacin', 'pantothenic_acid', 'vitamin_b6', 'vitamin_b12', 'vitamin_c', 'calcium', 'copper',
    'iron', 'magnesium', 'manganese', 'phosphorus']]
];

// ---- nutrient balances ----
// `low` and `high` mark what eating both nutrients at their recommended amounts gives (adults; NIH ODS fact sheets,
// Dietary Guidelines for Americans 2020-2025); potassium to sodium uses the WHO guidelines of 2012.
const PRAL = {protein: 0.49, phosphorus: 0.037, potassium: -0.021, magnesium: -0.026, calcium: -0.013};
const ratio = (top, bottom) => ({needs: [top, bottom], of: sum => (sum[bottom] > 0 ? sum[top] / sum[bottom] : null), unit: null});
const BALANCES = [
  {id: 'omega_6_3', name: 'Omega-6 : Omega-3', ...ratio('omega_6', 'omega_3'), scale: [0, 25], low: null, high: 11,
    note: 'Adequate intakes of linoleic acid (12 to 17 g) and alpha-linolenic acid (1.1 to 1.6 g) are about 11 to 1. More omega-3 lowers the ratio.'},
  {id: 'zinc_copper', name: 'Zinc : Copper', ...ratio('zinc', 'copper'), scale: [0, 20], low: 9, high: 12,
    note: 'Recommended amounts, 8 to 11 mg of zinc with 0.9 mg of copper, are 9 to 12 to 1. Much more zinc than that lowers copper absorption.'},
  {id: 'potassium_sodium', name: 'Potassium : Sodium', ...ratio('potassium', 'sodium'), scale: [0, 10], low: 1.75, high: null,
    note: 'WHO advises at least 3,510 mg of potassium and less than 2,000 mg of sodium a day, which is 1.75 to 1 or more.'},
  {id: 'calcium_magnesium', name: 'Calcium : Magnesium', ...ratio('calcium', 'magnesium'), scale: [0, 6], low: 2.4, high: 3.8,
    note: 'Recommended amounts, 1,000 to 1,200 mg of calcium with 310 to 420 mg of magnesium, are 2.4 to 3.8 to 1.'},
  {id: 'calcium_oxalate', name: 'Calcium : Oxalate', ...ratio('calcium', 'oxalate'), scale: [0, 10], low: null, high: null,
    note: 'Calcium eaten with oxalate binds it in the gut. No public guideline gives a ratio, and few foods report oxalate.'},
  {id: 'omega_6_share', name: 'Omega-6, Share of Energy', needs: ['omega_6'], ofEnergy: 9, unit: '%', scale: [0, 20], low: 5, high: 10,
    note: 'The Dietary Reference Intakes give 5 to 10 percent of the energy as linoleic acid, the main omega-6, at 9 kcal a gram.'},
  {id: 'pral', name: 'Acid Load (PRAL)', needs: Object.keys(PRAL), unit: 'mEq', scale: [-30, 30], low: null, high: 0,
    of: sum => Object.entries(PRAL).reduce((a, [id, k]) => a + k * sum[id], 0),
    note: 'Potential renal acid load: 0.49 × protein (g) + 0.037 × phosphorus − 0.021 × potassium − 0.026 × magnesium − 0.013 × calcium (mg). ' +
      'Below zero is base-forming. Remer and Manz, J Am Diet Assoc 1995;95:791–797.'}
];

// [{food, grams, factor}] of entries, as nutrients.totals() takes them (grams null: no published weight).
const measured = (r, entries) => entries.map(e => {
  const food = r.resolve(e.food.id, e.food.version);
  return {food, ...units.measure(food, e.amount, e.unit)};
});
const sum = list => list.reduce((a, x) => a + x, 0);
const mean = list => (list.length ? sum(list) / list.length : null);

// How much of its target a nutrient met, 0 to 1: the share of the target or the minimum reached, or, above the most it may
// be, that limit's share of the amount. null when it has no target or fewer than half of the day's foods report it.
function met({target, low, high}, value, gap, entries) {
  if ((low === null && high === null) || value === null) return null;
  if (high !== null && value > high) return high / value;
  if (low !== null && value >= low) return target ? Math.min(1, value / target) : 1;
  if (nutrients.mostlyMissing(gap, entries)) return null;
  return low ? value / (target ?? low) : 1;
}

// A balance counts the foods that report every nutrient in it, and needs at least half of the day's foods to. Recipes are
// opened: an ingredient with one of two nutrients says nothing about their ratio. `days` holds the totals of the days that the
// foods are from: over several days a ratio or a share stays what it is, and the acid load, a sum, is given per day.
function balanceOf(b, opened, days) {
  const known = opened.flat().filter(i => b.needs.every(id => i.food.nutrients[id] !== undefined)), foods = opened.length;
  const missing = opened.filter(list => list.some(i => b.needs.some(id => i.food.nutrients[id] === undefined))).length, kcal = list => sum(list.map(i => i.factor * (i.food.nutrients.energy ?? 0))), all = opened.flat(), eaten = kcal(all);
  const out = value => ({value: round(value), foods, missing, lacking: eaten > 0 ? round(Math.max(0, 1 - kcal(known) / eaten)) : 0, lower_bound: !!b.ofEnergy && value !== null && missing > 0});
  if (!known.length || nutrients.mostlyMissing(foods - sum(known.map(i => i.share)), foods)) return out(null);
  // A share of the energy is of all the energy, and its grams are those of the day's total.
  if (b.ofEnergy) { const total = id => sum(days.map(d => d.nutrients[id] ?? 0)); return out(total('energy') > 0 ? 100 * b.ofEnergy * total(b.needs[0]) / total('energy') : null); }
  const value = b.of(Object.fromEntries(b.needs.map(id => [id, sum(known.map(i => i.factor * i.food.nutrients[id]))])));
  return out(b.unit === 'mEq' ? value / days.length : value);
}
function balancesOf(items, days) {
  const opened = items.map(i => leaves(i));
  return BALANCES.map(b => ({id: b.id, name: b.name, ...balanceOf(b, opened, days), unit: b.unit, scale_min: b.scale[0], scale_max: b.scale[1], low: b.low, high: b.high, note: b.note}));
}
// `goals`: nutrient id -> what the day is measured against (src/targets.cjs).
function scoresOf(goals, totals, entries) {
  const share = new Map([...new Set(SCORES.flatMap(([, , list]) => list))].map(id => [id, met(goals.get(id), totals.nutrients[id], totals.gaps[id], entries)]));
  const scores = SCORES.map(([id, name, list]) => {
    const parts = list.map(n => share.get(n)).filter(x => x !== null && x !== undefined);
    return {id, name, score: entries && parts.length * 2 >= list.length ? Math.round(mean(parts) * 100) : null, nutrients: [...list]};
  });
  return {scores, share};
}
function analyse(state, date) {
  const {isLive} = diary(), items = measured(resolver(state), state.entries.filter(e => e.date === date && isLive(e)));
  const totals = nutrients.totals(items), {rows, internal} = targets.forDate(state, date), {scores, share} = scoresOf(internal.goals, totals, items.length);
  return {entries: items.length, totals, rows, share, analysis: {scores, balances: balancesOf(items, [totals])}};
}
// The target scores and nutrient balances of one day (also in diary.get as `analysis`).
const scoresFor = (state, date) => analyse(state, date).analysis;

const SOURCES = [
  ['Commission Regulation (EU) No 432/2012, permitted health claims (score groups)', 'https://eur-lex.europa.eu/eli/reg/2012/432/oj'],
  ['NIH Office of Dietary Supplements, fact sheets (recommended amounts)', 'https://ods.od.nih.gov/factsheets/list-all/'],
  ['Dietary Guidelines for Americans, 2020-2025, Appendix 1 (recommended amounts)', 'https://www.dietaryguidelines.gov/'],
  ['WHO guideline: potassium intake for adults and children (2012)', 'https://www.who.int/publications/i/item/9789241504829'],
  ['WHO guideline: sodium intake for adults and children (2012)', 'https://www.who.int/publications/i/item/9789241504836'],
  ['Remer T, Manz F. Potential renal acid load of foods and its influence on urine pH. J Am Diet Assoc 1995;95:791-797',
    'https://doi.org/10.1016/S0002-8223(95)00219-7']
].map(([title, url]) => ({title, url}));

function scoresGet(ctx, state, args) {
  const date = args.date === undefined ? today(ctx, state) : requireDate(args.date), day = analyse(state, date);
  const used = new Set([...SCORES.flatMap(([, , list]) => list), ...BALANCES.flatMap(b => b.needs)]);
  return {date, entries: day.entries, ...day.analysis, sources: SOURCES.map(s => ({...s})),
    nutrients: day.rows.filter(row => used.has(row.nutrient)).map(row => {
      const part = day.entries ? day.share.get(row.nutrient) ?? null : null;
      return {nutrient: row.nutrient, name: row.name, unit: row.unit, value: day.totals.nutrients[row.nutrient], target: row.target, minimum: row.minimum, maximum: row.maximum,
        percent: part === null ? null : round(part * 100), missing: day.totals.missing[row.nutrient]};
    })};
}

// ---- a range of days ----
function checkReportRange(from, to, most = MAX_DAYS) {
  requireDate(from, 'start date'); requireDate(to, 'end date');
  if (from > to) fail('invalid_date_range', 'The end date is before the start date.');
  if (daysBetween(from, to) + 1 > most) fail('range_too_large', 'Choose at most ' + most + ' days' + (most === MAX_FOOD_DAYS ? ' to list their foods.' : '.'));
}
const datesIn = (from, to) => Array.from({length: daysBetween(from, to) + 1}, (_, i) => addDays(from, i));
// date -> its live entries in the order they were logged.
function entriesByDate(state, from, to) {
  const {isLive} = diary(), byDate = new Map();
  for (const e of state.entries) {
    if (e.date < from || e.date > to || !isLive(e)) continue;
    if (!byDate.has(e.date)) byDate.set(e.date, []);
    byDate.get(e.date).push(e);
  }
  for (const list of byDate.values()) list.sort((a, b) => Date.parse(a.logged_at) - Date.parse(b.logged_at) || (a.id < b.id ? -1 : 1));
  return byDate;
}
// The account without the weight readings that cannot matter from `from` on: the expenditure of a date looks through all
// of them, so a run of days is much faster with the few that can.
function withWeightsFrom(state, from) {
  const start = Date.parse(from) - 2 * 86400000, before = b => b.kind === 'weight' && Date.parse(b.taken_at) < start;
  const last = state.biometrics.filter(before).reduce((best, b) => (best && Date.parse(best.taken_at) >= Date.parse(b.taken_at) ? best : b), null);
  return {...state, biometrics: state.biometrics.filter(b => b === last || !before(b))};
}

// The limits of one day as a report lists them. Energy and a macro split have one number, which is then both.
const limitsOf = (goal, row) => ({minimum: goal.target ?? row?.minimum ?? null, maximum: goal.target ?? row?.maximum ?? null, basis: targets.basisOf(goal)});
// One nutrient: `days` are the counted days [{date, value, missing, gap, entries, limits, status}], `plans` every day's limits.
function nutrientSummary(id, days, plans) {
  const info = nutrients.describe(id), known = days.filter(d => d.value !== null), count = status => days.filter(d => d.status === status).length;
  const pick = better => {
    const best = known.reduce((a, d) => (a === null || better(d.value, a.value) ? d : a), null);
    return best && {date: best.date, value: best.value};
  };
  // The average of the limits is over the same days as the average of the amounts, so the two can be compared.
  const side = key => round(mean((known.length ? known : days).map(d => d.limits[key]).filter(x => x !== null)));
  const eaten = sum(known.map(d => d.kcal)), against = known.filter(d => d.limits.basis > 0), basis = sum(against.map(d => d.limits.basis));
  const periods = [];
  for (const {date, limits: {minimum, maximum}, set_by} of plans) {
    const last = periods[periods.length - 1];
    if (last && last.minimum === minimum && last.maximum === maximum && last.set_by === set_by) last.to = date;
    else periods.push({from: date, to: date, minimum, maximum, set_by});
  }
  return {nutrient: id, name: info.name, unit: info.unit, group: info.group, average: round(mean(known.map(d => d.value))),
    lowest: pick((a, b) => a < b), highest: pick((a, b) => a > b), minimum: side('minimum'), maximum: side('maximum'), percent: basis ? round(100 * sum(against.map(d => d.value)) / basis) : null,
    lacking: eaten ? round(sum(known.map(d => d.lacking * d.kcal)) / eaten) : 0, days_averaged: known.length, days_partial: known.filter(d => d.missing).length, days_low_coverage: known.filter(d => nutrients.mostlyMissing(d.gap, d.entries)).length,
    days_under: count('under'), days_within: count('within'), days_over: count('over'), days_not_judged: count('not_reported') + count('unset'), targets: periods};
}

// ---- body measures ----
const FIELD_NAME = {systolic: 'Systolic', diastolic: 'Diastolic', pulse: 'Pulse'};
// One series per measure (blood pressure has three) in the order of the measure list, in the profile's units: {id, kind, field, name, unit, category, list: [{date, value}]}.
function measureSeries(state, to) {
  const series = new Map();
  for (const reading of [...state.biometrics].sort((a, b) => Date.parse(a.taken_at) - Date.parse(b.taken_at))) {
    const v = biometrics.view(state, reading);
    if (v.date > to) continue;
    for (const [field, value] of Object.entries(v.preferred.values)) {
      const id = FIELD_NAME[field] ? v.kind + '.' + field : v.kind;
      if (!series.has(id)) {
        series.set(id, {id, kind: v.kind, field, name: FIELD_NAME[field] || v.name, unit: field === 'pulse' ? 'bpm' : v.preferred.unit, category: v.category, list: []});
      }
      series.get(id).list.push({date: v.date, value});
    }
  }
  const order = new Map(measures.all(state).map((m, i) => [m.id, i]));
  return [...series.values()].sort((a, b) => order.get(a.kind) - order.get(b.kind));
}
// One point per date: the mean of its readings.
function dailyPoints(list) {
  const byDate = new Map();
  for (const {date, value} of list) byDate.set(date, [...(byDate.get(date) || []), value]);
  return [...byDate].map(([date, values]) => ({date, value: round(mean(values))}));
}
function measureSummary({list, ...series}, from, daily) {
  const inRange = list.filter(x => x.date >= from), values = inRange.map(x => x.value), first = inRange[0] || null, last = inRange[inRange.length - 1] || null;
  return {...series, readings: inRange.length, average: round(mean(values)), lowest: values.length ? Math.min(...values) : null,
    highest: values.length ? Math.max(...values) : null, first, last, change: inRange.length > 1 ? round(last.value - first.value) : null,
    latest: list[list.length - 1], points: daily ? dailyPoints(inRange) : []};
}

// ---- summary ----
const MAIN = ['energy', 'protein', 'carbs', 'fat'];
function rangeOf(ctx, state, args) {
  if (args.from !== undefined && args.last_days !== undefined) fail('invalid_arguments', 'Give a first day or a number of days, not both.');
  const to = args.to ?? today(ctx, state);
  return {from: args.from ?? addDays(requireDate(to, 'end date'), 1 - (args.last_days ?? 28)), to};
}
const accountOf = state => ({display_name: state.profile.display_name, timezone: state.profile.time_zone});
// The nutrients the diary shows: the registry's default, or the person's own choice.
const isShown = (state, n) => state.settings.visible_nutrients[n.id] ?? n.visible;
const shownIn = (state, id) => isShown(state, nutrients.info(id === 'net_carbs' ? 'carbs' : id));
function summary(ctx, state, args) {
  const {from, to} = rangeOf(ctx, state, args), basis = args.days ?? 'logged', daily = args.daily !== false, listFoods = args.foods === true;
  checkReportRange(from, to);
  if (listFoods) checkReportRange(from, to, MAX_FOOD_DAYS);
  // Whoever counts net carbs sees them beside carbs: their target is for those.
  const net = state.settings.carbs === 'net', ids = [...new Set((args.nutrients || [...MAIN, ...state.settings.highlighted]).flatMap(id => (net && id === 'carbs' ? ['carbs', 'net_carbs'] : [id])))];
  const {addWater, dayTotals, waterByDate} = diary(), r = resolver(state), entries = entriesByDate(state, from, to), plan = targets.planner(state);
  const records = new Map(state.days.map(d => [d.date, d])), water = waterByDate(state), burned = activity().burner(state);
  const minutes = new Map();
  for (const e of state.exercise) minutes.set(e.date, [...(minutes.get(e.date) || []), e.minutes]);

  const series = new Map(ids.map(id => [id, {days: [], plans: []}])), scores = [], items = [], dayTotalsOf = [], rows = [];
  for (const date of datesIn(from, to)) {
    const list = entries.get(date) || [], record = records.get(date), status = record ? record.status : 'open';
    const counted = list.length > 0 && (basis === 'logged' || status === 'completed');
    const {rows: own, energy, internal: {goals}} = plan(date), rowOf = new Map(own.map(row => [row.nutrient, row])), goal = id => goals.get(id) || targets.NO_GOAL, limits = new Map(ids.map(id => [id, limitsOf(goal(id), rowOf.get(id))]));
    const day = {date, status, counted, entries: list.length, values: {}, partial: [], lacking: {}, under: [], over: [], exercise_minutes: sum(minutes.get(date) || []),
      exercise_kcal: burned(date), water_ml: round(water.get(date) || 0)};
    for (const [id, s] of series) s.plans.push({date, limits: limits.get(id), set_by: id === 'energy' ? energy.set_by : rowOf.get(id)?.set_by ?? null});
    if (list.length) {
      const totals = dayTotals(r, list);
      addWater(totals, day.water_ml, state.settings);
      for (const [id, s] of series) {
        const {value, missing, gap, lacking} = nutrients.amountOf(totals, id, state.settings), verdict = targets.judge(goal(id), value, gap, list.length);
        day.values[id] = value;
        if (value !== null && missing) day.partial.push(id);
        if (lacking) day.lacking[id] = lacking;
        if (verdict === 'over' || verdict === 'under') day[verdict].push(id);
        if (counted) s.days.push({date, value, missing, gap, lacking, kcal: totals.nutrients.energy ?? 0, entries: list.length, limits: limits.get(id), status: verdict});
      }
      if (counted) {
        scores.push(scoresOf(goals, totals, list.length).scores);
        items.push(...measured(r, list));
        dayTotalsOf.push(totals);
      }
    }
    if (listFoods) {
      day.foods = MEALS.flatMap(meal => list.filter(e => e.meal === meal)).map(e => {
        const [{food, factor}] = measured(r, [e]);
        return {meal: e.meal, name: food.name, amount: e.amount, unit: e.unit, kcal: food.nutrients.energy === undefined ? null : round(factor * food.nutrients.energy)};
      });
      day.note = record ? record.note : '';
    }
    rows.push(day);
  }
  const wet = rows.filter(d => d.water_ml > 0), active = rows.filter(d => d.exercise_minutes > 0), ml = sum(wet.map(d => d.water_ml));
  const known = i => scores.map(list => list[i].score).filter(x => x !== null);
  return {
    from, to, today: today(ctx, state), account: accountOf(state), basis, counts: {days: rows.length, logged: rows.filter(d => d.entries).length, completed: rows.filter(d => d.status === 'completed').length,
      counted: rows.filter(d => d.counted).length},
    nutrients: ids.map(id => ({...nutrientSummary(id, series.get(id).days, series.get(id).plans), shown: shownIn(state, id)})),
    analysis: {scores: SCORES.map(([id, name, list], i) => ({id, name, score: known(i).length ? Math.round(mean(known(i))) : null, nutrients: [...list]})),
      balances: balancesOf(items, dayTotalsOf)},
    exercise: {days: active.length, entries: sum(active.map(d => minutes.get(d.date).length)), minutes: round(sum(active.map(d => d.exercise_minutes))),
      kcal: round(sum(rows.map(d => d.exercise_kcal)))},
    water: {days: wet.length, ml: round(ml), average_ml: wet.length ? round(ml / wet.length) : null, goal_ml: state.settings.water.goal_ml, unit: state.settings.water.unit},
    measures: measureSeries(state, to).map(s => measureSummary(s, from, daily)),
    days: daily || listFoods ? rows : []
  };
}

// ---- dashboard ----
// Runs of consecutive dates in a sorted list: [{from, to, days}].
function runs(dates) {
  const out = [];
  for (const date of dates) {
    const last = out[out.length - 1];
    if (last && addDays(last.to, 1) === date) { last.to = date; last.days++; } else out.push({from: date, to: date, days: 1});
  }
  return out;
}
function streakOf(dates, now) {
  const all = runs(dates.filter(d => d <= now)), last = all[all.length - 1];
  const best = all.reduce((a, x) => (a && a.days >= x.days ? a : x), null);
  return {current: last && last.to >= addDays(now, -1) ? last.days : 0, longest: best ? best.days : 0, longest_from: best ? best.from : null,
    longest_to: best ? best.to : null, logged_today: !!last && last.to === now};
}
// The change per week of the least-squares line through [{date, value}]; null unless the points span a week.
function weeklyTrend(points) {
  if (points.length < 2 || daysBetween(points[0].date, points[points.length - 1].date) < 7) return null;
  const x = points.map(p => daysBetween(points[0].date, p.date)), mx = mean(x), my = mean(points.map(p => p.value));
  return round(7 * sum(points.map((p, i) => (x[i] - mx) * (p.value - my))) / sum(x.map(v => (v - mx) ** 2)));
}
function weightPart(ctx, state, now) {
  const [series] = measureSeries({...state, biometrics: state.biometrics.filter(b => b.kind === 'weight')}, now), points = series ? dailyPoints(series.list) : [];
  const unit = measures.preferredUnit(state, measures.find(state, 'weight')), latest = series ? series.list[series.list.length - 1] : null;
  const inUnit = kg => round(kg / require('./biometrics.cjs').KG_PER[unit]);
  const recent = points.filter(p => p.date > addDays(now, -TREND_DAYS)), perWeek = weeklyTrend(recent);
  const {goal: g, progress, check_in} = body().reads['goals.get'](ctx, state, {});
  const goal = g && {id: g.id, from: g.effective_from, start: inUnit(g.start_kg), goal: inUnit(g.goal_kg), per_week: inUnit(Math.abs(g.kg_per_week)),
    reached: !!progress && progress.reached, progress_percent: progress ? progress.percent : 0, planned_date: progress ? progress.expected_on : null,
    check_in_due: !!check_in && check_in.due};
  // The date the last weeks' trend reaches the goal: only while it moves towards it, and within five years.
  const left = goal && latest && !goal.reached ? goal.goal - latest.value : 0, weeks = left && perWeek ? left / perWeek : -1;
  return {unit, latest, points, goal, trend: perWeek === null ? null : {per_week: perWeek, readings: recent.length, from: recent[0].date},
    forecast_date: weeks > 0 && weeks <= 260 ? addDays(now, Math.ceil(weeks * 7 - 1e-6)) : null};
}
// Hours slept, from the biometric of that name, over the last four weeks.
function sleepPart(state, now) {
  const [series] = measureSeries({...state, biometrics: state.biometrics.filter(b => b.kind === 'sleep')}, now), points = series ? dailyPoints(series.list) : [];
  const recent = points.filter(p => p.date > addDays(now, -TREND_DAYS));
  return {latest: points[points.length - 1] ?? null, average: round(mean(recent.map(p => p.value))), points: recent};
}
// Where the average of a summarized nutrient stands, as the report marks it: one number (energy, a macro split) is met within a
// tenth, anything else is a range. Below its target needs a day that could be judged so: a sum with large gaps says nothing.
function standing(n) {
  const one = n.minimum !== null && n.minimum === n.maximum;
  if (n.average === null) return null;
  if (one ? n.percent > 110 : n.maximum !== null && n.average > n.maximum) return 'over';
  return (one ? n.percent < 90 : n.minimum !== null && n.average < n.minimum) && n.days_under ? 'under' : null;
}
// The seven days before today, on average: every nutrient above its maximum and the three furthest below their target, among those
// the diary shows.
function weekPart(ctx, state, now) {
  const from = addDays(now, -7), to = addDays(now, -1);
  const ids = nutrients.registry().filter(n => n.id !== 'energy' && isShown(state, n)).map(n => n.id);
  const s = summary(ctx, state, {from, to, nutrients: ids, daily: false}), ratio = (n, side) => n.average / n[side];
  const list = (which, side) => s.nutrients.filter(n => standing(n) === which).sort((a, b) => (which === 'over' ? -1 : 1) * (ratio(a, side) - ratio(b, side)) || 0)
    .map(n => ({nutrient: n.nutrient, name: n.name, unit: n.unit, average: n.average, limit: n[side], percent: n[side] ? round(ratio(n, side) * 100) : null, partial: n.days_partial > 0, lacking: n.lacking}));
  return {from, to, days: s.counts.counted, short: list('under', 'minimum').slice(0, 3), over: list('over', 'maximum')};
}
function dashboard(ctx, state) {
  const now = today(ctx, state), from = addDays(now, 1 - HISTORY_DAYS), live = state.entries.filter(diary().isLive);
  const dates = [...new Set(live.map(e => e.date))].sort(), r = resolver(state), entries = entriesByDate(state, from, now);
  const plan = targets.planner(state), burned = activity().burner(state), light = withWeightsFrom(state, from);
  const history = datesIn(from, now).map(date => {
    const list = measured(r, entries.get(date) || []), consumed = round(sum(list.map(i => i.factor * (i.food.nutrients.energy ?? 0)))), exercise = burned(date);
    return {date, entries: list.length, consumed, burned: body().expenditure(light, date, exercise, consumed).total, exercise,
      target: plan(date).internal.day_kcal};
  });
  const {date: _date, ...last} = history[history.length - 1], fasting = activity().reads['fasting.get'](ctx, state, {}), f = fasting.current;
  return {
    date: now, account: accountOf(state), streak: streakOf(dates, now),
    totals: {foods: live.length, days_logged: dates.length, days_completed: state.days.filter(d => d.status === 'completed').length,
      exercises: state.exercise.length, readings: state.biometrics.length, fasts: fasting.stats.completed, first_day: dates[0] ?? null},
    today: {...last, remaining: last.target === null ? null : round(last.target - last.consumed)},
    energy_history: history, weight: weightPart(ctx, state, now),
    fasting: {current: f && {id: f.id, preset: f.preset, goal_hours: f.goal_hours, start_at: f.start_at, end_at: f.end_at, hours: f.hours},
      completed: fasting.stats.completed, longest_hours: fasting.stats.longest_hours, total_hours: fasting.stats.total_hours, average_hours: fasting.stats.average_hours},
    sleep: sleepPart(state, now), week: weekPart(ctx, state, now), devices: require('./people.cjs').devices(state)
  };
}

// ---- export ----
const MEAL_NAME = {uncategorized: 'Uncategorized', breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner', snacks: 'Snacks'};
const LABEL = ['energy', 'protein', 'carbs', 'fiber', 'sugars', 'added_sugars', 'fat', 'saturated', 'trans', 'cholesterol', 'sodium', 'potassium',
  'calcium', 'iron', 'vitamin_d'];
// One CSV cell. A spreadsheet runs text that starts with =, +, -, @, a tab or a carriage return as a formula, so such text
// gets an apostrophe in front; a plain number keeps its sign.
function cell(value) {
  if (value === null || value === undefined) return '';
  let s = String(value);
  if (/^[=+\-@\t\r]/.test(s) && !/^[+-]?\d+(\.\d+)?$/.test(s) && typeof value !== 'number') s = "'" + s;
  return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}
const csv = rows => rows.map(row => row.map(cell).join(',') + '\r\n').join('');
const column = id => { const n = nutrients.info(id); return n.name + ' (' + n.unit + ')'; };
// The last column: the columns whose figure in the row is a lower bound, because foods or ingredients with a tenth of the energy or
// more do not report the value.
const PARTLY = 'Partly reported', partly = (ids, lacking = {}) => ids.filter(id => lacking[id] >= nutrients.NOTABLE).map(id => nutrients.describe(id).name).join('; ');
function localTime(state) {
  const format = new Intl.DateTimeFormat('en-GB', {timeZone: state.profile.time_zone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23'});
  return instant => format.format(new Date(instant));
}

// kind -> [column names, rows]
const EXPORTS = {
  diary(ctx, state, {from, to}, ids) {
    const r = resolver(state), time = localTime(state), names = {...MEAL_NAME, ...state.settings.diary.groups}, byDate = entriesByDate(state, from, to);
    const rows = datesIn(from, to).flatMap(date => MEALS.flatMap(meal => (byDate.get(date) || []).filter(e => e.meal === meal))).map(e => {
      const [{food, grams, factor}] = measured(r, [e]);
      return [e.date, time(e.logged_at), names[e.meal], food.name, e.amount, e.unit, round(grams),
        ...ids.map(id => (food.nutrients[id] === undefined ? null : round(factor * food.nutrients[id]))), partly(ids.filter(id => food.nutrients[id] !== undefined), food.lacking)];
    });
    return [['Date', 'Time logged', 'Meal', 'Food', 'Amount', 'Unit', 'Weight (g)', ...ids.map(column), PARTLY], rows];
  },
  nutrients(ctx, state, {from, to}, ids) {
    const s = summary(ctx, state, {from, to, nutrients: ids}), notes = new Map(state.days.map(d => [d.date, d.note]));
    const status = {open: 'Open', completed: 'Completed', reopened: 'Reopened'};
    return [['Date', 'Day status', 'Foods', ...ids.map(column), 'Exercise (kcal)', 'Water logged (ml)', 'Note', PARTLY],
      s.days.filter(d => d.entries || d.exercise_minutes || d.water_ml || notes.get(d.date)).map(d => [d.date, status[d.status], d.entries,
        ...ids.map(id => d.values[id]), d.exercise_kcal, d.water_ml, notes.get(d.date) || '', partly(ids.filter(id => (d.values[id] ?? null) !== null), d.lacking)])];
  },
  biometrics(ctx, state, {from, to}) {
    const time = localTime(state), context = {fasting: 'Fasting', before_meal: 'Before a meal', after_meal: 'After a meal'};
    const views = [...state.biometrics].sort((a, b) => Date.parse(a.taken_at) - Date.parse(b.taken_at)).map(b => biometrics.view(state, b));
    return [['Date', 'Time', 'Measure', 'Value', 'Unit', 'Context', 'Source'], views.filter(v => v.date >= from && v.date <= to)
      .flatMap(v => Object.entries(v.values).map(([field, value]) => [v.date, time(v.taken_at), v.name + (FIELD_NAME[field] ? ', ' + FIELD_NAME[field].toLowerCase() : ''),
        value, field === 'pulse' ? 'bpm' : v.unit, v.context ? context[v.context] : '', v.source === 'device' ? v.device_label : 'Entered']))];
  },
  exercise(ctx, state, {from, to}) {
    const rows = [];
    for (let start = from; start <= to; start = addDays(start, 92)) {   // exercise.list reads at most 92 days
      const end = addDays(start, 91);
      rows.push(...activity().reads['exercise.list'](ctx, state, {from: start, to: end < to ? end : to}).exercise);
    }
    return [['Date', 'Exercise', 'Minutes', 'MET', 'Energy burned (kcal)', 'Burn'],
      rows.map(e => [e.date, e.name, e.minutes, e.met, e.kcal, e.entered_kcal ? 'Entered' : 'Computed'])];
  }
};
function exportCsv(ctx, state, args) {
  const {kind, from, to} = args;
  checkReportRange(from, to);
  if (args.nutrients && kind !== 'diary' && kind !== 'nutrients') fail('invalid_arguments', 'Only the diary and nutrients exports have nutrient columns.');
  const ids = args.nutrients ? [...new Set(args.nutrients)] : kind === 'diary' ? LABEL : nutrients.registry().map(n => n.id);
  const [columns, rows] = EXPORTS[kind](ctx, state, {from, to}, ids), text = csv([columns, ...rows]);
  if (Buffer.byteLength(text) > MAX_CSV) fail('range_too_large', 'This export is larger than 1.5 MB. Choose fewer days' + (kind === 'diary' || kind === 'nutrients' ? ' or fewer nutrients.' : '.'));
  return {kind, from, to, filename: 'morselog-' + kind + '-' + from + (from === to ? '' : '-to-' + to) + '.csv', mime_type: 'text/csv', columns, rows: rows.length, text};
}

module.exports = {
  reads: {'dashboard.get': dashboard, 'reports.summary': summary, 'reports.scores': scoresGet, 'reports.export': exportCsv},
  writes: {}, events: {}, validate() {}, scoresFor, weeklyTrend
};
