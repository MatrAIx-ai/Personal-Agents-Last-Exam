'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { ms, localParts } = require('../src/time.cjs');

const ROOT = path.join(__dirname, '..');
const FILE = 'fixtures/minimal.json';
const CLOCK = 'fixtures/clock.json';
const DELIVERY = { json: 'dataset/COVERAGE.json', md: 'dataset/COVERAGE.md' };
const OUT = { json: 'dataset/FIXTURE_COVERAGE.json', md: 'dataset/FIXTURE_COVERAGE.md' };
const ZONE = 'America/New_York';
const FIRST = '2025-01-01', LAST = '2026-12-31';
const GENERATED = 'o-h';

const file = rel => path.join(ROOT, rel);
const readJson = rel => JSON.parse(fs.readFileSync(file(rel), 'utf8'));
const pad = n => String(n).padStart(2, '0');
const localDate = iso => localParts(ms(iso), ZONE).date;
const source = id => id.startsWith(GENERATED) ? 'generated' : 'authored';
const monthName = month => new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)) - 1, 1)).toLocaleString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });

function months() {
  const out = [];
  for (let y = Number(FIRST.slice(0, 4)), m = Number(FIRST.slice(5, 7)); y * 12 + m <= Number(LAST.slice(0, 4)) * 12 + Number(LAST.slice(5, 7)); m === 12 ? (y++, m = 1) : m++) out.push(y + '-' + pad(m));
  return out;
}

function dated(seed) {
  return seed.orders.map(o => {
    if (typeof o.placed_at !== 'string' || !Number.isFinite(ms(o.placed_at))) throw Error('Order ' + o.id + ' has no valid placed_at.');
    const date = localDate(o.placed_at);
    if (date < FIRST || date > LAST) throw Error('Order ' + o.id + ' was placed on ' + date + ', outside the window ' + FIRST + ' to ' + LAST + '.');
    return { id: o.id, at: o.placed_at, date, source: source(o.id) };
  });
}

function gapReason(month, clock, orders) {
  const latest = orders.reduce((a, o) => (a && ms(a.at) >= ms(o.at) ? a : o), null);
  if (month > localDate(clock).slice(0, 7) && latest && ms(latest.at) < ms(clock)) return 'The month starts after the fixture clock ' + clock + ', and every order in the fixture was placed before that instant (the latest, ' + latest.id + ', at ' + latest.at + ').';
  return 'No order in the fixture was placed in this month.';
}

function compute(fixture, { clock = readJson(CLOCK).initial_time, delivery = readJson(DELIVERY.json) } = {}) {
  const seed = JSON.parse(fixture.toString('utf8'));
  const orders = dated(seed);
  const count = (list, kind) => list.filter(o => o.source === kind).length;
  const byMonth = months().map(month => {
    const list = orders.filter(o => o.date.startsWith(month));
    return { month, generated: count(list, 'generated'), authored: count(list, 'authored'), distinct_dates: new Set(list.map(o => o.date)).size };
  });
  const anchor = (delivery.gaps || []).find(g => g.kind === 'real_data_anchor');
  return {
    schema: 'plateway.fixture-coverage.v1',
    file: FILE,
    sha256: crypto.createHash('sha256').update(fixture).digest('hex'),
    time_zone: ZONE,
    clock,
    window: { from: FIRST, to: LAST, months: byMonth.length },
    date_field: 'placed_at',
    orders: orders.length,
    distinct_dates: new Set(orders.map(o => o.date)).size,
    months_with_orders: byMonth.filter(m => m.generated + m.authored > 0).length,
    by_source: { generated: count(orders, 'generated'), authored: count(orders, 'authored') },
    by_month: byMonth,
    gaps: byMonth.filter(m => m.generated + m.authored === 0).map(m => ({ month: m.month, reason: gapReason(m.month, clock, orders) })),
    delivery_dataset: {
      report: DELIVERY.md,
      dataset_id: delivery.dataset_id,
      record_dates: delivery.distinct_dates.coverage,
      record_dates_with_replay_log: delivery.distinct_dates.global,
      real_data_anchor: anchor ? { period: anchor.period, status: anchor.status } : null,
    },
  };
}

const table = (head, rows) => ['| ' + head.join(' | ') + ' |', '| ' + head.map(() => '---').join(' | ') + ' |', ...rows.map(r => '| ' + r.join(' | ') + ' |')].join('\n');
function render(report) {
  const d = report.delivery_dataset, anchor = d.real_data_anchor;
  return [
    '# Plateway smoke fixture: coverage',
    '',
    'This report covers the smoke fixture `' + report.file + '`: the dates its orders were placed, by month and by source. It is not the coverage of the delivery dataset, which `' + d.report + '` reports.',
    '',
    '- Fixture: `' + report.file + '`, SHA-256 `' + report.sha256 + '`; fixture clock `' + report.clock + '`.',
    '- Window: ' + report.window.from + ' to ' + report.window.to + ' inclusive (' + report.window.months + ' months, the Environment window); time zone `' + report.time_zone + '`.',
    '- Reproduce: `node dataset/fixture-coverage.cjs --check` from `apps/plateway`. This file and `FIXTURE_COVERAGE.json` are written by `dataset/fixture-coverage.cjs`.',
    '- Counting: each order\'s `' + report.date_field + '` (ISO 8601 with its offset) is converted to its calendar date in ' + report.time_zone + '. A date counts once however many orders fall on it.',
    '- Source: an order whose ID starts with `' + GENERATED + '` is generated, part of the history that `dev/generate-history.cjs` writes; any other order is authored, part of the task timeline.',
    '',
    '## Totals',
    '',
    '- Orders: ' + report.orders + ' (' + report.by_source.generated + ' generated, ' + report.by_source.authored + ' authored).',
    '- Distinct dates: ' + report.distinct_dates + '.',
    '- Months with orders: ' + report.months_with_orders + ' of ' + report.window.months + '.',
    '',
    '## Monthly coverage',
    '',
    table(['Month', 'Generated', 'Authored', 'Orders', 'Distinct dates'], report.by_month.map(m => [m.month, m.generated, m.authored, m.generated + m.authored, m.distinct_dates].map(String))),
    '',
    '## Gaps',
    '',
    ...(report.gaps.length ? report.gaps.map(g => '- ' + g.month + ': ' + g.reason) : ['- None.']),
    '',
    '## Delivery dataset',
    '',
    'The delivery dataset `' + d.dataset_id + '` has its own report, `' + d.report + '`: ' + d.record_dates + ' distinct dates of App records, ' + d.record_dates_with_replay_log + ' with the replay log.' + (anchor ? ' It has no real-data anchor for ' + monthName(anchor.period) + ': a ' + anchor.status + '.' : ''),
    '',
  ].join('\n');
}

function outputs(fixture = fs.readFileSync(file(FILE)), options) {
  const report = compute(fixture, options);
  return { [OUT.json]: JSON.stringify(report, null, 2) + '\n', [OUT.md]: render(report) };
}

function main() {
  const fresh = outputs();
  const report = JSON.parse(fresh[OUT.json]);
  if (process.argv.includes('--check')) {
    const differs = Object.keys(fresh).filter(rel => !fs.existsSync(file(rel)) || !fs.readFileSync(file(rel)).equals(Buffer.from(fresh[rel], 'utf8')));
    console.log(differs.length ? 'fixture coverage report differs: ' + differs.join(', ') : 'fixture coverage report is up to date: ' + report.orders + ' orders on ' + report.distinct_dates + ' distinct dates in ' + report.months_with_orders + ' of ' + report.window.months + ' months');
    process.exitCode = differs.length ? 1 : 0;
    return;
  }
  for (const [rel, text] of Object.entries(fresh)) fs.writeFileSync(file(rel), text);
  console.log(JSON.stringify({ orders: report.orders, distinct_dates: report.distinct_dates, months_with_orders: report.months_with_orders, by_source: report.by_source, gaps: report.gaps.map(g => g.month) }));
}

if (require.main === module) {
  try { main(); } catch (e) { console.error(e.message); process.exitCode = 1; }
}
module.exports = { compute, render, outputs, source, OUT, FILE, ZONE, FIRST, LAST };
