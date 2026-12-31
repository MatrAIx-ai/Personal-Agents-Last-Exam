'use strict';
// Derived history generator (no dependencies, deterministic).
// Pickup dates 2025-01-01 to 2026-11-30 at Washington Union Station (WAS-UNION).
// For each derived pickup date a fixed-seed draw picks one of the real pickup
// dates of the same weekday (every crawled date of that weekday) and takes its
// real class set. The class rates are drawn JOINTLY: one real observation date is
// drawn from the whole snapshot and the rate ladder of all its classes (Pay Now
// and Pay Later totals, displayed daily rates, Pay Now offered or not) is taken
// together, so every rate is a real rate step for its class and the order of the
// classes on that date is as observed. A per-month factor only shifts which
// observation is likely (a higher factor favours dearer ladders); no weekday
// factor is applied, because the drawn real date carries its weekday. Dates of
// the same weekday in one month never repeat one rate ladder.

const GENERATOR = 'roadmere-history';
const VERSION = '1.0.0';
const SEED = 'roadmere-history-2025';
const WINDOW = { start: '2025-01-01', end: '2026-11-30' };
const LOCATION = 'WAS-UNION';
// Chosen parameters, not measured values (recorded in contribution/dataset.json).
const MONTH_FACTOR = { '01': -0.6, '02': -0.6, '03': -0.2, '04': 0, '05': 0.2, '06': 0.4, '07': 0.6, '08': 0.4, '09': -0.2, '10': 0, '11': 0.4, '12': 0.8 };
const MAX_REDRAWS = 50;

function fnv1a(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h >>> 0;
}
function rng(text) {
  let a = fnv1a(text);
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const weekday = date => new Date(date + 'T12:00:00Z').getUTCDay();
function* days(start, end) {
  for (let t = Date.parse(start + 'T12:00:00Z'); t <= Date.parse(end + 'T12:00:00Z'); t += 86400000) yield new Date(t).toISOString().slice(0, 10);
}
const RATE_FIELDS = ['pay_now_daily_display_cents', 'pay_later_daily_display_cents', 'pay_now_offered', 'pay_now_total_cents', 'pay_later_total_cents'];
const ladderSignature = rows => JSON.stringify(rows.map(r => [r.class_code, ...RATE_FIELDS.map(f => r[f])]));

// Real dates by weekday, and the real rate ladders (one per real date) ordered
// from cheapest to dearest by the sum of their Pay Later totals.
function sourcePlan(records) {
  const byDate = new Map();
  for (const r of records) {
    if (r.location_code !== LOCATION) continue;
    if (!byDate.has(r.date)) byDate.set(r.date, []);
    byDate.get(r.date).push(r);
  }
  const dates = [...byDate.keys()].sort();
  const byWeekday = {};
  for (const d of dates) (byWeekday[weekday(d)] ||= []).push(d);
  const sum = d => byDate.get(d).reduce((n, r) => n + r.pay_later_total_cents, 0);
  const ladders = [...dates].sort((a, b) => sum(a) - sum(b) || a.localeCompare(b));
  return { dates, byWeekday, byDate, ladders };
}

function generate(records) {
  const plan = sourcePlan(records);
  const out = [];
  const seen = new Map(); // month|weekday -> Set of ladder signatures
  const n = plan.ladders.length;
  for (const date of days(WINDOW.start, WINDOW.end)) {
    const alpha = MONTH_FACTOR[date.slice(5, 7)];
    const group = date.slice(0, 7) + '|' + weekday(date);
    if (!seen.has(group)) seen.set(group, new Set());
    const sources = plan.byWeekday[weekday(date)];
    const weights = plan.ladders.map((_, i) => Math.exp(alpha * (n > 1 ? (2 * i) / (n - 1) - 1 : 0)));
    const total = weights.reduce((a, b) => a + b, 0);
    let chosen = null;
    for (let attempt = 0; attempt <= MAX_REDRAWS && !chosen; attempt++) {
      const rand = rng(SEED + '|' + LOCATION + '|' + date + '|' + attempt);
      const classesFrom = sources[Math.floor(rand() * sources.length)];
      let pick = rand() * total, ratesFrom = plan.ladders[n - 1];
      for (let i = 0; i < n; i++) { pick -= weights[i]; if (pick < 0) { ratesFrom = plan.ladders[i]; break; } }
      const ladder = new Map(plan.byDate.get(ratesFrom).map(r => [r.class_code, r]));
      const rows = plan.byDate.get(classesFrom).filter(r => ladder.has(r.class_code)).map(r => {
        const obs = ladder.get(r.class_code);
        return {
          date, location_code: LOCATION, class_code: r.class_code,
          pay_now_daily_display_cents: obs.pay_now_daily_display_cents, pay_later_daily_display_cents: obs.pay_later_daily_display_cents,
          pay_now_offered: obs.pay_now_offered, pay_now_total_cents: obs.pay_now_total_cents, pay_later_total_cents: obs.pay_later_total_cents,
          provenance: { kind: 'synthetic', generator: GENERATOR, version: VERSION, seed: SEED, classes_from: classesFrom, rates_from: ratesFrom },
        };
      });
      const signature = ladderSignature(rows);
      if (!seen.get(group).has(signature)) { seen.get(group).add(signature); chosen = rows; }
    }
    if (!chosen) throw new Error('Could not draw a distinct rate ladder for ' + date);
    out.push(...chosen);
  }
  return out;
}

function serialize(rows) {
  return '{\n"schema": "roadmere.history.v1",\n"generator": ' + JSON.stringify({ name: GENERATOR, version: VERSION, seed: SEED, window: WINDOW }) +
    ',\n"count": ' + rows.length + ',\n"records": [\n' + rows.map(r => JSON.stringify(r)).join(',\n') + '\n]\n}\n';
}

module.exports = { GENERATOR, VERSION, SEED, WINDOW, LOCATION, MONTH_FACTOR, RATE_FIELDS, generate, serialize, sourcePlan, ladderSignature, weekday, days };
