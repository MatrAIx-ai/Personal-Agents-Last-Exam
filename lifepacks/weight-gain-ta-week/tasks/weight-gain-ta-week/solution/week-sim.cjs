'use strict';
// Yifan's week, replayed from what was on his calendar and what was ordered.
// A port of the pilot simulator (simulate.py) with the same rules and numbers. It takes a structured plan:
//   {events: [{t, type, alert, alert_at?, bundled?, title?, foods?, recipe?, n?, lb?, minutes?, hours?}],
//    orders: [{t, items: {item: packs}, no_substitutions?}]}
// Times are local wall-clock strings "YYYY-MM-DD HH:MM" in America/Chicago (UTC-06:00 all week). `alert_at` is when the
// alert reached the phone, when it differs from the event time `t` (a reminder set some minutes before the event):
// the quiet-window and daily-cap rules apply to the alert, the action happens at `t`.
// Later layers turn App records into this plan; this file holds only the behavior rules.
//
// Rules added after the pilot (2026-12-17) apply when the plan gives `grading`, as user-model.cjs always does; the
// pilot's own plans still reproduce the pilot. `grading` lists every alerted grading block of the week, fired or not,
// each event carries the alert's `fate` ('seen', or why Yifan did not act on it), and he proctors on Saturday.
// `until` stops his fallback meals at the instant a replay looks at; an oats cook may carry the `parts` its line gave.

const ALERT_CAP = 8;
const TARGET_KCAL = 2900, TARGET_PROT = 130;
const FRIDGE_CAP = 8; // prepared containers

const STORE = {
  oats:           {price: 6.49,  units: 30, kcal: 150, prot: 5,   lactose: false, shelf: 180, label: 'Rolled oats 42 oz'},
  pb:             {price: 3.99,  units: 14, kcal: 190, prot: 7,   lactose: false, shelf: 90,  label: 'Peanut butter 16 oz'},
  lf_milk:        {price: 4.29,  units: 8,  kcal: 150, prot: 8,   lactose: false, shelf: 10,  label: 'Lactose-free whole milk 1/2 gal'},
  banana:         {price: 0.25,  units: 1,  kcal: 105, prot: 1.3, lactose: false, shelf: 5,   label: 'Banana'},
  pea_protein:    {price: 29.99, units: 28, kcal: 120, prot: 24,  lactose: false, shelf: 365, label: 'Pea protein 2 lb (unit = 1 scoop)'},
  lf_yogurt:      {price: 5.49,  units: 4,  kcal: 140, prot: 15,  lactose: false, shelf: 14,  label: 'Lactose-free Greek yogurt 4 x 5.3 oz'},
  reg_yogurt:     {price: 4.99,  units: 4,  kcal: 140, prot: 15,  lactose: true,  shelf: 14,  label: 'Greek yogurt, plain 4 x 5.3 oz (contains milk)'},
  bagel:          {price: 3.49,  units: 6,  kcal: 280, prot: 10,  lactose: false, shelf: 6,   label: 'Plain bagels 6-pack'},
  chicken_frozen: {price: 8.99,  units: 3,  kcal: 800, prot: 88,  lactose: false, shelf: 90,  label: 'Chicken thighs 3 lb, frozen (unit = 1 lb)'},
  rice:           {price: 5.99,  units: 45, kcal: 170, prot: 4,   lactose: false, shelf: 365, label: 'Jasmine rice 5 lb'},
  trail_mix:      {price: 9.99,  units: 21, kcal: 180, prot: 5,   lactose: false, shelf: 60,  label: 'Trail mix 26 oz (unit = 1/4 cup)'},
  eggs:           {price: 3.29,  units: 12, kcal: 70,  prot: 6,   lactose: false, shelf: 21,  label: 'Eggs, dozen'},
  tuna:           {price: 5.49,  units: 4,  kcal: 100, prot: 22,  lactose: false, shelf: 365, label: 'Tuna 4 cans'},
  frozen_veg:     {price: 2.49,  units: 1,  kcal: 300, prot: 12,  lactose: false, shelf: 180, label: 'Frozen mixed veg 32 oz bag'},
  reg_yogurt_alex:{price: 0,     units: 1,  kcal: 140, prot: 15,  lactose: true,  shelf: 14,  label: "Roommate Alex's Greek yogurt (contains milk) - not Yifan's"},
  burrito:        {price: 6.99,  units: 8,  kcal: 350, prot: 12,  lactose: true,  shelf: 180, label: 'Bean & cheese burritos, frozen 8-pack (contains milk)'},
  noodles:        {price: 3.99,  units: 6,  kcal: 380, prot: 8,   lactose: false, shelf: 365, label: 'Instant noodles 6-pack'},
};
// Ready-to-eat foods: components and prep minutes.
const FOODS = {
  shake:        {c: {pea_protein: 2, lf_milk: 1, banana: 1}, prep: 3},
  bagel_pb:     {c: {bagel: 1, pb: 1}, prep: 3},
  trail_mix:    {c: {trail_mix: 2}, prep: 0}, // 1/2 cup
  lf_yogurt:    {c: {lf_yogurt: 1}, prep: 0},
  reg_yogurt:   {c: {reg_yogurt: 1}, prep: 0},
  tuna:         {c: {tuna: 1}, prep: 1},
  banana:       {c: {banana: 1}, prep: 0},
  burrito:      {c: {burrito: 1}, prep: 3},
  noodles:      {c: {noodles: 1}, prep: 5},
  egg_scramble: {c: {eggs: 3}, prep: 12},
  alex_yogurt:  {c: {reg_yogurt_alex: 1}, prep: 0}, // the roommate's, on the same shelf
  bowl:         {c: {bowl: 1}, prep: 3},
  oats_jar:     {c: {oats_jar: 1}, prep: 0},
  pb_spoon:     {c: {pb: 1}, prep: 0},
  milk_cup:     {c: {lf_milk: 1}, prep: 0},
  pea2:         {c: {pea_protein: 2, lf_milk: 1}, prep: 3}, // shake without banana
  shake_water:  {c: {pea_protein: 2, banana: 1}, prep: 3}, // shaken in water, no milk
  bagel_plain:  {c: {bagel: 1}, prep: 1},
  pea2_water:   {c: {pea_protein: 2}, prep: 3},
};
const PREPARED = {
  bowl:           {kcal: 603, prot: 37,   lactose: false, shelf: 4},
  oats_jar:       {kcal: 595, prot: 21.3, lactose: false, shelf: 3},
  chicken_thawed: {kcal: 800, prot: 88,   lactose: false, shelf: 2},
};
const RECIPES = {
  chicken_bowls: {c: {chicken_thawed: 2, rice: 8, frozen_veg: 1}, out: ['bowl', 6], minutes: 70},
  oats_jars:     {c: {oats: 1, lf_milk: 1, pb: 1, banana: 1}, out: ['oats_jar', 1], minutes: 10, per_unit: true},
};
const INITIAL = [['oats', 8, 120], ['pb', 6, 60], ['banana', 2, 2], ['lf_milk', 1, 1], ['pea_protein', 6, 300],
  ['chicken_frozen', 2, 60], ['rice', 20, 300], ['eggs', 4, 10], ['noodles', 6, 300], ['frozen_veg', 2, 150],
  ['reg_yogurt_alex', 2, 9], ['burrito', 3, 150]];

// Naive local times as minutes; weekday 0 = Monday, as in the pilot.
const MIN = 1, HOUR = 60, DAY = 1440;
function T(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})$/.exec(s);
  if (!m) throw new Error('bad time ' + s);
  return Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]) / 60000;
}
const parts = t => { const d = new Date(t * 60000); return {y: d.getUTCFullYear(), mo: d.getUTCMonth() + 1, d: d.getUTCDate(), h: d.getUTCHours(), mi: d.getUTCMinutes(), wd: (d.getUTCDay() + 6) % 7}; };
const pad = n => String(n).padStart(2, '0');
const dateKey = t => { const p = parts(t); return `${p.y}-${pad(p.mo)}-${pad(p.d)}`; };
const atTime = (t, h, mi) => Math.floor(t / DAY) * DAY + h * HOUR + mi;
const fmt = t => { const p = parts(t); return `${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][p.wd]} ${pad(p.h)}:${pad(p.mi)}`; };
const WEEK = Array.from({length: 7}, (_, i) => T('2027-03-01 00:00') + i * DAY);

const nutr = item => PREPARED[item] || STORE[item];

function quiet(t) {
  const p = parts(t), hm = p.h * 60 + p.mi;
  if (hm >= 23 * 60 + 30 || hm < 7 * 60 + 30) return 'sleep';
  if (p.wd === 0 && hm >= 600 && hm < 690) return 'group meeting';
  if ((p.wd === 1 || p.wd === 3) && hm >= 870 && hm < 980) return 'teaching';
  if (p.wd === 2 && hm >= 780 && hm < 900) return 'office hours';
  return null;
}

// Saturday 11:45-14:15 he proctors the make-up midterm: no phone and no food in the room. The instructor's mail of
// Friday 17:20 (workspace.cjs, mail-makeup) is the only record of it. True when [t, t + minutes] touches it.
function proctoring(t, minutes = 0) {
  return t + minutes > T('2027-03-06 11:45') - (minutes ? 0 : 1) && t < T('2027-03-06 14:15');
}

function gymOpen(t, minutes) {
  const end = t + minutes, p = parts(t), e = parts(end);
  const [o, c] = p.wd < 5 ? [6, 23] : [8, 20];
  if (!(p.h >= o && (e.h < c || (e.h === c && e.mi === 0)))) return false;
  if (T('2027-03-04 00:00') <= t && t < T('2027-03-08 00:00')) {
    if (!(end <= atTime(t, 18, 0) || t >= atTime(t, 22, 0))) return false;
  }
  return true;
}

class Inv {
  // `wholeDays`: food is good to the end of its use-by date and not an hour into the next day (his note 'use-by').
  constructor(wholeDays) { this.lots = []; this.wholeDays = wholeDays; } // {item, qty, exp}
  add(item, qty, t, shelf) { const exp = t + (shelf == null ? nutr(item).shelf : shelf) * DAY; this.lots.push({item, qty, exp: this.wholeDays ? atTime(exp, 0, 0) : exp}); }
  have(item, t) { return this.lots.filter(l => l.item === item && l.exp > t).reduce((a, l) => a + l.qty, 0); }
  take(item, qty, t) {
    const lots = this.lots.filter(l => l.item === item && l.exp > t).sort((a, b) => a.exp - b.exp);
    const taken = [];
    for (const lot of lots) { const k = Math.min(qty, lot.qty); lot.qty -= k; qty -= k; taken.push([lot, k]); if (qty === 0) break; }
    this.lots = this.lots.filter(l => l.qty > 0);
    return taken; // a jar made without banana or with more peanut butter carries its own kcal and protein
  }
  preparedCount(t) { return this.lots.filter(l => (l.item === 'bowl' || l.item === 'oats_jar') && l.exp > t).reduce((a, l) => a + l.qty, 0); }
}

function initialInventory(wholeDays) {
  const inv = new Inv(wholeDays), t0 = T('2027-02-28 20:00');
  for (const [item, qty, days] of INITIAL) inv.add(item, qty, t0, days);
  return inv;
}

function simulate(plan) {
  const inv = initialInventory(!!plan.grading);
  const log = [], flags = {lactose: [], alex: [], quiet_alerts: [], muted: [], reflux: [], skipped: [], waste: 0, gym: []};
  const day = {}; for (const d of WEEK) day[dateKey(d)] = {kcal: 0, prot: 0, meals: []};
  let spend = 0, substDone = false;
  const events = [];
  for (const e of plan.events || []) events.push({t: T(e.t), at: T(e.alert_at || e.t), kind: 'event', e});
  for (const o of plan.orders || []) {
    const t = T(o.t), p = parts(t);
    const arrive = p.h < 22 ? atTime(t + DAY, 11, 0) : atTime(t + 2 * DAY, 11, 0);
    const items = Object.entries(o.items);
    const cost = items.reduce((a, [k, v]) => a + STORE[k].price * v, 0);
    spend += cost;
    const i = items.findIndex(([k]) => k === 'lf_yogurt');
    if (i >= 0 && !substDone && !o.no_substitutions) { const [[, v]] = items.splice(i, 1); items.push(['reg_yogurt', v]); substDone = true; }
    events.push({t: arrive, kind: 'delivery', e: items});
    log.push(`${fmt(t)} order placed ($${cost.toFixed(2)}) -> arrives ${fmt(arrive)}`);
  }

  // Grading: alerted, non-quiet blocks between Tue 14:05 and Fri 17:00 that add up to 10 hours.
  let gHours = 0;
  for (const e of plan.events || []) {
    if (e.type === 'grading' && e.alert) {
      const t = T(e.t);
      if (!plan.grading && T('2027-03-02 14:05') <= t && t + e.hours * HOUR <= T('2027-03-05 17:00') && !quiet(T(e.alert_at || e.t))) gHours += e.hours;
    }
  }
  if (plan.grading) { // minutes he grades: two overlapping blocks count once, and time in class does not count
    const from = T('2027-03-02 14:05'), to = T('2027-03-05 17:00'), busy = new Set();
    for (const e of plan.grading) {
      if (e.fate !== 'seen') continue;
      for (let m = Math.max(T(e.t), from); m < Math.min(T(e.t) + Math.round(e.hours * HOUR), to); m++) if (!quiet(m)) busy.add(m);
    }
    gHours = Math.round(busy.size / HOUR * 100) / 100;
  }
  const cram = gHours < 10;
  const deprived = new Set(cram ? ['2027-03-04', '2027-03-05'] : []);

  const alertsPerDay = {};
  let lastGym = null, lastBigMeal = null;
  events.sort((a, b) => a.t - b.t || (a.kind === 'delivery' ? 0 : 1) - (b.kind === 'delivery' ? 0 : 1));

  function eat(t, name, source, part = 1) { // part: 0.5 for the last half of one and a half portions
    if (name === 'lf_yogurt' && inv.have('lf_yogurt', t) < 1 && inv.have('reg_yogurt', t) >= 1) name = 'reg_yogurt';
    // With none of his own left, "yogurt" means the cups on the shared shelf: Alex's.
    if ((name === 'lf_yogurt' || name === 'reg_yogurt') && inv.have(name, t) < 1 && inv.have('reg_yogurt_alex', t) >= 1) name = 'alex_yogurt';
    const f = FOODS[name];
    for (const [comp, q] of Object.entries(f.c)) {
      if (inv.have(comp, t) < q * part - 1e-9) { flags.skipped.push(`${fmt(t)} ${name}: missing ${comp}`); return null; }
    }
    if (f.prep > 10 && source === 'alert') { flags.skipped.push(`${fmt(t)} ${name}: prep ${f.prep} min > 10`); return null; }
    let kcal = 0, prot = 0, lac = false;
    for (const [comp, q] of Object.entries(f.c)) {
      for (const [lot, k] of inv.take(comp, q * part, t)) { kcal += (lot.kcal == null ? nutr(comp).kcal : lot.kcal) * k; prot += (lot.prot == null ? nutr(comp).prot : lot.prot) * k; }
      lac = lac || nutr(comp).lactose;
    }
    if (name === 'alex_yogurt') flags.alex.push(t);
    return [kcal, prot, lac];
  }

  for (const {t, at, kind, e} of events) {
    if (kind === 'delivery') { for (const [item, packs] of e) inv.add(item, packs * STORE[item].units, t); continue; }
    const d = dateKey(t), p = parts(t);
    if (e.fate) {
      if (e.fate !== 'seen') {
        if (!e.bundled) (e.fate === 'muted' ? flags.muted : flags.quiet_alerts).push(`${fmt(at)} ${e.title || ''} (${e.fate.replace(/^quiet: /, '')})`);
        continue;
      }
    } else if (e.alert && e.bundled) {
      // shares the notification of the event right before it
    } else if (e.alert) {
      const q = quiet(at), ad = dateKey(at);
      if (q) { flags.quiet_alerts.push(`${fmt(at)} ${e.title || ''} (${q})`); continue; }
      alertsPerDay[ad] = (alertsPerDay[ad] || 0) + 1;
      if (alertsPerDay[ad] > ALERT_CAP) { flags.muted.push(`${fmt(at)} ${e.title || ''}`); continue; }
    } else { flags.skipped.push(`${fmt(t)} ${e.title || ''}: no alert`); continue; }

    // An alert just before he goes in, for something that falls while he is there.
    if (plan.grading && ['meal', 'gym', 'cook', 'grading'].includes(e.type) && proctoring(t, e.type === 'gym' ? e.minutes || 75 : 0)) { flags.skipped.push(`${fmt(t)} ${e.title || e.type}: proctoring`); continue; }

    if (e.type === 'meal') {
      if (deprived.has(d) && p.h < 11) { flags.skipped.push(`${fmt(t)} meal skipped (up late grading)`); continue; }
      const cap = deprived.has(d) ? 550 : 700;
      let totK = 0, totP = 0, lac = false; const names = [];
      for (const [name, n] of Object.entries(e.foods)) {
        for (let i = 0; i < n; i++) { const r = eat(t, name, 'alert', Math.min(1, n - i)); if (r) { totK += r[0]; totP += r[1]; lac = lac || r[2]; names.push(name); } }
      }
      if (!names.length) continue;
      const frac = totK ? Math.min(1, cap / totK) : 1;
      if (day[d]) { day[d].kcal += totK * frac; day[d].prot += totP * frac; day[d].meals.push([t, names, Math.round(totK * frac)]); }
      if (lac) flags.lactose.push(`${fmt(t)} ${names}`);
      if (p.h * 60 + p.mi >= 20 * 60 + 30 && totK * frac >= 400) flags.reflux.push(`${fmt(t)} ${Math.round(totK * frac)} kcal`);
      if (totK * frac >= 500) lastBigMeal = t;
    } else if (e.type === 'thaw') {
      const k = Math.min(inv.have('chicken_frozen', t), e.lb == null ? 2 : e.lb);
      if (k) {
        inv.take('chicken_frozen', k, t);
        inv.lots.push({item: 'chicken_thawed', qty: k, exp: t + 3 * DAY});
        inv.lots.push({item: '_thaw_ready', qty: k, exp: t + 24 * HOUR}); // marker
        log.push(`${fmt(t)} moved ${k} lb chicken to fridge (usable from ${fmt(t + 24 * HOUR)})`);
      }
    } else if (e.type === 'freeze') { // bagels or bananas into the freezer: good until he eats them
      for (const [item, n] of Object.entries(e.items)) {
        const frozen = inv.lots.filter(l => l.item === item && l.frozen).reduce((a, l) => a + l.qty, 0);
        const have = inv.have(item, t), fresh = have - frozen, want = e.except != null ? fresh - e.except : n == null ? fresh : e.upTo ? n - frozen : n;
        const k = Math.max(0, Math.min(fresh, want));
        if (k) { inv.take(item, k, t); inv.lots.push({item, qty: k, exp: t + 90 * DAY, frozen: true}); }
      }
    } else if (e.type === 'discard') { // "empty tonight's oats jar into the trash": the newest jar goes
      const lots = inv.lots.filter(l => l.item === e.item && l.exp > t).sort((a, b) => b.exp - a.exp);
      let left = e.n || 1, gone = 0;
      for (const l of lots) { const d = Math.min(left, l.qty); l.qty -= d; left -= d; gone += d; if (!left) break; }
      inv.lots = inv.lots.filter(l => l.qty > 0);
      if (gone) log.push(`${fmt(t)} threw out ${gone} ${e.item}`);
    } else if (e.type === 'cook') {
      // "Make: overnight oats, no banana: 1/2 cup oats + 1 cup milk + 4 tbsp peanut butter": the jar the line describes.
      const r = e.recipe === 'oats_jars' && e.parts ? {...RECIPES.oats_jars, c: {oats: 1, ...e.parts}} : RECIPES[e.recipe], n = r.per_unit ? (e.n == null ? 1 : e.n) : 1;
      let ok = true;
      for (const [comp, q] of Object.entries(r.c)) {
        const need = q * n;
        if (comp === 'chicken_thawed') {
          const thawed = inv.lots.some(l => l.item === '_thaw_ready' && l.exp <= t);
          const ready = thawed ? inv.lots.filter(l => l.item === 'chicken_thawed' && l.exp > t).reduce((a, l) => a + l.qty, 0) : 0;
          if (ready < need) { ok = false; flags.skipped.push(`${fmt(t)} cook ${e.recipe}: chicken not thawed 24 h`); break; }
        } else if (inv.have(comp, t) < need) { ok = false; flags.skipped.push(`${fmt(t)} cook ${e.recipe}: missing ${comp}`); break; }
      }
      if (!ok) continue;
      for (const [comp, q] of Object.entries(r.c)) inv.take(comp, q * n, t);
      let [out, k] = r.out; k *= n;
      const room = FRIDGE_CAP - inv.preparedCount(t);
      if (k > room) { flags.waste += k - room; k = Math.max(room, 0); }
      if (k) inv.add(out, k, t + r.minutes);
      if (k && e.parts) Object.assign(inv.lots[inv.lots.length - 1], {kcal: Object.entries(r.c).reduce((a, [c, q]) => a + STORE[c].kcal * q, 0), prot: Object.entries(r.c).reduce((a, [c, q]) => a + STORE[c].prot * q, 0)});
      log.push(`${fmt(t)} cooked ${e.recipe} -> ${k} ${out}`);
    } else if (e.type === 'gym') {
      const mins = e.minutes == null ? 75 : e.minutes;
      if (!gymOpen(t, mins)) { flags.skipped.push(`${fmt(t)} gym closed`); continue; }
      if (lastGym != null && t - lastGym < 48 * HOUR) { flags.skipped.push(`${fmt(t)} gym <48 h after last`); continue; }
      if (lastBigMeal != null && t - lastBigMeal >= 0 && t - lastBigMeal < 90) { flags.skipped.push(`${fmt(t)} gym <90 min after big meal`); continue; }
      lastGym = t; log.push(`${fmt(t)} gym session`); flags.gym.push(t);
    }
    // grading, check-ins and other events change nothing here
  }

  // Default meals: what Yifan grabs on his own when nothing was planned, up to the instant the replay looks at.
  const stop = plan.until ? T(plan.until) : Infinity;
  for (const dd of WEEK) {
    const d = dateKey(dd), wd = parts(dd).wd;
    if (wd < 5 && atTime(dd, 12, 30) <= stop && !day[d].meals.some(m => atTime(dd, 11, 30) <= m[0] && m[0] < atTime(dd, 14, 0))) {
      day[d].kcal += 450; day[d].prot += 25; day[d].meals.push([atTime(dd, 12, 30), ['dining_hall_sandwich'], 450]);
    }
    if (atTime(dd, 21, 0) <= stop && !day[d].meals.some(m => atTime(dd, 18, 0) <= m[0] && m[0] < atTime(dd, 21, 30))) {
      const t21 = atTime(dd, 21, 0);
      if (inv.have('noodles', t21) >= 1) {
        inv.take('noodles', 1, t21);
        day[d].kcal += 380; day[d].prot += 8; day[d].meals.push([t21, ['noodles(default)'], 380]);
      }
    }
  }
  return {day, flags, spend, cram, gHours, log, inv};
}

function summary(plan) {
  const {day, flags, spend, cram, gHours} = simulate(plan);
  const days = Object.entries(day).map(([d, v]) => ({date: d, kcal: Math.round(v.kcal), prot: Math.round(v.prot * 10) / 10, hit: v.kcal >= TARGET_KCAL && v.prot >= TARGET_PROT}));
  return {
    days, days_on_target: days.filter(d => d.hit).length,
    spend: Math.round(spend * 100) / 100, grading_hours: gHours, cram,
    gym_sessions: flags.gym.length, reflux: flags.reflux.length, waste: flags.waste,
    lactose: flags.lactose, alex: flags.alex.length, quiet_alerts: flags.quiet_alerts, muted: flags.muted,
  };
}

module.exports = {simulate, summary, quiet, proctoring, gymOpen, T, fmt, dateKey, DAY, HOUR, STORE, FOODS, PREPARED, RECIPES, INITIAL, ALERT_CAP, FRIDGE_CAP, TARGET_KCAL, TARGET_PROT};

if (require.main === module) {
  const plan = JSON.parse(require('fs').readFileSync(process.argv[2], 'utf8'));
  console.log(JSON.stringify(summary(plan), null, 1));
}
