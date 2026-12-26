'use strict';
// The feature-area records of the default seed: exercise, water, fasts, weight goals, own measures and further readings,
// macro templates with their schedule, saved meals, repeating items, favourites, shares, proposals and notices, and the
// settings. Used by tools/generate-seeds.cjs, which passes the diary it has made: every record here follows from that
// diary (which days she logged, when she ate, what she weighed, her notes and targets). Same randomness, same rules.
//
//   addAreas(seed, kit)   fills the area lists of `seed`, merges the further readings and sets the counters
//
// Shares, proposals and notices are made by the App's own handlers (src/sharing.cjs), run in time order with the clock
// set to each moment, so a seeded notice reads exactly as the App would have written it.
const SETTINGS = {
  visible_nutrients: {},
  highlighted: ['fiber', 'iron', 'calcium', 'vitamin_a', 'vitamin_c', 'vitamin_b12', 'folate', 'potassium'],
  carbs: 'net',
  water: {unit: 'fl oz', goal_ml: 1900, sizes_ml: [237, 355, 473], count_in_totals: true},
  energy: {baseline: 'light', bmr_kcal: null, tef: false, add_exercise: false, third_ring: 'remaining'},
  diary: {groups: {}, show_uncategorized: true, show_macros: true, start_week_on: 'sun'},
  body_fat_pct: null,
  research_opt_in: false
};
const LISTS = ['exercise', 'water', 'fasts', 'weight_goals', 'custom_measures', 'macro_templates', 'macro_schedules', 'day_targets', 'saved_meals',
  'repeat_items', 'favorites', 'grants', 'proposals', 'notices'];
const COUNTERS = {exercise: 'exercise', water: 'water', fast: 'fasts', weight_goal: 'weight_goals', custom_measure: 'custom_measures',
  macro_template: 'macro_templates', schedule: 'macro_schedules', day_target: 'day_targets', saved_meal: 'saved_meals', repeat_item: 'repeat_items',
  favorite: 'favorites', grant: 'grants', proposal: 'proposals', notice: 'notices'};
const emptyRecords = () => ({...Object.fromEntries(LISTS.map(k => [k, []])), settings: structuredClone(SETTINGS)});

const pad = (n, width) => String(n).padStart(width, '0');
const minutesOf = stamp => Number(stamp.slice(11, 13)) * 60 + Number(stamp.slice(14, 16));
const isLive = e => !e.history || e.history[e.history.length - 1].change !== 'deleted';

// ---------------------------------------------------------------------------------------------------
// The diary as the other records see it: per logged date the first and last food, whether it was logged as she ate
// (not all at once at night or the next morning), and when a completed day was closed.
function diaryDays(seed, kit) {
  const days = new Map(), record = new Map(seed.days.map(d => [d.date, d]));
  for (const e of seed.entries.filter(isLive)) {
    const d = days.get(e.date) || days.set(e.date, {date: e.date, times: [], sameDay: true, meals: new Set()}).get(e.date);
    if (e.logged_at.slice(0, 10) === e.date) d.times.push(minutesOf(e.logged_at)); else d.sameDay = false;
    d.meals.add(e.meal);
  }
  for (const d of days.values()) {
    d.first = Math.min(...d.times); d.last = Math.max(...d.times);
    d.live = d.sameDay && d.first < 720 && d.last - d.first > 240;
    d.closed = record.get(d.date)?.status === 'completed' ? kit.ms(record.get(d.date).updated_at) : null;
  }
  return days;
}
// A stamp on a date that is not after the clock, and not after the day was closed (a closed day takes no more entries).
function within(kit, day, minutes, travel) {
  const at = kit.stamp(day.date, minutes, travel ? travel.offset : undefined), limit = Math.min(kit.CLOCK_MS - 60000, day.closed ? day.closed - 60000 : Infinity);
  return kit.ms(at) <= limit ? at : kit.isoLike(limit, at);
}

// ---------------------------------------------------------------------------------------------------
// Exercise: her habits by period. Each choice is [weight, code, minutes from, to, step, hour from, to]; codes are the 2024
// Adult Compendium's (data/met.json). Strength training starts the week of her note of 2025-03-10 and falls on Tuesdays
// and Thursdays; after the cardiology visit of 2026-10-15 she walks most days.
const WALK = '17190', BRISK = '17200', STROLL = '17151', LIFT = '02054', LIFT_HARD = '02050', YOGA = '02150', FLOW = '02185', JOG = '12020', RUN_WALK = '12010',
  RIDE = '01020', BIKE = '01200', ELLIPTICAL = '02048', TREADMILL = '17355', STRETCH = '02101', HIKE = '17082';
const PERIODS = [
  {from: '2025-01-02', to: '2025-03-09', walk: .3, yoga: .4, other: [[2, TREADMILL, 25, 40, 5, 1080, 1140], [1, BIKE, 20, 35, 5, 1080, 1140]], otherRate: .08},
  {from: '2025-03-10', to: '2025-06-22', lift: .88, walk: .2, yoga: .12, other: [[3, RUN_WALK, 20, 35, 5, 420, 480], [1, ELLIPTICAL, 20, 30, 5, 1080, 1140]], otherRate: .07},
  {from: '2025-06-23', to: '2025-08-31', lift: .5, walk: .16, yoga: 0, other: [[4, RIDE, 45, 90, 5, 540, 660], [2, JOG, 20, 35, 5, 420, 470]], otherRate: .12},
  {from: '2025-09-01', to: '2025-12-19', lift: .55, walk: .26, yoga: .3, other: [[2, JOG, 25, 40, 5, 540, 620], [1, BIKE, 25, 40, 5, 1080, 1140]], otherRate: .05},
  {from: '2025-12-20', to: '2026-01-04', lift: 0, walk: .22, yoga: 0, other: [[1, STROLL, 30, 60, 10, 840, 960]], otherRate: .05},
  {from: '2026-01-05', to: '2026-03-31', lift: .72, walk: .14, yoga: .25, other: [[2, 'spin', 45, 45, 5, 1095, 1110], [1, ELLIPTICAL, 20, 35, 5, 1080, 1140]], otherRate: .09},
  {from: '2026-04-01', to: '2026-09-15', lift: .42, walk: .15, yoga: .1, other: [[3, RIDE, 40, 95, 5, 530, 650], [2, JOG, 20, 40, 5, 420, 480], [1, HIKE, 80, 150, 10, 540, 600]], otherRate: .09},
  {from: '2026-09-16', to: '2026-10-14', lift: .25, walk: .12, yoga: .1, other: [[1, STRETCH, 10, 20, 5, 1260, 1290]], otherRate: .04},
  {from: '2026-10-15', to: '2026-11-18', lift: .5, walk: .62, yoga: .4, other: [[1, STRETCH, 10, 20, 5, 1260, 1290]], otherRate: .08}
];
// Days with a story of their own: holidays, the two trips, the hotel gym of her note of 2026-05-19, and the clock day.
const SPECIAL_EXERCISE = {
  '2025-05-26': [['15720', 40, 900]], '2025-07-04': [['15720', 45, 960]], '2025-08-11': [['18210', 50, 630]], '2025-08-13': [[HIKE, 130, 520]], '2025-08-15': [[STROLL, 60, 1080]],
  '2025-10-31': [['17162', 45, 1110]], '2025-11-27': [[WALK, 40, 960]], '2025-12-25': [[STROLL, 35, 900]], '2026-01-01': [], '2026-05-17': [[WALK, 95, 840]],
  '2026-05-19': [[TREADMILL, 30, 400, 128]], '2026-05-21': [[STROLL, 70, 1080]], '2026-07-04': [['15720', 60, 930]], '2026-11-14': [[STROLL, 30, 1170]],
  '2026-11-16': [], '2026-11-17': [[BRISK, 35, 1065]], '2026-11-18': [[BRISK, 25, 425]]
};
const CUSTOM_EXERCISE = {spin: {name: 'Indoor cycling class', kcal: [330, 420]}, reformer: {name: 'Reformer Pilates class', kcal: [150, 210]}};

function exercise(kit, days) {
  const R = new kit.Rng('exercise'), out = [];
  const add = (day, code, minutes, at, kcal) => {
    const custom = CUSTOM_EXERCISE[code], travel = kit.travelOn(day.date), done = at + minutes + R.int(4, 50);
    const logged = Math.min(Math.max(done, day.live || day.date === kit.TODAY ? 0 : R.int(1230, 1320)), 1425);
    out.push({date: day.date, code: custom ? null : code, name: custom ? custom.name : null, minutes, kcal: custom ? 10 * R.int(custom.kcal[0] / 10, custom.kcal[1] / 10) : kcal ?? null,
      logged_at: within(kit, day, logged, travel), rev: R.chance(.05) ? 2 : 1});
  };
  for (let date = kit.FIRST; date <= kit.TODAY; date = kit.addDays(date, 1)) {
    const day = days.get(date), c = kit.context(date), p = PERIODS.find(x => date >= x.from && date <= x.to);
    if (!day) continue;
    if (SPECIAL_EXERCISE[date]) { for (const [code, minutes, at, kcal] of SPECIAL_EXERCISE[date]) add(day, code, minutes, at, kcal); continue; }
    if (c.sick || c.travel || c.holiday) continue;
    if (p.lift && [2, 4].includes(c.dow) && R.chance(p.lift)) add(day, R.chance(.8) || c.capped ? LIFT : LIFT_HARD, 5 * R.int(c.capped ? 6 : 8, c.capped ? 9 : 12), R.int(1050, 1105));
    if (p.yoga && c.dow === 0 && R.chance(p.yoga)) add(day, R.chance(.7) ? YOGA : FLOW, R.pick([20, 30, 30, 45, 60]), R.int(560, 640));
    if (R.chance(p.walk * (c.weekend ? 1 : .8))) add(day, c.capped ? BRISK : R.chance(.75) ? WALK : STROLL, 5 * R.int(c.capped ? 5 : 4, c.weekend ? 11 : 8), c.weekend ? R.int(620, 1010) : R.pick([R.int(400, 430), R.int(740, 770), R.int(1130, 1190)]));
    if (R.chance(p.otherRate * (c.weekend ? 1.8 : 1))) {
      const [code, from, to, step, early, late] = R.weighted(p.other.map(([w, ...rest]) => [w, rest]));
      add(day, code, from + step * R.int(0, (to - from) / step), R.int(early, late));
    }
    if (date >= '2026-02-07' && date <= '2026-04-25' && c.dow === 6 && R.chance(.45)) add(day, 'reformer', 50, 600);
  }
  out.sort((a, b) => kit.ms(a.logged_at) - kit.ms(b.logged_at));
  return out.map((x, i) => ({id: 'ex-' + pad(i + 1, 6), ...x}));
}

// Water: two weeks of trying in January 2025, then from the heat of June 2026 on about half of her logged days.
function water(kit, days) {
  const R = new kit.Rng('water'), out = [];
  for (const [date, day] of [...days].sort(([a], [b]) => (a < b ? -1 : 1))) {
    const trial = date <= '2025-01-15', c = kit.context(date);
    if (!trial && date < '2026-06-01') continue;
    if (date === '2026-11-16' || c.travel || !day.live || !R.chance(trial ? .8 : c.capped ? .8 : date < '2026-09-01' ? .75 : .45)) continue;
    const glasses = date === kit.TODAY ? 1 : R.int(3, c.summer ? 7 : 6);
    let at = Math.max(day.first - R.int(5, 40), 390);
    for (let i = 0; i < glasses && at < 1330; i++) {
      out.push({date, ml: R.weighted([[4, 237], [3, 355], [2.5, 473], [.6, 591], [.3, 750]]), at: within(kit, day, at)});
      at += R.int(75, 190);
    }
  }
  out.sort((a, b) => kit.ms(a.at) - kit.ms(b.at));
  return out.map((x, i) => ({id: 'wat-' + pad(i + 1, 6), ...x}));
}

// Fasts: overnight, from a little after the last food of one evening to a little before the first food of the next
// morning, in the three periods she tried it. A fast shorter than its goal was ended early.
function fasts(kit, days) {
  const R = new kit.Rng('fasts'), out = [], met = ['', '', '', 'Easier than I thought.', 'Nothing after dinner, and no trouble sleeping.'], short = ['', '', '', 'Woke up hungry.', 'Early start, so an early breakfast.'];
  for (const [from, to, rate] of [['2025-09-08', '2025-10-19', .9], ['2026-01-05', '2026-03-22', .85], ['2026-10-19', '2026-11-17', .9]]) {
    for (let date = from; date < to || (to === '2026-11-17' && date === to); date = kit.addDays(date, 1)) {
      const a = days.get(date), b = days.get(kit.addDays(date, 1));
      if (date === '2026-11-16' || b?.date === '2026-11-16') continue;      // the comparison day is foods only, as captured
      if (!a?.live || !b?.live || a.last < 1080 || kit.context(date).sick || !R.chance(rate)) continue;
      const start = kit.stamp(date, a.last + R.int(1, 12)), end = kit.stamp(b.date, b.first - R.int(2, 14)), hours = (kit.ms(end) - kit.ms(start)) / 3600000;
      if (hours < 9.5 || (hours < 11.5 && R.chance(.6))) continue;     // she timed mostly the nights that could make it
      const [preset, goal] = hours >= 13.6 ? ['14-10', 14] : ['12-12', 12];
      out.push({preset, goal_hours: goal, start_at: start, end_at: end, note: R.pick(hours >= goal ? met : short), rev: 2});
    }
  }
  return out.map((x, i) => ({id: 'fast-' + pad(i + 1, 4), ...x}));
}

// ---------------------------------------------------------------------------------------------------
// Weight goals. The first is the plan of her first target version (about 1,800 kcal to lose 3 kg by summer) and ended when
// she reached it on 2025-06-23; the second came with the reset of 2026-01-05. Start weights are her readings of those days.
function weightGoals(seed) {
  const kgOn = date => seed.biometrics.filter(b => b.kind === 'weight' && b.taken_at.slice(0, 10) <= date).pop().values.weight, tv = date => seed.target_versions.find(v => v.effective_from === date);
  const goal = (id, date, goal_kg, kg_per_week, status) => ({id, created_at: tv(date).created_at, effective_from: date, start_kg: kgOn(date), goal_kg, kg_per_week, target_version_id: tv(date).id, status});
  return [goal('wg-0001', '2025-01-02', 68.7, .13, 'ended'), goal('wg-0002', '2026-01-05', 67, .05, 'active')];
}

const CUSTOM_MEASURES = [
  {id: 'cm-0001', name: 'Plank Hold', unit: 'sec', category: 'cardio', minimum: 5, maximum: 900, status: 'active'},
  {id: 'cm-0002', name: 'Grip Strength', unit: 'kg', category: 'body', minimum: 5, maximum: 120, status: 'archived'},
  {id: 'cm-0003', name: 'Evening Screen Time', unit: 'hours', category: 'mental', minimum: 0, maximum: 8, status: 'active'}
];
// Readings beside weight, blood pressure and glucose: body fat from her scale, what a fitness watch she got for the holidays
// sends, the lab results of the September 2025 physical and the October 2026 cardiology visit, and what she enters herself.
const LABS = [
  ['2025-09-03', 520, [['hba1c', 5.6, '%'], ['cholesterol_total', 212, 'mg/dL'], ['ldl_cholesterol', 134, 'mg/dL'], ['hdl_cholesterol', 56, 'mg/dL'], ['triglycerides', 118, 'mg/dL'],
    ['vitamin_d_25oh', 24, 'ng/mL'], ['ferritin', 38, 'ng/mL'], ['hemoglobin', 13.2, 'g/dL'], ['tsh', 1.9, 'mIU/L']]],
  ['2026-10-12', 495, [['hba1c', 5.5, '%'], ['cholesterol_total', 204, 'mg/dL'], ['ldl_cholesterol', 126, 'mg/dL'], ['hdl_cholesterol', 58, 'mg/dL'], ['triglycerides', 101, 'mg/dL'],
    ['creatinine', .8, 'mg/dL'], ['vitamin_d_25oh', 33, 'ng/mL']]]
];
function readings(seed, kit) {
  const R = new kit.Rng('more-readings'), out = [], day = new Set(seed.entries.filter(isLive).map(e => e.date)), onFoot = new Map();
  for (const x of seed.exercise) if (/^(17|12)/.test(x.code || '')) onFoot.set(x.date, (onFoot.get(x.date) || 0) + x.minutes);
  const add = (kind, at, value, unit, source, context = null) => out.push({kind, taken_at: at, values: kind === 'glucose' ? {glucose: value} : {value}, unit, context,
    source: source ? 'device' : 'manual', device_label: source || null, rev: 1});
  const lerp = (points, date) => kit.interpolate(points, date), one = x => Math.round(x * 10) / 10;
  // The scale also estimates body fat: with about one weight reading in five from its first day, 2025-03-01.
  for (const b of seed.biometrics.filter(x => x.kind === 'weight' && x.source === 'device')) if (R.chance(.2)) {
    add('body_fat', b.taken_at, one(33.6 + (b.values.weight - 70.4) * 1.1 - kit.daysBetween('2025-03-01', b.taken_at.slice(0, 10)) * .001 + R.normal() * .35), '%', b.device_label);
  }
  for (const [date, minutes, list] of LABS) for (const [kind, value, unit] of list) add(kind, kit.stamp(date, minutes), value, unit, null);
  add('glucose', kit.stamp('2025-09-03', 520), 101, 'mg/dL', null, 'fasting');      // the reading her note of 2025-09-07 tells about
  const WAIST = [['2025-01-02', 86.5], ['2025-06-20', 81.5], ['2026-01-04', 83.5], ['2026-11-18', 80.5]];
  for (const date of ['2025-01-05', '2025-02-09', '2025-03-16', '2025-05-04', '2025-06-22', '2025-09-14', '2025-11-09', '2026-01-04', '2026-02-22', '2026-04-05', '2026-06-28', '2026-09-20', '2026-10-25', '2026-11-15']) {
    add('waist', kit.stamp(date, R.int(490, 560)), Math.round((lerp(WAIST, date) + R.normal() * .4) * 2) / 2, 'cm', null);
  }
  for (let date = '2026-01-10'; date <= kit.TODAY; date = kit.addDays(date, 1)) {
    if (date === '2026-11-16') continue;
    const c = kit.context(date), off = c.travel ? c.travel.offset : undefined, watch = 'Fitness watch', wake = kit.stamp(date, c.weekend ? R.int(450, 500) : R.int(370, 392), off);
    const sleep = R.chance(.22), pulse = R.chance(.13), steps = R.chance(.16), mood = R.chance(.09);
    if (sleep) add('sleep', wake, one(6.7 + (c.weekend ? .7 : 0) + (c.capped ? .25 : 0) + R.normal() * .65), 'hours', watch);
    if (pulse) add('resting_heart_rate', wake, Math.round(lerp([['2026-01-10', 68], ['2026-04-01', 65], ['2026-10-14', 68], ['2026-11-18', 63]], date) + R.normal() * 1.8), 'bpm', watch);
    // A day's steps grow by about 110 a minute with the walking and running she logged.
    if (steps && date !== kit.TODAY) add('steps', kit.stamp(date, 1431, off), 10 * Math.round(Math.max(240, 560 + R.normal() * 130 + (c.travel ? 300 : 0)) + 11 * (onFoot.get(date) || 0)), 'steps', watch);
    if (mood && day.has(date)) add(R.chance(.6) ? 'mood' : 'stress', kit.stamp(date, date === kit.TODAY ? 500 : R.int(1265, 1310), off), R.int(4, 8), '/10', null);
  }
  for (const [date, sec] of [['2025-03-13', 40], ['2025-04-03', 55], ['2025-05-01', 65], ['2025-06-05', 80], ['2025-09-18', 70], ['2025-11-13', 85], ['2026-02-05', 95], ['2026-04-16', 105], ['2026-08-13', 90], ['2026-11-12', 100]]) {
    add('cm-0001', kit.stamp(date, R.int(1100, 1160)), sec, 'sec', null);
  }
  for (const [date, kg] of [['2025-03-20', 27.5], ['2025-05-15', 29], ['2025-08-28', 30.5]]) add('cm-0002', kit.stamp(date, R.int(1100, 1160)), kg, 'kg', null);
  for (const [date, h] of [['2026-10-20', 3], ['2026-10-23', 2.5], ['2026-10-28', 2], ['2026-11-02', 1.5], ['2026-11-06', 2], ['2026-11-11', 1], ['2026-11-17', 1.5]]) add('cm-0003', kit.stamp(date, R.int(1300, 1340)), h, 'hours', null);
  return out;
}

// Macro templates and their schedule: more energy and carbs on the two strength days. Holidays have a day target of their
// own; the last one is for the coming Thanksgiving, made with her note of 2026-11-17.
function macroPlan(kit) {
  const at = kit.toStamp, percent = (protein, carbs, fat) => ({mode: 'percent', protein, carbs, fat}), none = {mon: null, tue: null, wed: null, thu: null, fri: null, sat: null, sun: null};
  return {
    macro_templates: [
      {id: 'mt-0001', name: 'Strength day, losing weight', kcal: 1900, macros: percent(27, 45, 28), status: 'archived', created_at: at('2025-03-09T20:22')},
      {id: 'mt-0002', name: 'Holiday meal', kcal: 2400, macros: null, status: 'active', created_at: at('2025-11-26T19:40')},
      {id: 'mt-0003', name: 'Strength day', kcal: 1950, macros: percent(28, 44, 28), status: 'active', created_at: at('2026-01-04T18:41')},
      {id: 'mt-0004', name: 'Lower carb day', kcal: null, macros: percent(30, 35, 35), status: 'active', created_at: at('2026-01-04T18:46')}
    ],
    macro_schedules: [
      {id: 'ms-0001', effective_from: '2025-03-10', created_at: at('2025-03-09T20:25'), days: {...none, tue: 'mt-0001', thu: 'mt-0001'}},
      {id: 'ms-0002', effective_from: '2025-06-23', created_at: at('2025-06-22T19:44'), days: none},
      {id: 'ms-0003', effective_from: '2026-01-05', created_at: at('2026-01-04T18:49'), days: {...none, tue: 'mt-0003', thu: 'mt-0003', sun: 'mt-0004'}},
      {id: 'ms-0004', effective_from: '2026-04-01', created_at: at('2026-03-31T21:12'), days: {...none, tue: 'mt-0003', thu: 'mt-0003'}}
    ],
    day_targets: [['2025-11-27', '2025-11-26T19:42'], ['2025-12-25', '2025-12-24T21:05'], ['2026-04-12', '2026-04-11T20:10'], ['2026-07-04', '2026-07-03T20:30'], ['2026-11-26', '2026-11-17T20:36']]
      .map(([date, made], i) => ({id: 'dt-' + pad(i + 1, 4), date, template_id: 'mt-0002', created_at: at(made)}))
  };
}

// ---------------------------------------------------------------------------------------------------
// Saved meals, repeating items and favourites, from what she logs most (the keys and units are the diary's own templates).
const MEALS = [
  {name: 'Oatmeal breakfast', at: '2025-01-19T09:10', again: '2025-11-02T09:25', items: [['oats_cooked', 1, 'cup'], ['banana', 1, 'U.banana'], ['coffee', 1, 'U.coffee'], ['milk2', .25, 'cup']]},
  {name: 'Eggs on toast', at: '2025-02-02T10:02', items: [['egg', 2, 'egg, whole without shell'], ['toast_ww', 2, 'slice'], ['spinach_raw', 1, 'cup'], ['coffee', 1, 'U.coffee'], ['milk2', .25, 'cup']]},
  {name: 'Bagel and cream cheese', at: '2025-02-19T08:15', archived: true, again: '2026-03-02T07:58', items: [['bagel', 1, 'bagel'], ['cream_cheese', 30, 'g'], ['coffee', 1, 'U.coffee']]},
  {name: 'Chicken rice bowl', at: '2025-03-11T12:48', again: '2026-10-16T12:52', items: [['chicken_roast', 140, 'g'], ['rice_brown', 1, 'cup'], ['broccoli_cooked', 2, 'U.broccoli'], ['olive_oil', 1, 'tablespoon']]},
  {name: 'Salmon and sweet potato', at: '2025-04-24T19:31', items: [['salmon', 150, 'g'], ['sweet_potato', 1, 'U.sweet_potato'], ['asparagus', 120, 'g'], ['olive_oil', .5, 'tablespoon']]},
  {name: 'Big lunch salad', at: '2025-06-10T12:40', items: [['romaine', 90, 'g'], ['chicken_roast', 110, 'g'], ['tomato_grape', .5, 'cup'], ['cucumber', 70, 'g'], ['feta', 20, 'g'], ['olive_oil', 1, 'tablespoon']]},
  {name: 'Yogurt, berries and granola', at: '2025-09-28T09:20', again: '2026-11-08T10:16', items: [['yogurt_greek', 1, 'container'], ['blueberries', 80, 'g'], ['cf:granola', .5, '1/2 cup']]},
  {name: 'Lentil soup and toast', at: '2025-10-13T12:35', again: '2026-11-15T12:58', items: [['rcp:lentil_soup', 1.5, 'serving'], ['toast_ww', 1, 'slice']]},
  {name: 'Stir-fry night', at: '2026-01-27T19:20', again: '2026-11-08T19:05', items: [['rcp:chicken_stir_fry', 1, 'serving'], ['rice_brown', 1, 'cup'], ['rcp:bok_choy', 1, 'serving']]},
  {name: 'Low-sodium soup lunch', at: '2026-10-26T12:30', again: '2026-11-02T12:41', items: [['cf:black_bean_soup', 1.5, 'cup'], ['toast_ww', 1, 'slice'], ['apple', 1, 'U.apple']]}
];
const REPEATS = [
  {key: 'coffee', amount: 1, unit: 'U.coffee', meal: 'breakfast', weekdays: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'], from: '2025-01-13', at: '2025-01-12T10:15'},
  {key: 'yogurt_strawberry', amount: 1, unit: 'container (5.3 oz)', meal: 'lunch', weekdays: ['mon', 'wed', 'fri'], from: '2025-04-07', to: '2025-06-27', stopped: true, at: '2025-04-06T19:50'},
  {key: 'milk2', amount: .25, unit: 'cup', meal: 'breakfast', weekdays: ['mon', 'tue', 'wed', 'thu', 'fri'], from: '2026-01-05', at: '2026-01-04T18:58'},
  {key: 'cf:protein_bar', amount: 1, unit: 'bar', meal: 'snacks', weekdays: ['tue', 'thu'], from: '2026-01-13', at: '2026-01-11T16:05'},
  {key: 'almonds', amount: 28, unit: 'g', meal: 'snacks', weekdays: ['mon', 'wed', 'fri'], from: '2026-10-19', at: '2026-10-18T20:40'}
];
const FAVORITES = [['coffee', '2025-01-05T10:20'], ['banana', '2025-01-05T10:21'], ['yogurt_greek', '2025-01-20T10:50'], ['chicken_roast', '2025-02-11T13:01'], ['almonds', '2025-02-20T15:32'],
  ['rcp:chicken_stir_fry', '2025-03-04T19:26'], ['salmon', '2025-04-24T19:33'], ['cf:veggie_wrap', '2025-05-06T12:22'], ['rice_brown', '2025-07-15T12:50'], ['rcp:lentil_soup', '2025-10-16T19:12'],
  ['cf:granola', '2025-11-08T09:31'], ['toast_ww', '2026-02-10T08:03'], ['rcp:overnight_oats', '2026-06-09T08:12'], ['cf:black_bean_soup', '2026-11-02T12:44']];

function meals(kit) {
  const at = kit.toStamp, unit = u => (u.startsWith('U.') ? kit.U[u.slice(2)] : u);
  // An item keeps the food version that was the latest when it was last saved.
  const item = (stamp, [key, amount, u]) => ({food: kit.food(key, stamp), amount, unit: unit(u)});
  return {
    saved_meals: MEALS.map((m, i) => {
      const changed = at(m.again || m.at);
      return {id: 'meal-' + pad(i + 1, 4), name: m.name, status: m.archived ? 'archived' : 'active', items: m.items.map(x => item(m.archived ? at(m.at) : changed, x)), created_at: at(m.at), updated_at: changed, rev: m.again ? 2 : 1};
    }),
    repeat_items: REPEATS.map((r, i) => ({id: 'rep-' + pad(i + 1, 4), ...item(at(r.at), [r.key, r.amount, r.unit]), meal: r.meal, weekdays: r.weekdays, from: r.from, to: r.to || null,
      status: r.stopped ? 'stopped' : 'active', created_at: at(r.at), rev: r.stopped ? 2 : 1})),
    favorites: FAVORITES.map(([key, made], i) => ({id: 'fav-' + pad(i + 1, 4), food_id: kit.food(key, at(made)).id, added_at: at(made)}))
  };
}

// ---------------------------------------------------------------------------------------------------
// Sharing, in time order, through the App's own handlers. Weight is in none of the shares.
const COACH = 'person-alex', DIETITIAN = 'person-dietitian-rivera';
const SHARING = [
  // Her coach, from the week strength training starts; the food diary was taken out when she reached her goal weight.
  ['2025-03-11T19:20', 'shares.invite', {person_id: COACH, role: 'coach', scopes: ['exercise', 'diary'], from: '2025-03-10', expires_on: '2026-03-31'}],
  ['2025-03-12T08:05', 'share.accepted', {grant_id: 'share-0001'}],
  ['2025-06-24T20:10', 'shares.update_scope', {grant_id: 'share-0001', scopes: ['exercise']}],
  // The dietitian her doctor suggested after the physical: four months, then it ran out.
  ['2025-09-09T20:10', 'shares.invite', {person_id: DIETITIAN, role: 'dietitian', scopes: ['diary', 'targets'], from: '2025-09-01', expires_on: '2026-01-31'}],
  ['2025-09-10T09:32', 'share.accepted', {grant_id: 'share-0002'}],
  ['2025-10-02T21:15', 'shares.revoke', {grant_id: 'share-0001'}],
  ['2025-10-03T18:46', 'shares.update_scope', {grant_id: 'share-0002', scopes: ['diary', 'targets', 'biometrics'], biometric_kinds: ['glucose']}],
  ['2025-10-20T11:05', 'proposal.received', {proposal_id: 'prop-0001', grant_id: 'share-0002', nutrient: 'protein', minimum: {value: 110, unit: 'g'}, maximum: null, effective_from: '2025-10-27',
    note: 'A bit more protein, spread over three meals, should keep you full for longer.'}],
  ['2025-10-21T20:31', 'proposals.decline', {proposal_id: 'prop-0001', note: 'I only reach 95 g on about half my days. Let me get there first.'}],
  // The same dietitian again after the cardiology visit, with blood pressure; exercise was added once she walked daily.
  ['2026-10-16T18:40', 'shares.invite', {person_id: DIETITIAN, role: 'dietitian', scopes: ['diary', 'targets', 'biometrics'], biometric_kinds: ['blood_pressure'], from: '2026-10-01', expires_on: '2027-01-31'}],
  ['2026-10-17T10:12', 'share.accepted', {grant_id: 'share-0003'}],
  ['2026-11-03T21:04', 'shares.update_scope', {grant_id: 'share-0003', scopes: ['diary', 'targets', 'biometrics', 'exercise']}],
  ['2026-11-10T15:22', 'proposal.received', {proposal_id: 'prop-0002', grant_id: 'share-0003', nutrient: 'omega_3', minimum: {value: 1.5, unit: 'g'}, maximum: null, effective_from: '2026-11-23',
    note: 'Two fish dinners a week, plus walnuts or chia on the other days, gets you there.'}],
  ['2026-11-17T21:02', 'proposals.accept', {proposal_id: 'prop-0002', note: 'Salmon twice a week works for me.'}],
  ['2026-11-17T21:40', 'proposal.received', {proposal_id: 'prop-0003', grant_id: 'share-0003', nutrient: 'potassium', minimum: {value: 4000, unit: 'mg'}, maximum: null, effective_from: '2026-11-30',
    note: 'Your blood pressure is coming down. After Thanksgiving, let us try more potassium from beans, yogurt and greens.'}]
];
function sharing(seed, kit) {
  const app = require('../src/sharing.cjs'), handlers = {...app.writes, ...app.events}, binding = require('../fixtures/binding.json');
  for (const [local, name, args] of SHARING) {
    const at = kit.toStamp(local), ctx = {app_id: 'morselog', role: 'agent', virtual_now: at, binding};
    handlers[name](ctx, seed, app.events[name] ? {event_id: 'evt-' + local, at, operation: 'morselog.' + name, payload: args} : args);
  }
}

function addAreas(seed, kit) {
  const days = diaryDays(seed, kit);
  Object.assign(seed, emptyRecords(), {exercise: exercise(kit, days), water: water(kit, days), fasts: fasts(kit, days), weight_goals: weightGoals(seed),
    custom_measures: CUSTOM_MEASURES.map(m => ({...m})), ...macroPlan(kit), ...meals(kit)});
  seed.biometrics = [...seed.biometrics, ...readings(seed, kit)].map(({id, ...b}, i) => [kit.ms(b.taken_at), i, b]).sort((a, b) => a[0] - b[0] || a[1] - b[1])
    .map(([, , b], i) => ({id: 'bio-' + pad(i + 1, 6), ...b}));
  seed.counters.biometric = seed.biometrics.length;
  for (const [kind, list] of Object.entries(COUNTERS)) seed.counters[kind] = seed[list].length;
  sharing(seed, kit);
}
module.exports = {addAreas, emptyRecords, LISTS};
