'use strict';
// Derived history generator (no dependencies, deterministic).
// For every travel date from 2025-01-01 to 2026-11-30 it draws, with a fixed seed,
// one of the suitable real snapshot dates of the same weekday and copies that
// date's real timetable (train numbers, services, times, classes offered).
// Fares are drawn JOINTLY per train: one real observation of the same train with
// the same classes is drawn, and all of its class fares (and its real sold-out
// flags) are taken together, so the class ladder stays as it was observed and
// every fare is a real fare step. A per-month factor only shifts which observed
// observation is likely (higher factor favours dearer observations); no weekday
// factor is applied, because the drawn real date already carries its weekday.
// Dates of the same weekday in one month never repeat one timetable and fare set.

const GENERATOR = 'ironvale-history';
const VERSION = '1.0.0';
const SEED = 'ironvale-history-2025';
const WINDOW = { start: '2025-01-01', end: '2026-11-30' };
// Chosen parameters, not measured values (recorded in contribution/dataset.json).
const MONTH_FACTOR = { '01': -0.6, '02': -0.6, '03': -0.2, '04': 0, '05': 0.2, '06': 0.4, '07': 0.4, '08': 0.2, '09': -0.2, '10': 0, '11': 0.6, '12': 0.8 };
const EXCLUDED_SOURCE_DATES = ['2026-12-25'];
const MAX_REDRAWS = 20;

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
// Train identity across dates: the train number, except number 0, which the
// snapshot uses for several "Multiple Trains" and "Mixed Service" rows.
const trainIdentity = r => r.train_number !== 0 ? 'n' + r.train_number : '0|' + r.service + '|' + r.depart_time;
const classList = r => r.fares.map(f => f.class_name).join('|');
const fareTotal = r => r.fares.reduce((n, f) => n + f.price_cents, 0);

function sourcePlan(records) {
  const dates = [...new Set(records.map(r => r.date))].filter(d => !EXCLUDED_SOURCE_DATES.includes(d)).sort();
  const byWeekday = {};
  for (const d of dates) (byWeekday[weekday(d)] ||= []).push(d);
  return { dates, byWeekday };
}

function generate(records) {
  const { dates, byWeekday } = sourcePlan(records);
  const usable = new Set(dates);
  const byDate = new Map();
  const pools = new Map();
  for (const r of records) {
    if (!byDate.has(r.date)) byDate.set(r.date, []);
    byDate.get(r.date).push(r);
    if (!usable.has(r.date)) continue;
    const key = trainIdentity(r) + '#' + classList(r);
    if (!pools.has(key)) pools.set(key, []);
    pools.get(key).push(r);
  }
  for (const list of pools.values()) list.sort((a, b) => fareTotal(a) - fareTotal(b) || a.date.localeCompare(b.date));
  const out = [];
  const seen = new Map(); // month|weekday -> Set of signatures
  for (const date of days(WINDOW.start, WINDOW.end)) {
    const alpha = MONTH_FACTOR[date.slice(5, 7)];
    const group = date.slice(0, 7) + '|' + weekday(date);
    if (!seen.has(group)) seen.set(group, new Set());
    let chosen = null;
    for (let attempt = 0; attempt <= MAX_REDRAWS && !chosen; attempt++) {
      const rand = rng(SEED + '|' + date + '|' + attempt);
      const sources = byWeekday[weekday(date)];
      const timetableFrom = sources[Math.floor(rand() * sources.length)];
      const rows = byDate.get(timetableFrom).map(row => {
        const pool = pools.get(trainIdentity(row) + '#' + classList(row)) || [row];
        const n = pool.length;
        const weights = pool.map((_, i) => Math.exp(alpha * (n > 1 ? (2 * i) / (n - 1) - 1 : 0)));
        let pick = rand() * weights.reduce((a, b) => a + b, 0), obs = pool[n - 1];
        for (let i = 0; i < n; i++) { pick -= weights[i]; if (pick < 0) { obs = pool[i]; break; } }
        return {
          date, train_number: row.train_number, service: row.service, depart_min: row.depart_min, arrive_min: row.arrive_min,
          depart_time: row.depart_time, arrive_time: row.arrive_time, duration_min: row.duration_min, miles: row.miles,
          fares: obs.fares.map(f => ({ class_name: f.class_name, price_cents: f.price_cents, seats_left: f.seats_left, sold_out: f.sold_out })),
          provenance: { kind: 'synthetic', generator: GENERATOR, version: VERSION, seed: SEED, timetable_from: timetableFrom, fares_from: obs.date },
        };
      });
      const signature = timetableFrom + JSON.stringify(rows.map(r => r.fares));
      if (!seen.get(group).has(signature)) { seen.get(group).add(signature); chosen = rows; }
    }
    if (!chosen) throw new Error('Could not draw a distinct timetable and fare set for ' + date);
    out.push(...chosen);
  }
  return out;
}

function serialize(rows) {
  return '{\n"schema": "ironvale.history.v1",\n"generator": ' + JSON.stringify({ name: GENERATOR, version: VERSION, seed: SEED, window: WINDOW }) +
    ',\n"count": ' + rows.length + ',\n"records": [\n' + rows.map(r => JSON.stringify(r)).join(',\n') + '\n]\n}\n';
}

module.exports = { GENERATOR, VERSION, SEED, WINDOW, MONTH_FACTOR, EXCLUDED_SOURCE_DATES, generate, serialize, sourcePlan, trainIdentity, classList, weekday, days };
