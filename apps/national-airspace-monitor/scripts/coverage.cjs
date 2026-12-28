#!/usr/bin/env node
'use strict';
// Coverage report over the delivered corpus, by America/New_York month. Every count is computed from
// dataset/corpus.json, never estimated; the final-collection counts that only the data owner knows come from
// dataset/collection-owner.json and print as placeholders while they are null.
//   node apps/national-airspace-monitor/scripts/coverage.cjs            print the report
//   node apps/national-airspace-monitor/scripts/coverage.cjs --json     print the report as JSON
//   node apps/national-airspace-monitor/scripts/coverage.cjs --write    write evidence/coverage.json
//   node apps/national-airspace-monitor/scripts/coverage.cjs --check    fail if evidence/coverage.json is stale
const fs = require('node:fs');
const path = require('node:path');
const pkg = path.resolve(__dirname, '..');
const ZONE = 'America/New_York';
const MONTHS = ['2026-11', '2026-12'];
const STATUS = ['real', 'generated_fill', 'missing', 'not_collected_yet'];

const nyDate = iso => new Intl.DateTimeFormat('en-CA', { timeZone: ZONE, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso));
const nyMonth = iso => nyDate(iso).slice(0, 7);

function build() {
  const corpus = JSON.parse(fs.readFileSync(path.join(pkg, 'dataset/corpus.json'), 'utf8'));
  const owner = JSON.parse(fs.readFileSync(path.join(pkg, 'dataset/collection-owner.json'), 'utf8'));
  const empty = () => ({ real_advisories: 0, generated_advisories: 0, real_events: 0, generated_events: 0, status_captures: 0, planned_items: 0,
    utc_days: Object.fromEntries(STATUS.map(s => [s, 0])), first_real_day: null, last_real_day: null });
  const months = Object.fromEntries(MONTHS.map(m => [m, empty()]));
  const outside = { advisories: 0, events: 0 };
  const bucket = (iso, kind) => { const m = months[nyMonth(iso)]; if (!m) outside[kind]++; return m; };
  for (const a of corpus.advisories) { const m = bucket(a.issued_at, 'advisories'); if (m) m[a.provenance.kind === 'generated' ? 'generated_advisories' : 'real_advisories']++; }
  for (const e of corpus.events) { const m = bucket(e.start, 'events'); if (m) m[e.provenance.kind === 'generated' ? 'generated_events' : 'real_events']++; }
  for (const c of corpus.captures) { const m = months[nyMonth(c.captured_at)]; if (m) m.status_captures++; }
  for (const p of corpus.planned) { const m = months[nyMonth(p.window.start)]; if (m) m.planned_items++; }
  // Day labels are kept per UTC day in the corpus (advisory dates are UTC); they are counted under the month of that date.
  for (const d of corpus.coverage.days) {
    const m = months[d.date.slice(0, 7)]; if (!m) continue;
    m.utc_days[d.status]++;
    if (d.status === 'real') { m.first_real_day = m.first_real_day || d.date; m.last_real_day = d.date; }
  }
  const report = {
    zone: ZONE,
    dataset_id: corpus.dataset_id,
    window: corpus.window,
    generator: { name: corpus.generation.generator, version: corpus.generation.version, seed: corpus.generation.seed, fill: corpus.generation.fill },
    months: Object.fromEntries(MONTHS.map(m => [m, { ...months[m], owner_collection: owner.months[m] }])),
    outside_months: outside,
    totals: {
      real_advisories: corpus.advisories.filter(a => a.provenance.kind !== 'generated').length,
      generated_advisories: corpus.advisories.filter(a => a.provenance.kind === 'generated').length,
      real_events: corpus.events.filter(e => e.provenance.kind !== 'generated').length,
      generated_events: corpus.events.filter(e => e.provenance.kind === 'generated').length,
      status_captures: corpus.captures.length
    },
    missing_days: {
      how_filled: 'A UTC day of the fill window with no collected advisory gets the nam-backfill generated set (1 to 3 ground delay programs, about a third later cancelled, and 0 to 3 airport arrival delays, drawn from real records at the same airport). It never writes a ground stop, closure, deicing or zero-capacity state. Days after the fill window are left empty.',
      how_labelled: 'corpus.json coverage.days marks each UTC day real, generated_fill, missing or not_collected_yet. Every generated advisory and event carries provenance kind generated with the generator, version, seed and template advisory; reads for a day that is not real return a coverage field with that status and a note, and the web pages show it above the results and badge generated rows.'
    }
  };
  return report;
}

function text(r) {
  const L = [];
  const pad = (s, n) => String(s).padEnd(n);
  L.push(`National Airspace Monitor coverage, ${r.dataset_id}, window ${r.window.from} to ${r.window.to}`);
  L.push(`Counts by ${r.zone} month (advisories by issue time, events by start, captures by capture time).`);
  L.push('');
  const rows = [['', ...MONTHS], ...[
    ['Real advisories', 'real_advisories'], ['Generated advisories', 'generated_advisories'], ['Real events', 'real_events'], ['Generated events', 'generated_events'],
    ['Status captures', 'status_captures'], ['Planned items (by start)', 'planned_items']
  ].map(([label, k]) => [label, ...MONTHS.map(m => r.months[m][k])])];
  for (const row of rows) L.push(pad(row[0], 28) + row.slice(1).map(v => pad(v, 12)).join(''));
  L.push('');
  L.push('UTC days by label:');
  for (const s of STATUS) L.push(pad('  ' + s, 28) + MONTHS.map(m => pad(r.months[m].utc_days[s], 12)).join(''));
  for (const m of MONTHS) if (r.months[m].first_real_day) L.push(`  ${m} real days: ${r.months[m].first_real_day} to ${r.months[m].last_real_day}`);
  L.push(`Outside these months (${r.zone}): ${r.outside_months.advisories} advisories, ${r.outside_months.events} events.`);
  L.push('');
  L.push('Final collection, reported by the data owner (dataset/collection-owner.json):');
  for (const m of MONTHS) {
    const o = r.months[m].owner_collection;
    const v = x => x === null || x === undefined ? '[owner to fill]' : x;
    L.push(`  ${m}: web archive advisories ${v(o.web_archive_advisories)}; web archive status captures ${v(o.web_archive_status_captures)}; live feed polls ${v(o.live_feed_polls)}${o.notes ? '; ' + o.notes : ''}`);
  }
  L.push('');
  L.push(`Generated set: ${r.generator.name} ${r.generator.version}, seed ${r.generator.seed}, fill window ${r.generator.fill.from} to ${r.generator.fill.to}.`);
  L.push('How missing days are filled: ' + r.missing_days.how_filled);
  L.push('How they are labelled: ' + r.missing_days.how_labelled);
  return L.join('\n');
}

const r = build();
const file = path.join(pkg, 'evidence/coverage.json');
const json = JSON.stringify(r, null, 2) + '\n';
const arg = process.argv[2];
if (arg === '--json') process.stdout.write(json);
else if (arg === '--write') { fs.writeFileSync(file, json); console.log('Wrote evidence/coverage.json'); }
else if (arg === '--check') {
  const ok = fs.existsSync(file) && fs.readFileSync(file, 'utf8') === json;
  console.log(ok ? 'OK: evidence/coverage.json matches the corpus' : 'STALE: run scripts/coverage.cjs --write');
  process.exit(ok ? 0 : 1);
} else console.log(text(r));
