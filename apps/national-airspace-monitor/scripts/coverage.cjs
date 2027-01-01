#!/usr/bin/env node
'use strict';
// Coverage report over the delivered corpus, by America/New_York month, with a per UTC day table. Every count is
// computed from dataset/corpus.json, never estimated; the final-collection counts that only the data owner knows come
// from dataset/collection-owner.json and print as placeholders while they are null.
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
  const empty = () => ({ real_advisories: 0, generated_advisories: 0, real_events: 0, generated_events: 0, status_captures: 0, feed_polls_indexed: 0, planned_items: 0,
    utc_days: Object.fromEntries(STATUS.map(s => [s, 0])), first_real_day: null, last_real_day: null });
  const months = Object.fromEntries(MONTHS.map(m => [m, empty()]));
  const outside = { advisories: 0, events: 0, feed_polls_indexed: 0 };
  const bucket = (iso, kind) => { const m = months[nyMonth(iso)]; if (!m) outside[kind]++; return m; };
  for (const a of corpus.advisories) { const m = bucket(a.issued_at, 'advisories'); if (m) m[a.provenance.kind === 'generated' ? 'generated_advisories' : 'real_advisories']++; }
  for (const e of corpus.events) { const m = bucket(e.start, 'events'); if (m) m[e.provenance.kind === 'generated' ? 'generated_events' : 'real_events']++; }
  for (const c of corpus.captures) { const m = months[nyMonth(c.captured_at)]; if (m) m.status_captures++; }
  for (const p of corpus.feed_index || []) { const m = bucket(p.polled_at, 'feed_polls_indexed'); if (m) m.feed_polls_indexed++; }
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
    outside_window: { advisories: (corpus.outside_window || []).length, dates: [...new Set((corpus.outside_window || []).map(a => a.date))],
      note: 'Real advisories dated after the window; listed in corpus.json outside_window with source and hash, not served.', owner: owner.outside_window || null },
    owner_totals: owner.totals || null,
    status_captures: {
      real: corpus.captures.length,
      indexed_polls_without_xml: (corpus.feed_index || []).filter(p => !p.xml_delivered).length,
      generated: 0,
      note: 'Real status captures are the delivered snapshot and feed files. The live feed polls of 2026-12-28 to 2027-01-01 UTC were delivered as an index only (poll time, feed update time, SHA-256, size); no state is read from them. No status snapshot is generated: the labelled generated set adds ground delay programs and arrival delays as events.'
    },
    days: corpus.coverage.days.map(d => ({ date: d.date, status: d.status, real_advisories: d.real_advisories, final_collection_advisories: d.final_collection_advisories ?? null, final_collection_not_imported: d.final_collection_not_imported ?? null,
      generated_advisories: d.generated_advisories, real_events: d.real_events, generated_events: d.generated_events, status_captures: d.captures, feed_polls_indexed: d.feed_polls_indexed ?? 0,
      ...(d.source_zero_return ? { source_zero_return: true, source_note: d.source_note } : {}) })),
    totals: {
      real_advisories: corpus.advisories.filter(a => a.provenance.kind !== 'generated').length,
      generated_advisories: corpus.advisories.filter(a => a.provenance.kind === 'generated').length,
      real_events: corpus.events.filter(e => e.provenance.kind !== 'generated').length,
      generated_events: corpus.events.filter(e => e.provenance.kind === 'generated').length,
      status_captures: corpus.captures.length,
      feed_polls_indexed: (corpus.feed_index || []).length,
      real_days: corpus.coverage.days.filter(d => d.status === 'real').length,
      generated_fill_days: corpus.coverage.days.filter(d => d.status === 'generated_fill').length
    },
    missing_days: {
      how_filled: 'A UTC day of the fill window with no collected advisory (after the final collection only 2026-12-14, on which the FAA database returned no advisory) gets the nam-backfill generated set (1 to 3 ground delay programs, about a third later cancelled, and 0 to 3 airport arrival delays, drawn from real records at the same airport). It never writes a ground stop, closure, deicing or zero-capacity state. Days after the fill window are left empty.',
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
    ['Status captures', 'status_captures'], ['Feed polls (index only)', 'feed_polls_indexed'], ['Planned items (by start)', 'planned_items']
  ].map(([label, k]) => [label, ...MONTHS.map(m => r.months[m][k])])];
  for (const row of rows) L.push(pad(row[0], 28) + row.slice(1).map(v => pad(v, 12)).join(''));
  L.push('');
  L.push('UTC days by label:');
  for (const s of STATUS) L.push(pad('  ' + s, 28) + MONTHS.map(m => pad(r.months[m].utc_days[s], 12)).join(''));
  for (const m of MONTHS) if (r.months[m].first_real_day) L.push(`  ${m} real days: ${r.months[m].first_real_day} to ${r.months[m].last_real_day}`);
  L.push(`Outside these months (${r.zone}): ${r.outside_months.advisories} advisories, ${r.outside_months.events} events, ${r.outside_months.feed_polls_indexed} indexed feed polls.`);
  L.push(`Outside the window: ${r.outside_window.advisories} real advisories dated ${r.outside_window.dates.join(', ') || '-'} (listed, not served).`);
  L.push(`Status captures: ${r.status_captures.real} real, ${r.status_captures.generated} generated; ${r.status_captures.indexed_polls_without_xml} live feed polls indexed without their XML.`);
  L.push('');
  L.push('Final collection, reported by the data owner (dataset/collection-owner.json):');
  const v = x => x === null || x === undefined ? '[not reported]' : x;
  for (const m of MONTHS) {
    const o = r.months[m].owner_collection;
    L.push(`  ${m}: live database advisories ${v(o.live_database_advisories)} (by UTC date); web archive advisories ${v(o.web_archive_advisories)}; web archive status captures ${v(o.web_archive_status_captures)}; live feed polls ${v(o.live_feed_polls)}${o.notes ? '; ' + o.notes : ''}`);
  }
  if (r.outside_window.owner) L.push(`  Outside the window: ${r.outside_window.owner.notes}`);
  if (r.owner_totals) L.push(`  Totals: ${r.owner_totals.advisories_unique} unique advisories (${r.owner_totals.advisories_in_window} in the window); ${r.owner_totals.live_feed_polls} live feed polls; ${r.owner_totals.web_archive_status_captures} web archive status captures; ${r.owner_totals.feed_files} feed files. ${r.owner_totals.notes}`);
  L.push('');
  L.push('Per UTC day (advisory dates are UTC): label, real advisories in the corpus / reported by the final collection (and how many of those were pages without an advisory, not imported), generated advisories, real and generated events, status captures, indexed feed polls.');
  for (const d of r.days) L.push(`  ${d.date}  ${pad(d.status, 15)} adv ${pad(d.real_advisories + ' / ' + v(d.final_collection_advisories) + (d.final_collection_not_imported ? ' (-' + d.final_collection_not_imported + ')' : ''), 18)} gen ${pad(d.generated_advisories, 4)} events ${pad(d.real_events + ' + ' + d.generated_events, 9)} captures ${pad(d.status_captures, 3)} polls ${pad(d.feed_polls_indexed, 3)}${d.source_zero_return ? 'FAA zero return: ' + d.source_note : ''}`);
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
