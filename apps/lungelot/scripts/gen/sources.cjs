'use strict';
// The stored source facts the generator loads (data/sources/*.json, written by scripts/fetch-anchors.cjs): OPM federal
// holidays (dates and names), BLS CPI values for series CUUR0000SERF01 with their release dates, and the published HFA
// dues figures. Each file is {source_id, uri, terms, retrieved_on, sha256, facts}; the readers accept the usual spellings
// of a fact's fields. A missing file falls back to the figures the minimal fixture already holds (the CPI basis pair and
// the four dues figures); a missing holiday file is an error, because hours entries need real dates and names.
const fs = require('node:fs'), path = require('node:path');

const FILES = {opm:'opm-holidays.json', cpi:'bls-cpi.json', hfa:'hfa-fees.json'};
const first = (o, keys) => { for (const k of keys) if (o[k] !== undefined && o[k] !== null) return o[k]; return undefined; };

function read(dir, name) {
  const file = path.join(dir, FILES[name]);
  if (!fs.existsSync(file)) return null;
  const doc = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (!Array.isArray(doc.facts)) throw new Error('data/sources/' + FILES[name] + ' has no facts array');
  return doc;
}

// Federal holidays of 2025 and 2026 observed nationwide (a fact with a scope other than federal, such as the Washington,
// DC, area's Inauguration Day, is left out): [{date, name}] in date order.
function holidays(doc) {
  const out = [];
  for (const f of doc.facts) {
    const date = first(f, ['date', 'observed_date', 'observed_on']), name = first(f, ['name', 'holiday', 'title']);
    const scope = first(f, ['scope']);
    if (typeof date !== 'string' || typeof name !== 'string') continue;
    if (scope !== undefined && scope !== 'federal' && scope !== 'nationwide') continue;
    if (date < '2025-01-01' || date > '2026-12-31') continue;
    out.push({date, name});
  }
  const seen = new Set();
  return out.filter(h => !seen.has(h.date) && seen.add(h.date)).sort((a, b) => (a.date < b.date ? -1 : 1));
}

const milli = v => (typeof v === 'number' ? Math.round(v * 1000) : typeof v === 'string' && /^\d+(\.\d+)?$/.test(v) ? Math.round(Number(v) * 1000) : NaN);
// CPI values: [{period 'YYYY-MM', value_milli, released_on}] in period order.
function cpi(doc) {
  const out = [];
  for (const f of doc.facts) {
    let period = first(f, ['period', 'month']);
    if (period === undefined && f.year !== undefined && f.month !== undefined) period = f.year + '-' + String(f.month).padStart(2, '0');
    const vm = f.value_milli !== undefined ? f.value_milli : milli(first(f, ['value', 'index', 'index_value']));
    const released = first(f, ['released_on', 'release_date', 'released']);
    if (typeof period !== 'string' || !/^\d{4}-\d{2}$/.test(period) || !Number.isInteger(vm) || typeof released !== 'string') continue;
    out.push({period, value_milli:vm, released_on:released});
  }
  return out.sort((a, b) => (a.period < b.period ? -1 : 1));
}

// Dues figures: [{measure, data_year, cents, published_on}].
function dues(doc) {
  const out = [];
  for (const f of doc.facts) {
    const measure = first(f, ['measure']), year = first(f, ['data_year', 'year']), published = first(f, ['published_on', 'published']);
    let cents = first(f, ['cents', 'value_cents']);
    if (cents === undefined && typeof f.dollars === 'number') cents = Math.round(f.dollars * 100);
    if (!['median_monthly_dues', 'average_monthly_dues'].includes(measure) || !Number.isInteger(year) || !Number.isInteger(cents) || typeof published !== 'string') continue;
    out.push({measure, data_year:year, cents, published_on:published});
  }
  return out;
}

// What the generator loads: holidays, price_index records and market_facts records, with a note of what came from where.
function load(root, fixture) {
  const dir = path.join(root, 'data/sources'), used = {};
  const opm = read(dir, 'opm'), bls = read(dir, 'cpi'), hfa = read(dir, 'hfa');
  if (!opm) throw new Error('data/sources/' + FILES.opm + ' is missing: run scripts/fetch-anchors.cjs first (the holiday entries need the OPM dates and names)');
  const hol = holidays(opm);
  used.opm = {file:'data/sources/' + FILES.opm, facts:hol.length};
  let index;
  if (bls) {
    index = cpi(bls).map(r => ({index_id:'cpi-serf01-' + r.period.replace('-', ''), source_id:'bls-cpi-serf01', series_id:'CUUR0000SERF01', period:r.period,
      value_milli:r.value_milli, released_on:r.released_on}));
    used.cpi = {file:'data/sources/' + FILES.cpi, facts:index.length};
  } else {
    index = structuredClone(fixture.price_index);
    used.cpi = {file:null, facts:index.length, fallback:'the two basis values the minimal fixture holds'};
  }
  let market;
  if (hfa) {
    market = dues(hfa).map(r => ({fact_id:'mkt-' + r.measure + '-' + r.data_year, source_id:'hfa-consumer-report-2025', measure:r.measure, data_year:r.data_year,
      cents:r.cents, published_on:r.published_on}));
    used.hfa = {file:'data/sources/' + FILES.hfa, facts:market.length};
  } else {
    market = structuredClone(fixture.market_facts);
    used.hfa = {file:null, facts:market.length, fallback:'the four dues figures the minimal fixture holds'};
  }
  return {holidays:hol, price_index:index, market_facts:market, used};
}

module.exports = {FILES, load, holidays, cpi, dues};
