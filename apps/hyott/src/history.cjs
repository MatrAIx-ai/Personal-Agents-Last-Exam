'use strict';
// hyott-history: the filled nightly rates for stay dates 2025-01-01 to 2026-11-30 (approved plan, synthetic
// data window), drawn from the real crawl records. Every night is labelled "filled" with this generator's
// name, version and seed; nothing here is real. Rules:
//   - Only properties, rate plans and points prices that the real snapshot recorded as bookable are used.
//     Series: Member Rate, Standard Rate, the Free Night Award points price and Points + Cash.
//   - A night draws from the real records of the same property and weekday class: Sunday to Thursday nights
//     from the crawl's Wednesday records, Friday and Saturday nights from its Saturday records (the crawl
//     sampled Wednesdays and Saturdays only).
//   - Season: the real records whose calendar month is nearest to the night's month (December to March
//     records exist; April to November take the nearest of them).
//   - The value is one of those real figures, chosen by a seeded PRNG, so every filled price and every
//     night-to-night step is a step between real prices of that property and plan.
//   - A night with no real bookable figure for its property, plan and weekday class has no value (a gap).
//     The generator never writes a sold-out, unavailable or points-unavailable state.
// The output (dataset/history.json) is written by scripts/build-contracts.cjs and checked byte-identical.
const D = require('./dataset.cjs');

const GENERATOR = { name: 'hyott-history', version: '2.0.0' };
const SEED = 'hyott-history-2026-12';
const WINDOW = { from: '2025-01-01', to: '2026-11-30' };
const SERIES = [
  { key: 'member', payment: 'cash', plan: 'Member Rate' },
  { key: 'standard', payment: 'cash', plan: 'Standard Rate' },
  { key: 'points', payment: 'points', plan: 'Free Night Award' },
  { key: 'points_cash', payment: 'points_cash', plan: 'Points + Cash' }
];
const CODES = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
const GAP = '-';

const weekday = date => new Date(`${date}T00:00:00Z`).getUTCDay();
const weekend = date => [5, 6].includes(weekday(date));
const month = date => Number(date.slice(5, 7));
const monthGap = (a, b) => { const d = Math.abs(a - b); return Math.min(d, 12 - d); };
const addDays = (date, n) => { const d = new Date(`${date}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

// Deterministic PRNG (mulberry32) seeded from a string.
function rng(seed) {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) { h = Math.imul(h ^ seed.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  let a = h >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

function nights() { const out = []; for (let d = WINDOW.from; d <= WINDOW.to; d = addDays(d, 1)) out.push(d); return out; }

// The real figure of one series in one record, or null.
function figure(rec, s) {
  if (rec.status !== 'bookable' || rec.provenance.origin !== 'real') return null;
  if (s.payment === 'cash') { const p = rec.rates.find(x => x.plan === s.plan); return p ? p.price : null; }
  if (s.payment === 'points') return rec.points_state === 'bookable' && rec.points != null ? rec.points : null;
  return rec.points_cash && rec.points_state === 'bookable' ? `${rec.points_cash.points}+${rec.points_cash.cash}` : null;
}

let cache = null;
function generate() {
  if (cache) return cache;
  const d = D.load();
  const dates = nights();
  const series = [];
  const props = [...d.byProperty.keys()].sort();
  for (const pid of props) {
    // One record per stay date (the deepest one, as quotes use).
    const recs = [...new Set(d.byProperty.get(pid).map(r => r.stay_date))].sort().map(date => D.recordForProperty(pid, date));
    for (const s of SERIES) {
      const real = recs.map(r => ({ r, v: figure(r, s) })).filter(x => x.v != null);
      if (!real.length) continue;
      const values = [...new Set(real.map(x => x.v))].sort((a, b) => (typeof a === 'number' ? a - b : String(a).localeCompare(String(b))));
      if (values.length > CODES.length) continue;
      const rand = rng(`${SEED}:${pid}:${s.key}`);
      let idx = '', filled = 0;
      const sources = values.map(() => new Set());
      const nearBy = new Map();
      for (const wk of [false, true]) for (let m = 1; m <= 12; m++) {
        const pool = real.filter(x => weekend(x.r.stay_date) === wk);
        const best = pool.length ? Math.min(...pool.map(x => monthGap(month(x.r.stay_date), m))) : null;
        nearBy.set(`${wk}|${m}`, pool.filter(x => monthGap(month(x.r.stay_date), m) === best));
      }
      for (const date of dates) {
        const near = nearBy.get(`${weekend(date)}|${month(date)}`);
        if (!near.length) { idx += GAP; continue; }
        const pick = near[Math.floor(rand() * near.length)];
        const k = values.indexOf(pick.v);
        idx += CODES[k]; filled++;
        sources[k].add(pick.r.record_id);
      }
      if (!filled) continue;
      series.push({ property_id: pid, series: s.key, payment: s.payment, plan: s.plan,
        values: values.map(v => (typeof v === 'string' ? { points: Number(v.split('+')[0]), cash: Number(v.split('+')[1]) } : v)),
        source_records: sources.map(x => [...x].sort()), nights: idx });
    }
  }
  cache = {
    schema: 'hyott.history.v1', label: 'filled', origin: 'generated', generator: GENERATOR.name, version: GENERATOR.version, seed: SEED,
    window: WINDOW, method: 'Each night of the window takes one real figure of the same property and rate plan (or points price) from the crawl records of the same weekday class (Sunday to Thursday nights from Wednesday records, Friday and Saturday nights from Saturday records) and the nearest calendar month, chosen by a seeded PRNG. Values are real figures of that property; the nights they are placed on are filled. No sold-out, unavailable or points-unavailable state is ever written; a night without a real figure is a gap.',
    encoding: `nights holds one character per date in dates (from ${WINDOW.from}, one day apart): "${GAP}" is a gap, any other character is the index into values in the alphabet ${CODES}. source_records[k] lists the real records that value k was drawn from on some night.`,
    first_date: WINDOW.from, night_count: dates.length, series
  };
  return cache;
}

// At run time the App reads dataset/history.json; scripts/build-contracts.cjs builds from generate()
// (useGenerated) and checks that the file equals it byte for byte.
let fromGenerator = false, fileCache = null, indexCache = null;
function useGenerated() { fromGenerator = true; indexCache = null; }
function data() {
  if (fromGenerator) return generate();
  if (!fileCache) fileCache = JSON.parse(require('node:fs').readFileSync(require('node:path').join(__dirname, '../dataset/history.json'), 'utf8'));
  return fileCache;
}
function index() {
  if (indexCache) return indexCache;
  indexCache = new Map(data().series.map(s => [`${s.property_id}|${s.series}`, s]));
  return indexCache;
}
const dayIndex = date => Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${WINDOW.from}T00:00:00Z`)) / 86400000);

// One filled night: { property_id, stay_date, payment, plan, nightly | points | cash, provenance } or null.
function night(propertyId, date, payment, plan = 'Member Rate') {
  if (date < WINDOW.from || date > WINDOW.to) throw new Error(`hyott-history fills only stay dates ${WINDOW.from} to ${WINDOW.to}.`);
  const key = payment === 'cash' ? (plan === 'Standard Rate' ? 'standard' : plan === 'Member Rate' ? 'member' : null) : payment;
  const s = key && index().get(`${propertyId}|${key}`);
  if (!s) return null;
  const c = s.nights[dayIndex(date)];
  if (!c || c === GAP) return null;
  const k = CODES.indexOf(c);
  const v = s.values[k];
  const src = sourceFor(propertyId, date, s, v);
  const rec = D.load().byId.get(src);
  const out = { property_id: propertyId, stay_date: date, payment, plan: s.plan, fee_per_night: rec.fee_per_night || 0, fee_included_in_rate: !!rec.fee_included_in_rate, cancel_days: rec.cancel_days,
    provenance: { origin: 'generated', label: 'filled', generator: GENERATOR.name, version: GENERATOR.version, seed: SEED,
      method: `Filled night: the real ${s.plan} figure of record ${src} (same property, same weekday class, nearest calendar month).`, derived_from: src } };
  if (payment === 'cash') Object.assign(out, { nightly: v, prepaid: !!(rec.rates.find(p => p.plan === s.plan) || {}).prepaid });
  else if (payment === 'points') out.points = v;
  else Object.assign(out, { points: v.points, cash: v.cash });
  return out;
}
// The real record a filled value came from for this night: same weekday class, nearest month, same figure.
function sourceFor(propertyId, date, s, v) {
  const d = D.load();
  const want = typeof v === 'number' ? v : `${v.points}+${v.cash}`;
  const cands = s.source_records[s.values.indexOf(v)].map(id => d.byId.get(id)).filter(r => weekend(r.stay_date) === weekend(date) && figure(r, SERIES.find(x => x.key === s.series)) === want);
  cands.sort((a, b) => monthGap(month(a.stay_date), month(date)) - monthGap(month(b.stay_date), month(date)) || a.stay_date.localeCompare(b.stay_date));
  return cands[0].record_id;
}

// Real and filled counts by month, for the coverage report.
function monthlyCounts() {
  const h = data(), out = {};
  for (const s of h.series) for (let i = 0; i < s.nights.length; i++) {
    if (s.nights[i] === GAP) continue;
    const m = addDays(WINDOW.from, i).slice(0, 7);
    out[m] = out[m] || {}; out[m][s.series] = (out[m][s.series] || 0) + 1;
  }
  return out;
}

module.exports = { GENERATOR, SEED, WINDOW, SERIES, rng, generate, data, useGenerated, night, monthlyCounts, weekday };
