#!/usr/bin/env node
'use strict';
// Environment dataset coverage report (docs/submission-evidence.md section 3,
// "Reproducible count"). Reads the delivered fixtures listed in
// fixtures/index.json and their companion Mail seeds, takes one represented
// date per dated record, and counts distinct calendar dates per source and
// globally in one declared IANA time zone over the window 2025-01-01 to
// 2026-12-31.
//
//   node scripts/coverage-report.cjs           writes evidence/coverage.json and evidence/coverage.md
//   node scripts/coverage-report.cjs --check   fails if the committed files differ from a fresh run
//   node scripts/coverage-report.cjs --stdout  prints the JSON report
//
// No wall-clock value is used, so the output depends only on the files read.
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const app = path.resolve(__dirname, '..');
const ZONE = 'Etc/GMT+5';   // IANA fixed-offset zone, UTC-05:00 with no daylight-saving change
const WINDOW = {from: '2025-01-01', to: '2026-12-31'};
const MONTHS = [];
for (let y = 2025; y <= 2026; y++) for (let m = 1; m <= 12; m++) MONTHS.push(`${y}-${String(m).padStart(2, '0')}`);

// One authoritative represented-date field per collection. A record with
// revisions contributes one dated record per revision (each is a change that
// happened on that date).
const FIELDS = [
  ['groups', 'created_at', 'group founded'],
  ['members', 'created_at', 'member account created'],
  ['memberships', 'revisions[].at', 'join, leave, removal or role change'],
  ['events', 'start', 'event occurrence (start time)'],
  ['events', 'revisions[].at', 'event posted, edited or cancelled'],
  ['rsvps', 'revisions[].at', 'RSVP answered or changed'],
  ['posts', 'revisions[].at', 'post, comment or announcement written, edited or deleted'],
  ['swaps', 'proposed_at', 'swap proposed'],
  ['swaps', 'decided_at', 'swap answered (null while pending)'],
  ['deliveries', 'at', 'notification delivered to a member'],
  ['mail.messages', 'received_at', 'Mail message received or sent (companion Mail seed)'],
];
const EXCLUDED = [
  ['events', 'end', 'end of the same occurrence as start'],
  ['events', 'rsvp_open, rsvp_close', 'deadlines, not occurrences'],
  ['rsvps', 'created_at, updated_at', 'equal to the first and last revision'],
  ['rsvps', 'waitlisted_at, offer_expires_at, reconfirm_by', 'queue key and deadlines'],
  ['posts', 'created_at, updated_at', 'equal to the first and last revision'],
  ['memberships', 'created_at', 'equal to the first revision'],
  ['sheets', 'lock_at', 'deadline; a sheet has no date of its own (its event is counted)'],
  ['swaps', 'expires_at', 'deadline'],
  ['groups', 'digest_through', 'bookkeeping time for the Monday digest'],
  ['scenario events', 'at', 'staged events applied by Infra after the fixture clock; reported separately, never counted as history'],
];

const sha = file => crypto.createHash('sha256').update(fs.readFileSync(path.join(app, file))).digest('hex');
const read = file => JSON.parse(fs.readFileSync(path.join(app, file), 'utf8'));
const dayIn = zone => {
  const f = new Intl.DateTimeFormat('en-CA', {timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit'});
  return iso => f.format(new Date(iso));
};
const day = dayIn(ZONE);

function datedRecords(seed, mail) {
  const out = [];
  const add = (collection, field, id, at) => { if (at) out.push({collection, field, id, at}); };
  for (const g of seed.groups) add('groups', 'created_at', g.id, g.created_at);
  for (const m of seed.members) add('members', 'created_at', m.id, m.created_at);
  for (const m of seed.memberships) for (const v of m.revisions) add('memberships', 'revisions[].at', `${m.id}#${v.seq}`, v.at);
  for (const e of seed.events) {
    add('events', 'start', e.id, e.start);
    for (const v of e.revisions) add('events', 'revisions[].at', `${e.id}#${v.seq}`, v.at);
  }
  for (const r of seed.rsvps) for (const v of r.revisions) add('rsvps', 'revisions[].at', `${r.id}#${v.seq}`, v.at);
  for (const p of seed.posts) for (const v of p.revisions) add('posts', 'revisions[].at', `${p.id}#${v.seq}`, v.at);
  for (const w of seed.swaps) { add('swaps', 'proposed_at', w.id, w.proposed_at); add('swaps', 'decided_at', w.id, w.decided_at); }
  for (const d of seed.deliveries) add('deliveries', 'at', d.id, d.at);
  for (const m of mail.messages) add('mail.messages', 'received_at', m.id, m.received_at);
  return out;
}

function monthTable(dates) {
  const row = {};
  for (const m of MONTHS) row[m] = 0;
  for (const d of dates) if (row[d.slice(0, 7)] !== undefined) row[d.slice(0, 7)]++;
  return row;
}

// Provenance of each dated record, from the fixture's labels file
// (fixtures/provenance/<fixture>.json, named in contribution/dataset.json): an
// event start and a group's founding date take the label of their event or
// group; every other dated record (members and what they do) is synthetic.
const LABELS = ['real', 'mixed', 'synthetic'];
function labelsFor(dataset, key) {
  const src = dataset.sources.find(s => s.source_id === key);
  const file = src.generation.parameters.provenance.labels;
  const l = read(file);
  return {file, raw: l, events: new Map(l.events), groups: new Map(l.groups), venues: new Map(l.venues)};
}
const labelOf = (labels, r) => r.collection === 'events' && r.field === 'start' ? labels.events.get(r.id).label
  : r.collection === 'groups' ? labels.groups.get(r.id).label : 'synthetic';
// Groups, venues and events by label, and the other record kinds (all synthetic).
function byKind(labels, seed, mail) {
  const count = map => Object.fromEntries(LABELS.map(l => [l, [...map.values()].filter(v => v.label === l).length]));
  const synthetic = {members: seed.members.length, memberships: seed.memberships.length, rsvps: seed.rsvps.length, posts: seed.posts.length,
    sheets: seed.sheets.length, swaps: seed.swaps.length, deliveries: seed.deliveries.length, 'mail.messages': mail.messages.length};
  return {groups: count(labels.groups), venues: count(labels.venues), events: count(labels.events),
    ...Object.fromEntries(Object.entries(synthetic).map(([k, n]) => [k, {real: 0, mixed: 0, synthetic: n}]))};
}

function build() {
  const index = read('fixtures/index.json');
  const dataset = read('contribution/dataset.json');
  const sources = [], global = new Set(), invalid = [];
  const globalByLabel = Object.fromEntries(LABELS.map(l => [l, monthTable([])]));
  for (const f of index.fixtures) {
    const seed = read(f.seed), mail = read(f.mail_seed), scenario = read(f.scenario);
    const clock = f.clock, clockMs = Date.parse(clock);
    const records = datedRecords(seed, mail);
    for (const r of records) if (!Number.isFinite(Date.parse(r.at))) invalid.push({source: f.key, ...r});
    const valid = records.filter(r => Number.isFinite(Date.parse(r.at)));
    const inWindow = r => { const d = day(r.at); return d >= WINDOW.from && d <= WINDOW.to; };
    const history = valid.filter(r => Date.parse(r.at) <= clockMs);
    const scheduled = valid.filter(r => Date.parse(r.at) > clockMs);   // upcoming event starts after the clock
    const histIn = history.filter(inWindow), schedIn = scheduled.filter(inWindow);
    const dates = [...new Set(histIn.map(r => day(r.at)))].sort();
    const schedDates = [...new Set(schedIn.map(r => day(r.at)))].sort();
    for (const d of dates) global.add(d);
    const ownZone = seed.groups[0].time_zone;
    if (seed.groups.some(g => g.time_zone !== ownZone)) throw new Error(f.key + ': groups use different time zones');
    const ownDay = dayIn(ownZone);
    const ownDates = new Set(histIn.map(r => ownDay(r.at)).filter(d => d >= WINDOW.from && d <= WINDOW.to));
    const byCollection = {};
    for (const [collection, field] of FIELDS) {
      const rs = histIn.filter(r => r.collection === collection && r.field === field);
      byCollection[`${collection}.${field}`] = {records: rs.length, distinct_dates: new Set(rs.map(r => day(r.at))).size};
    }
    const scenarioIn = scenario.filter(e => { const d = day(e.at); return d >= WINDOW.from && d <= WINDOW.to; });
    const months = monthTable(dates);
    const labels = labelsFor(dataset, f.key), byLabel = {};
    // Event starts in the window up to the clock, by month and label.
    const eventStarts = histIn.filter(r => r.collection === 'events' && r.field === 'start');
    const eventsByMonth = Object.fromEntries(LABELS.map(l => [l, monthTable(eventStarts.filter(r => labelOf(labels, r) === l).map(r => day(r.at)))]));
    const sourcesUsed = {};
    for (const kind of ['groups', 'venues', 'events'])
      for (const v of labels[kind].values()) for (const id of v.sources) ((sourcesUsed[id] ||= {groups: 0, venues: 0, events: 0})[kind]++);
    for (const l of LABELS) {
      const rs = histIn.filter(r => labelOf(labels, r) === l);
      const rows = monthTable(rs.map(r => day(r.at)));
      for (const m of MONTHS) globalByLabel[l][m] += rows[m];
      byLabel[l] = {records: rs.length, distinct_dates: new Set(rs.map(r => day(r.at))).size, records_by_month: rows,
        ...(l !== 'synthetic' ? {list: rs.map(r => ({record: `${r.collection}/${r.id}`, field: r.field, date: day(r.at)}))} : {})};
    }
    sources.push({
      source_id: f.key, kind: byLabel.real.records ? 'synthetic with real and mixed records' : byLabel.mixed.records ? 'synthetic with mixed records' : 'synthetic',
      labels: {file: labels.file, sha256: sha(labels.file)},
      by_kind: byKind(labels, seed, mail),
      events_by_month: eventsByMonth,
      past_events_in_window: Object.fromEntries(LABELS.map(l => [l, eventStarts.filter(r => labelOf(labels, r) === l).length])),
      sources_used: sourcesUsed,
      provenance: byLabel,
      files: {seed: f.seed, seed_sha256: sha(f.seed), binding: f.binding, binding_sha256: sha(f.binding),
        mail_seed: f.mail_seed, mail_seed_sha256: sha(f.mail_seed), scenario: f.scenario, scenario_sha256: sha(f.scenario)},
      group_time_zone: ownZone, clock,
      dated_records_total: valid.length,
      history_records_in_window: histIn.length,
      history_records_out_of_window: history.length - histIn.length,
      distinct_dates: dates.length,
      earliest: dates[0] || null, latest: dates.at(-1) || null,
      distinct_dates_in_group_time_zone: {zone: ownZone, count: ownDates.size},
      by_collection: byCollection,
      months,
      empty_months: MONTHS.filter(m => months[m] === 0),
      scheduled_after_clock: {records: schedIn.length, distinct_dates: schedDates.length, months: monthTable(schedDates)},
      scenario_events: {count: scenario.length, in_window: scenarioIn.length,
        first: scenario[0]?.at || null, last: scenario.at(-1)?.at || null},
    });
  }
  const all = [...global].sort();
  // The real-data anchor: the committed extract the generator reads. Its
  // records are real but are not loaded as they are; only the fields of the
  // mixed records above reach a fixture.
  const anchorSrc = dataset.sources.find(s => s.kind === 'collected');
  const extractFile = anchorSrc.generation.parameters.extract;
  const extract = read(extractFile);
  const anchor = {source_id: anchorSrc.source_id, kind: 'real (input of the generator, not loaded as is)', file: extractFile, sha256: sha(extractFile),
    license: anchorSrc.license, collected_at: anchorSrc.collection.collected_at, uri: anchorSrc.uri,
    datasets: extract.sources.map(x => ({id: x.id, dataset_url: x.dataset_url, license_url: x.license_url, raw_response_sha256: x.raw_response_sha256})),
    records: extract.records.length, records_by_month: monthTable(extract.records.map(r => r.date)),
    distinct_dates: new Set(extract.records.map(r => r.date)).size,
    used_by_fixtures: sources.flatMap(s => [...labelsFor(dataset, s.source_id).events].filter(([, v]) => v.sources.includes(anchorSrc.source_id))
      .map(([id]) => ({source_id: s.source_id, record: `events/${id}`})))};
  // The real listings: the committed extract and its provenance.
  const prov = read('scripts/fixtures/real/provenance.json');
  const listings = {file: 'scripts/fixtures/real/listings.json', sha256: sha('scripts/fixtures/real/listings.json'),
    provenance: 'scripts/fixtures/real/provenance.json', provenance_sha256: sha('scripts/fixtures/real/provenance.json'),
    sources: prov.sources.map(x => ({source_id: x.source_id, city: x.city, uri: x.uri, license: x.license, collected_at: x.raw_files.map(r => r.collected_at).sort()[0],
      raw_files: x.raw_files.length, raw_bytes: x.raw_files.reduce((a, r) => a + r.bytes, 0),
      used: Object.fromEntries(sources.filter(s => s.sources_used[x.source_id]).map(s => [s.source_id, s.sources_used[x.source_id]]))}))};
  const sumKinds = {};
  for (const s of sources) for (const [k, v] of Object.entries(s.by_kind)) for (const l of LABELS) ((sumKinds[k] ||= {real: 0, mixed: 0, synthetic: 0})[l] += v[l]);
  return {
    report: 'Stoopside environment dataset coverage',
    scope: 'Every delivered fixture in fixtures/index.json and its companion Mail seed (the records loaded with env.load_seed and Mail 1.3.0 seeding). Environment coverage window, not a Task history count.',
    generated_by: 'apps/stoopside/scripts/coverage-report.cjs',
    reproduce: 'cd apps/stoopside && node scripts/coverage-report.cjs --check',
    time_zone: ZONE,
    time_zone_note: 'Etc/GMT+5 is the IANA fixed-offset zone for UTC-05:00 with no daylight-saving change, used here as one counting zone so a single global deduplicated count is possible. The groups themselves use America/New_York (Maple St), America/Chicago (Riverside) and America/Los_Angeles (Hillcrest), with daylight saving time; each source\'s count in its own time zone is also given.',
    window: WINDOW,
    label_definitions: require('./provenance-labels.cjs').DEFINITIONS.map(([label, meaning]) => ({label, meaning})),
    provenance: 'Groups, venues and past events are labelled real, mixed or synthetic per record in fixtures/provenance/<fixture>.json, by the definitions below. They are based on real public listings of 2025 and 2026 in one city per fixture (scripts/fixtures/real/listings.json and provenance.json); four events take date, times and size from Cambridge open data (the anchor source below), so they are mixed. Real events are held at their record\'s place under its published name; group names, event titles, description wording and IDs are always made up. Maple St events based on a New York City permit take the permit window as published, which for races and park events often includes set-up and break-down (for example a sunrise run 06:00 to 11:00 and hill repeats 17:00 to 21:00); the times are kept as the record gives them. Members, memberships, RSVPs, posts, sheets, swaps, notifications and Mail are all synthetic: they are private account activity, which no public source has. No real group name, person, post or message is used, and no group here took part in a published event. The fixtures come from deterministic scripts in apps/stoopside/scripts/ (a fixed-seed generator plus hand-written specs); those scripts and their text were written with AI assistance, and no language model runs at generation time. The human read-through of every member and event row is pending. See contribution/dataset.json, generation.parameters.provenance.',
    authoritative_fields: FIELDS.map(([collection, field, meaning]) => ({collection, field, meaning})),
    excluded_fields: EXCLUDED.map(([collection, field, reason]) => ({collection, field, reason})),
    counting_rules: [
      'A timestamp counts as history when it is at or before the fixture clock. Upcoming event starts after the clock are reported as scheduled_after_clock and are not counted as history.',
      'Dates are taken in the counting zone and kept only when they fall in the window; records outside it are counted as out of window.',
      'A timestamp that does not parse is listed under invalid and not counted.',
    ],
    invalid,
    sources,
    real_anchor: anchor,
    real_listings: listings,
    by_kind_all_fixtures: sumKinds,
    global: {records_by_provenance_and_month: globalByLabel, distinct_dates: all.length, earliest: all[0] || null, latest: all.at(-1) || null, months: monthTable(all),
      empty_months: MONTHS.filter(m => !all.some(d => d.startsWith(m)))},
  };
}

function markdown(r) {
  const L = [];
  const short = h => h.slice(0, 12);
  L.push('# Stoopside dataset coverage', '');
  L.push(`Generated by [\`scripts/coverage-report.cjs\`](../scripts/coverage-report.cjs) from the committed fixtures; do not edit by hand. Reproduce with \`${r.reproduce}\` (fails if this file or \`coverage.json\` differs from a fresh run). The full numbers, including per-collection counts, are in [\`coverage.json\`](coverage.json).`, '');
  L.push(`- **Scope:** ${r.scope}`);
  L.push(`- **Window:** ${r.window.from} to ${r.window.to}, inclusive.`);
  L.push(`- **Counting time zone:** \`${r.time_zone}\`. ${r.time_zone_note}`);
  L.push(`- **Provenance:** ${r.provenance}`);
  L.push(`- **Invalid or missing dates:** ${r.invalid.length ? r.invalid.length + ' (listed in coverage.json)' : 'none'}.`, '');
  L.push('## Label definitions', '');
  for (const d of r.label_definitions) L.push(`- **${d.label}:** ${d.meaning}.`);
  L.push('');
  L.push('## Past events in the window', '');
  L.push('Event starts from 2025-01-01 up to each fixture\'s clock (the events a reader of the past sees), as real / mixed / synthetic, with the real share and the real-or-mixed share.', '');
  L.push('| Fixture | Real / mixed / synthetic | Real | Real or mixed |', '| :--- | :--- | ---: | ---: |');
  for (const s of r.sources) {
    const v = s.past_events_in_window, n = v.real + v.mixed + v.synthetic;
    L.push(`| ${s.source_id} | ${v.real} / ${v.mixed} / ${v.synthetic} | ${Math.round(100 * v.real / n)}% | ${Math.round(100 * (v.real + v.mixed) / n)}% |`);
  }
  L.push('');
  L.push('## Which source covers the window', '');
  L.push('Maple St is the full-window source: its history runs from January 2025 to its clock (2027-03-01), so every month of 2025 and 2026 has records. Riverside and Hillcrest are bounded by their clocks by design: each fixture is a snapshot taken at its clock (Riverside 2026-04-20, Hillcrest 2026-11-18), and a fixture has no history after its own clock (a load at an earlier clock is refused). Their months after the clock hold only upcoming events (scheduled, not history) or nothing. For an earlier start, scripts/generate-fixture.cjs --cutoff builds any fixture as it stood at that instant. Together the three sources cover every month of the window; the global row below is the deduplicated union.', '');
  L.push('## Totals', '');
  L.push('| Source | Kind | Clock | Dated records | History in window | Distinct dates | Earliest | Latest | Distinct dates in own time zone | Empty months |');
  L.push('| :--- | :--- | :--- | ---: | ---: | ---: | :--- | :--- | ---: | :--- |');
  for (const s of r.sources) {
    L.push(`| ${s.source_id} | ${s.kind} | ${s.clock} | ${s.dated_records_total} | ${s.history_records_in_window} | ${s.distinct_dates} | ${s.earliest} | ${s.latest} | ${s.distinct_dates_in_group_time_zone.count} (\`${s.distinct_dates_in_group_time_zone.zone}\`) | ${s.empty_months.length ? s.empty_months.join(', ') : 'none'} |`);
  }
  L.push(`| **global (deduplicated)** | synthetic with real and mixed records | | | | **${r.global.distinct_dates}** | ${r.global.earliest} | ${r.global.latest} | | ${r.global.empty_months.length ? r.global.empty_months.join(', ') : 'none'} |`, '');
  L.push('## Distinct history dates by month', '');
  L.push('Scheduled event starts after a fixture\'s clock are shown in brackets and are not part of the history count.', '');
  L.push(`| Month | ${r.sources.map(s => s.source_id).join(' | ')} | global |`);
  L.push(`| :--- | ${r.sources.map(() => '---:').join(' | ')} | ---: |`);
  for (const m of MONTHS) {
    const cells = r.sources.map(s => `${s.months[m]}${s.scheduled_after_clock.months[m] ? ` [${s.scheduled_after_clock.months[m]}]` : ''}`);
    L.push(`| ${m} | ${cells.join(' | ')} | ${r.global.months[m]} |`);
  }
  L.push('');
  const pct = (v, all = v.real + v.mixed + v.synthetic) => all ? Math.round(100 * (v.real + v.mixed) / all) + '%' : '-';
  const rpct = (v, all = v.real + v.mixed + v.synthetic) => all ? Math.round(100 * v.real / all) + '%' : '-';
  const trio = v => `${v.real} / ${v.mixed} / ${v.synthetic}`;
  L.push('## Real share by record kind', '');
  L.push('Records of each kind in each fixture, as real / mixed / synthetic, with the real share and the real-or-mixed share in brackets. Groups, venues and events are labelled one by one in `fixtures/provenance/<fixture>.json` (with the source, the record and what was taken, inferred or made up). The other kinds are synthetic as a whole: they are the members\' own account activity, which no public listing has. The event counts include upcoming events after each clock, which are all synthetic (written for the tasks with pinned IDs).', '');
  L.push(`| Kind | ${r.sources.map(x => x.source_id).join(' | ')} | all fixtures | real | real or mixed |`);
  L.push(`| :--- | ${r.sources.map(() => ':---').join(' | ')} | :--- | ---: | ---: |`);
  for (const k of Object.keys(r.by_kind_all_fixtures)) L.push(`| ${k} | ${r.sources.map(x => `${trio(x.by_kind[k])} (${rpct(x.by_kind[k])}, ${pct(x.by_kind[k])})`).join(' | ')} | ${trio(r.by_kind_all_fixtures[k])} | ${rpct(r.by_kind_all_fixtures[k])} | ${pct(r.by_kind_all_fixtures[k])} |`);
  L.push('');
  L.push('## Events by month and provenance', '');
  L.push('Event starts in the window up to each fixture\'s clock, as real / mixed / synthetic. Upcoming events after a clock are not counted here (they are all synthetic, written for the tasks with pinned IDs). Why each mixed or synthetic event is not real is in its label note.', '');
  L.push(`| Month | ${r.sources.map(x => x.source_id).join(' | ')} | all fixtures |`);
  L.push(`| :--- | ${r.sources.map(() => '---:').join(' | ')} | ---: |`);
  const evTot = Object.fromEntries(LABELS.map(l => [l, Object.fromEntries(MONTHS.map(m => [m, r.sources.reduce((a, x) => a + x.events_by_month[l][m], 0)]))]));
  const evCell = by => m => `${by.real[m]} / ${by.mixed[m]} / ${by.synthetic[m]}`;
  for (const m of MONTHS) L.push(`| ${m} | ${r.sources.map(x => evCell(x.events_by_month)(m)).join(' | ')} | ${evCell(evTot)(m)} |`);
  const evSum = by => LABELS.map(l => MONTHS.reduce((a, m) => a + by[l][m], 0)).join(' / ');
  L.push(`| **total** | ${r.sources.map(x => evSum(x.events_by_month)).join(' | ')} | ${evSum(evTot)} |`, '');
  L.push('## Records by source', '');
  L.push(`Groups, venues and events based on each real source (a record can name more than one). Extract: \`${r.real_listings.file}\` (\`${short(r.real_listings.sha256)}\`); URLs, licences, collection times and the SHA-256 of every raw file: \`${r.real_listings.provenance}\`. The raw files stay outside the repository.`, '');
  L.push('| Source | City | Collected | Licence | Used by (groups / venues / events) |', '| :--- | :--- | :--- | :--- | :--- |');
  for (const x of r.real_listings.sources) {
    const used = Object.entries(x.used).map(([k, v]) => `${k} ${v.groups} / ${v.venues} / ${v.events}`).join('; ') || 'read, not used';
    L.push(`| ${x.source_id} | ${x.city} | ${x.collected_at.slice(0, 10)} | ${x.license.split(/[.(]/)[0].trim()} | ${used} |`);
  }
  const anchorUse = r.sources.map(x => x.sources_used[r.real_anchor.source_id] ? `${x.source_id} 0 / 0 / ${x.sources_used[r.real_anchor.source_id].events}` : null).filter(Boolean).join('; ');
  L.push(`| ${r.real_anchor.source_id} | Cambridge, Massachusetts | ${r.real_anchor.collected_at.slice(0, 10)} | ${r.real_anchor.license} | ${anchorUse} |`, '');
  L.push('## All dated records by month and provenance', '');
  L.push(`Dated history records in the window (not distinct dates), split by provenance. Each cell is synthetic / mixed / real. A real or mixed record is the start of a real or mixed event or the founding date of a real or mixed group; every other dated record is member activity and synthetic. The last column is the real-data anchor itself (\`${r.real_anchor.file}\`, ${r.real_anchor.records} real public event records by event date, ${r.real_anchor.license}, collected ${r.real_anchor.collected_at}); the generator reads it and no fixture loads it as is.`, '');
  L.push(`| Month | ${r.sources.map(s => s.source_id).join(' | ')} | all fixtures | ${r.real_anchor.source_id} (real) |`);
  L.push(`| :--- | ${r.sources.map(() => '---:').join(' | ')} | ---: | ---: |`);
  const cell = by => m => `${by.synthetic.records_by_month[m]} / ${by.mixed.records_by_month[m]} / ${by.real.records_by_month[m]}`;
  const glob = Object.fromEntries(LABELS.map(l => [l, {records_by_month: r.global.records_by_provenance_and_month[l]}]));
  for (const m of MONTHS) L.push(`| ${m} | ${r.sources.map(s => cell(s.provenance)(m)).join(' | ')} | ${cell(glob)(m)} | ${r.real_anchor.records_by_month[m]} |`);
  const tot = by => LABELS.map(l => by[l].records).reverse().join(' / ');
  const gtot = LABELS.map(l => MONTHS.reduce((a, m) => a + r.global.records_by_provenance_and_month[l][m], 0)).reverse().join(' / ');
  L.push(`| **total** | ${r.sources.map(s => tot(s.provenance)).join(' | ')} | ${gtot} | ${r.real_anchor.records} |`, '');
  L.push('Which record is real or mixed, its source and what it takes from it: ' + r.sources.map(x => `\`${x.labels.file}\``).join(', ') + '.', '');
  L.push('## Gaps and reasons', '');
  for (const s of r.sources) {
    const span = s.empty_months.length === 1 ? s.empty_months[0] : `${s.empty_months[0]} to ${s.empty_months.at(-1)} (${s.empty_months.length} months)`;
    const gap = s.empty_months.length ? `no history in ${span}, because the fixture's clock is ${s.clock.slice(0, 10)} and a fixture has no history after its clock` : 'no empty month';
    const thin = Object.entries(s.months).filter(([m, n]) => n > 0 && n < 8).map(([m, n]) => `${m} (${n})`);
    L.push(`- **${s.source_id}:** ${gap}.${thin.length ? ` Months with fewer than 8 distinct dates: ${thin.join(', ')}.` : ''} Scheduled after the clock: ${s.scheduled_after_clock.records} event starts on ${s.scheduled_after_clock.distinct_dates} dates in the window. Scenario: ${s.scenario_events.count} staged events (${s.scenario_events.in_window} in the window, ${s.scenario_events.first} to ${s.scenario_events.last}), applied by Infra and not counted.`);
  }
  L.push('');
  L.push('## Authoritative date fields', '');
  L.push('| Collection | Field | Represents |', '| :--- | :--- | :--- |');
  for (const f of r.authoritative_fields) L.push(`| ${f.collection} | \`${f.field}\` | ${f.meaning} |`);
  L.push('', '**Excluded fields**', '', '| Collection | Field | Reason |', '| :--- | :--- | :--- |');
  for (const f of r.excluded_fields) L.push(`| ${f.collection} | \`${f.field}\` | ${f.reason} |`);
  L.push('', '**Counting rules**', '');
  for (const x of r.counting_rules) L.push(`- ${x}`);
  L.push('', '## Source files', '');
  L.push('| Source | Seed | Binding | Mail seed | Scenario |', '| :--- | :--- | :--- | :--- | :--- |');
  for (const s of r.sources) {
    const f = s.files;
    L.push(`| ${s.source_id} | \`${f.seed}\` \`${short(f.seed_sha256)}\` | \`${f.binding}\` \`${short(f.binding_sha256)}\` | \`${f.mail_seed}\` \`${short(f.mail_seed_sha256)}\` | \`${f.scenario}\` \`${short(f.scenario_sha256)}\` |`);
  }
  L.push(`| ${r.real_anchor.source_id} (anchor input) | \`${r.real_anchor.file}\` \`${short(r.real_anchor.sha256)}\` | | | |`);
  L.push(`| real listings (input) | \`${r.real_listings.file}\` \`${short(r.real_listings.sha256)}\` | | | |`);
  for (const x of r.sources) L.push(`| ${x.source_id} labels | \`${x.labels.file}\` \`${short(x.labels.sha256)}\` | | | |`);
  L.push('', 'Full SHA-256 values are in `coverage.json` and `contribution/dataset.json`.', '');
  L.push('## Representative content and loading', '');
  L.push('- Loading: `tests/replay-checks.cjs` loads each fixture through Infra `env.load_seed` under real Core and each companion Mail seed into Mail 1.3.0, then reads them back with `mail.get`. `tests/fixtures.test.cjs` reads every reachable object of every fixture through the Agent tools.');
  L.push('- Representative records: Maple St `r-0125` (Dana\'s RSVP to the Pi Day bake sale, 2026-03-07, guests 1, children 2) and `p-0305`; Riverside soccer families RSVP of 2025-05-08; Hillcrest library friends RSVP of 2025-11-28. See the App README, section Data.');
  L.push('');
  return L.join('\n');
}

function main() {
  const r = build();
  const json = JSON.stringify(r, null, 2) + '\n', md = markdown(r);
  const dir = path.join(app, 'evidence');
  if (process.argv.includes('--stdout')) { process.stdout.write(json); return; }
  if (process.argv.includes('--check')) {
    const same = f => fs.existsSync(path.join(dir, f)) && fs.readFileSync(path.join(dir, f), 'utf8') === (f.endsWith('.json') ? json : md);
    const stale = ['coverage.json', 'coverage.md'].filter(f => !same(f));
    if (stale.length) { console.error('Out of date: ' + stale.map(f => 'evidence/' + f).join(', ') + '. Run node scripts/coverage-report.cjs.'); process.exitCode = 1; return; }
    console.log(`coverage report up to date: global ${r.global.distinct_dates} distinct dates; ` + r.sources.map(s => `${s.source_id} ${s.distinct_dates}`).join(', '));
    return;
  }
  fs.mkdirSync(dir, {recursive: true});
  fs.writeFileSync(path.join(dir, 'coverage.json'), json);
  fs.writeFileSync(path.join(dir, 'coverage.md'), md);
  console.log(`wrote evidence/coverage.json and evidence/coverage.md: global ${r.global.distinct_dates} distinct dates; ` + r.sources.map(s => `${s.source_id} ${s.distinct_dates}`).join(', '));
}

if (require.main === module) main();
module.exports = {build, markdown, ZONE, WINDOW};
