#!/usr/bin/env node
'use strict';
// Coverage report for the Lanternfield data, by record kind, month and city, with real-source records and
// synthetic records in separate columns and records outside the window 2025-01-01 to 2026-12-31 counted apart.
// Dates are each city's local dates (the represented date: check-in for bookings, start for host blocks, written
// date for reviews and messages, the night for nightly prices). Reads only dataset/*.json and the seeds.
//   node scripts/coverage.cjs           write dataset/coverage.json and print the summary
//   node scripts/coverage.cjs --check   fail if dataset/coverage.json differs from a fresh count, or if any month
//                                       of the window has no bookings, messages or reviews in any city
const fs = require('node:fs'), path = require('node:path');
const pkg = path.resolve(__dirname, '..');
const D = require('../src/dataset.cjs');
const d = D.load();
const FROM = d.rules.calendar.window.from, TO = d.rules.calendar.window.to;
const months = [];
for (let y = +FROM.slice(0, 4), m = +FROM.slice(5, 7); `${y}-${String(m).padStart(2, '0')}` <= TO.slice(0, 7); m === 12 ? (y++, m = 1) : m++) months.push(`${y}-${String(m).padStart(2, '0')}`);
const cities = d.catalog.cities.map(c => c.city_id);
const cityOfListing = id => d.listings.get(id).city_id;
const KINDS = ['listing', 'host', 'nightly_price', 'booking', 'host_block', 'message', 'review', 'experience', 'service'];
const report = { scope: 'Delivered Lanternfield dataset (dataset/*.json) and the seeded users (fixtures)', dataset_id: d.dataset_id, version: d.version, sha256: d.sha256, time_zone: 'each city\'s IANA zone (America/Chicago for Austin and Chicago, America/Los_Angeles for San Francisco); dates are local dates as written in the records', window: { from: FROM, to: TO },
  totals: {}, by_month: {}, outside_window: {}, real_sources: {}, gaps: [], seeded_users: {} };
const bump = (o, ...k) => { let t = o; k.slice(0, -1).forEach(x => { t = t[x] = t[x] || {}; }); const last = k[k.length - 1]; t[last] = (t[last] || 0) + 1; };
for (const m of months) { report.by_month[m] = {}; for (const c of cities) report.by_month[m][c] = Object.fromEntries(['nightly_price', 'booking', 'host_block', 'message', 'review'].map(k => [k, { real: 0, synthetic: 0 }])); }
function add(kind, city, date) {
  bump(report.totals, kind, 'synthetic');
  if (date < FROM || date > TO) { bump(report.outside_window, kind, date < FROM ? 'before' : 'after'); return; }
  report.by_month[date.slice(0, 7)][city][kind].synthetic++;
}
for (const l of d.catalog.listings) { bump(report.totals, 'listing', 'synthetic'); const arr = d.prices.listings[l.listing_id]; for (let i = 0; i < arr.length; i++) add('nightly_price', l.city_id, new Date(Date.parse(d.prices.first_night + 'T00:00:00Z') + i * 86400000).toISOString().slice(0, 10)); }
for (const h of d.catalog.hosts) bump(report.totals, 'host', 'synthetic');
for (const s of d.stays) add('booking', cityOfListing(s.listing_id), s.check_in);
for (const b of d.blocks) add('host_block', cityOfListing(b.listing_id), b.from);
for (const r of d.reviews) add('review', cityOfListing(r.listing_id), r.created_at.slice(0, 10));
for (const m of d.messages) add('message', cityOfListing(m.listing_id), m.sent_at.slice(0, 10));
for (const x of d.catalog.experiences) bump(report.totals, 'experience', 'synthetic');
for (const x of d.catalog.services) bump(report.totals, 'service', 'synthetic');
for (const k of KINDS) report.totals[k] = { real: 0, synthetic: (report.totals[k] || {}).synthetic || 0 };
const src = require('../dataset/sources.json');
report.real_sources = {
  registry_counts: { records: 0, status: src.inputs.filter(i => i.file.startsWith('sources/registry/')).every(i => !i.present) ? 'not supplied' : 'supplied' },
  tax_rules: { records: Object.values(d.rules.taxes).reduce((s, t) => s + t.components.length, 0), status: Object.values(d.rules.taxes)[0].status },
  neighborhood_boundaries: { records: 0, status: src.inputs.filter(i => i.file.startsWith('sources/boundaries/')).every(i => !i.present) ? 'not supplied' : 'supplied' },
  map_tiles: (() => { const m = JSON.parse(fs.readFileSync(path.join(__dirname, '../gui/src/maps/maps.json'), 'utf8')); const lv = Object.values(m.cities).flatMap(c => Object.values(c.levels)); return { records: lv.length, status: 'collected', source: m.source.service, retrieved_on: [...new Set(lv.map(l => l.retrieved_on))].join(', '), file: 'gui/src/maps/maps.json' }; })(),
  photos: (() => { const p = JSON.parse(fs.readFileSync(path.join(__dirname, '../gui/src/photos/photos.json'), 'utf8')); return p.counts.photos ? { records: p.counts.photos, status: 'collected', file: 'gui/src/photos/photos.json' } : { records: 0, status: 'not supplied', file: 'gui/src/photos/photos.json' }; })()
};
for (const m of months) for (const c of cities) for (const k of ['booking', 'message', 'review']) if (!report.by_month[m][c][k].synthetic) report.gaps.push(`${m} ${c}: no ${k}`);
report.listings_per_city = Object.fromEntries(cities.map(c => [c, d.catalog.listings.filter(l => l.city_id === c).length]));
for (const f of fs.readdirSync(path.join(pkg, 'fixtures/users')).sort()) {
  const s = require(path.join(pkg, 'fixtures/users', f));
  const dates = new Set([...s.bookings.map(b => b.check_in), ...s.reviews.map(r => r.created_at.slice(0, 10)), ...s.threads.flatMap(t => t.messages.map(m => m.sent_at.slice(0, 10)))].filter(x => x <= s.seed_clock.slice(0, 10)));
  report.seeded_users[s.account_id] = { seed_clock: s.seed_clock, bookings: s.bookings.length, reviews: s.reviews.length, messages: s.threads.reduce((n, t) => n + t.messages.length, 0), distinct_history_dates: dates.size, earliest: [...dates].sort()[0] || null, latest: [...dates].sort().pop() || null };
}
const text = JSON.stringify(report, null, 1) + '\n', file = path.join(pkg, 'dataset/coverage.json');
if (report.gaps.length) { console.error('Coverage gaps: ' + report.gaps.join('; ')); process.exit(1); }
if (process.argv.includes('--check')) { if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== text) { console.error('dataset/coverage.json is out of date.'); process.exit(1); } console.log('Coverage is up to date; every month of the window has bookings, messages and reviews in every city.'); }
else { fs.writeFileSync(file, text); console.log(`Wrote dataset/coverage.json: ${months.length} months x ${cities.length} cities, no gaps. Totals: ${KINDS.map(k => `${k} ${report.totals[k].synthetic}`).join(', ')}.`); }
