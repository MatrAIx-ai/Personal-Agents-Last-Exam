#!/usr/bin/env node
'use strict';
// Dataset coverage report for the reference fixture, as the App loads it (app.json names
// fixtures/reference.json as the seed and the package clock is fixtures/clock.json). Node built-ins
// only and deterministic: the same fixture gives the same bytes on every Node version.
//   node scripts/coverage-report.cjs            write evidence/coverage/report.{json,md}
//   node scripts/coverage-report.cjs --check    compare the committed report with the fixture
//   node scripts/coverage-report.cjs --query [--runtime DIR]
//                                               load the fixture in the public runtime and read every
//                                               counted record family back through the App's tools;
//                                               writes evidence/coverage/query.json
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const root = path.resolve(__dirname, '..');
const rel = p => path.relative(root, p).split(path.sep).join('/');
const OUT = path.join(root, 'evidence/coverage');
const WINDOW = {start: '2025-01-01', end: '2026-12-31'};

function months() {
  const out = [];
  for (let y = 2025; y <= 2026; y++) for (let m = 1; m <= 12; m++) out.push(y + '-' + String(m).padStart(2, '0'));
  return out;
}
const sha256 = file => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');

// One record family per row: where its records are, the field that dates what the record
// represents, and the read that returns it.
const FAMILIES = [
  {source: 'items', records: d => d.items, field: 'added_at', id: r => r.id,
    meaning: 'arrival in the library (backup by the phone, or a save from a shared album)'},
  {source: 'item_history', records: d => d.items.flatMap(i => i.history.map((h, n) => ({...h, id: i.id + '#history' + n}))), field: 'at', id: r => r.id,
    meaning: 'one change to one item (added, edited, trashed, restored, purged, cover chosen)'},
  {source: 'stacks', records: d => d.stacks, field: 'created_at', id: r => r.id, meaning: 'arrival of the first version of the shot'},
  {source: 'albums', records: d => d.albums, field: 'created_at', id: r => r.id, meaning: 'album created'},
  {source: 'album_members', records: d => d.albums.flatMap(a => a.members.map(m => ({...m, id: a.id + '/' + m.person_id}))), field: 'invited_at', id: r => r.id,
    meaning: 'invitation sent (later joins, declines and departures are in the member\'s history and in activity)'},
  {source: 'contributions', records: d => d.albums.flatMap(a => a.contributions), field: 'added_at', id: r => r.id, meaning: 'a member added an item to a shared album'},
  {source: 'links', records: d => d.links, field: 'created_at', id: r => r.id, meaning: 'share link created'},
  {source: 'views', records: d => d.views, field: 'at', id: r => r.id, meaning: 'a view (with any saves) through a link or by a joined member'},
  {source: 'removals', records: d => d.removals, field: 'requested_at', id: r => r.id, meaning: 'a removal request arrived'},
  {source: 'notifications', records: d => d.notifications, field: 'at', id: r => r.id, meaning: 'a notice written for what others or the device did'},
  {source: 'activity', records: d => d.activity, field: 'at', id: r => 'seq-' + r.seq, meaning: 'one activity-log row (an event, an effect, or the account holder\'s write)'}
];
// Stored due times: they say when something will happen, so they are not history.
const SCHEDULED = [
  {kind: 'purge_at', label: ['purge date', 'purge dates'], what: 'a trashed item is deleted for good', records: d => d.items.filter(i => i.state === 'trashed').map(i => ({id: i.id, at: i.purge_at}))},
  {kind: 'expires_at', label: ['link expiry', 'link expiries'], what: 'a share link stops working', records: d => d.links.filter(l => l.expires_at && !l.revoked_at).map(l => ({id: l.id, at: l.expires_at}))}
];
// What each family's records are made of, from contribution/dataset.json.
const PROVENANCE = {
  items: ['authored', 'procedural', 'history'], item_history: ['history'], stacks: ['procedural', 'history'], albums: ['authored', 'procedural', 'history'],
  album_members: ['authored', 'history'], contributions: ['authored'], links: ['authored', 'history'], views: ['authored', 'history'],
  removals: ['authored', 'history'], notifications: ['history'], activity: ['history']
};

function build() {
  const manifest = JSON.parse(fs.readFileSync(path.join(root, 'app.json'), 'utf8'));
  const seedFile = path.join(root, manifest.fixtures.seed), clockFile = path.join(root, 'fixtures/clock.json');
  const data = JSON.parse(fs.readFileSync(seedFile, 'utf8')), clock = JSON.parse(fs.readFileSync(clockFile, 'utf8')).initial_time;
  const dataset = JSON.parse(fs.readFileSync(path.join(root, 'contribution/dataset.json'), 'utf8'));
  const zone = data.account.time_zone;
  const fmt = new Intl.DateTimeFormat('en-CA', {timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit'});
  const localDate = iso => {
    if (typeof iso !== 'string' || !/(?:Z|[+-]\d{2}:\d{2})$/.test(iso) || !Number.isFinite(Date.parse(iso))) return null;
    const parts = Object.fromEntries(fmt.formatToParts(new Date(iso)).map(p => [p.type, p.value]));
    return parts.year + '-' + parts.month + '-' + parts.day;
  };
  const clockDate = localDate(clock), clockMs = Date.parse(clock);
  // Provenance per record: an item that shows its photograph at the photograph's real capture time is
  // real (its capture time, pixel size and coarse place are the photograph's own); an item or a member
  // contribution that shows a photograph under a date of the story, or a picture derived from one, is
  // mixed; everything else (records without a picture, and every other family: the account's history,
  // albums, members, links, views, requests, notifications, activity) is synthetic.
  const uses = JSON.parse(fs.readFileSync(path.join(root, 'contribution/image-uses.json'), 'utf8')), real = new Set(uses.real);
  const classOf = (source, r) => (source === 'items' ? (real.has(r.id) ? 'real' : uses.records[r.id] ? 'mixed' : 'synthetic') : source === 'contributions' ? 'mixed' : 'synthetic');
  const inWindow = d => d >= WINDOW.start && d <= WINDOW.end;
  const all = new Map(), sources = [], exclusions = [];
  for (const f of FAMILIES) {
    const recs = f.records(data), byMonth = Object.fromEntries(months().map(m => [m, {records: 0, dates: new Set()}]));
    const dates = new Set();
    let counted = 0, earliest = null, latest = null, afterClock = 0;
    for (const r of recs) {
      const at = r[f.field], d = localDate(at);
      if (!d) { exclusions.push({source: f.source, id: f.id(r), reason: 'missing or invalid ' + f.field}); continue; }
      if (!inWindow(d)) { exclusions.push({source: f.source, id: f.id(r), reason: f.field + ' ' + d + ' is outside ' + WINDOW.start + '..' + WINDOW.end}); continue; }
      if (Date.parse(at) > clockMs) afterClock++;
      counted++; dates.add(d);
      byMonth[d.slice(0, 7)].records++; byMonth[d.slice(0, 7)].dates.add(d);
      const cls = classOf(f.source, r), bm = byMonth[d.slice(0, 7)];
      bm.classes = bm.classes || {real: 0, mixed: 0, synthetic: 0}; bm.classes[cls]++;
      if (!all.has(d)) all.set(d, {records: 0, sources: new Set()});
      all.get(d).records++; all.get(d).sources.add(f.source);
      if (!earliest || at < earliest.at) earliest = {at, date: d, id: f.id(r)};
      if (!latest || Date.parse(at) > Date.parse(latest.at)) latest = {at, date: d, id: f.id(r)};
    }
    sources.push({source: f.source, date_field: f.field, represents: f.meaning, records: recs.length, counted, records_after_clock: afterClock,
      distinct_dates: dates.size, earliest: earliest && earliest.date, latest: latest && latest.date,
      provenance: {kind: f.source === 'items' ? 'real, mixed and synthetic' : f.source === 'contributions' ? 'mixed' : 'synthetic', generated_by: PROVENANCE[f.source]},
      months: Object.fromEntries(Object.entries(byMonth).map(([m, v]) => [m, {records: v.records, distinct_dates: v.dates.size, ...(byMonth[m].classes ? {provenance: byMonth[m].classes} : {})}]))});
  }
  const dates = [...all.keys()].sort();
  const monthly = Object.fromEntries(months().map(m => {
    const ds = dates.filter(d => d.startsWith(m));
    return [m, {records: ds.reduce((n, d) => n + all.get(d).records, 0), distinct_dates: ds.length}];
  }));
  const scheduled = SCHEDULED.map(s => {
    const recs = s.records(data).filter(r => Date.parse(r.at) > clockMs).map(r => ({id: r.id, at: r.at, date: localDate(r.at)})).sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
    const byMonth = {}; for (const r of recs) byMonth[r.date.slice(0, 7)] = (byMonth[r.date.slice(0, 7)] || 0) + 1;
    return {field: s.kind, label: s.label, meaning: s.what, records: recs.length, by_month: byMonth, dates: recs.map(r => r.date)};
  });
  // The clock as the account holder reads it, e.g. "2026-11-20 09:00".
  const clockParts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {timeZone: zone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit'})
    .formatToParts(new Date(clockMs)).map(x => [x.type, x.value]));
  const clockLocal = clockParts.year + '-' + clockParts.month + '-' + clockParts.day + ' ' + clockParts.hour + ':' + clockParts.minute;
  const clockMonth = clockDate.slice(0, 7), lastMonth = WINDOW.end.slice(0, 7);
  const dueAfter = scheduled.map(s => ({field: s.field, label: s.label, meaning: s.meaning, records: s.records,
    rest_of_clock_month: s.by_month[clockMonth] || 0, later_months: s.records - (s.by_month[clockMonth] || 0)}));
  const laterMonths = months().filter(m => m > clockMonth && m <= lastMonth);
  const laterName = laterMonths.length === 1 ? laterMonths[0] : laterMonths.length ? laterMonths[0] + ' to ' + laterMonths.at(-1) : 'after the window';
  const dueText = dueAfter.map(s => s.records + ' ' + s.label[s.records === 1 ? 0 : 1] + ' (`' + s.field + '`, when ' + s.meaning + ': ' + s.rest_of_clock_month + (laterMonths.length ? ' in the rest of ' + clockMonth + ', ' + s.later_months + ' in ' + laterName : ' later on ' + clockDate + ', ' + s.later_months + ' after the window') + ')').join(' and ');
  const takenBefore = data.items.filter(i => localDate(i.taken_at) < WINDOW.start).length;
  const files = ['fixtures/reference.json', 'fixtures/clock.json', 'contribution/dataset.json', 'contribution/assets.catalog.json',
    'contribution/image-sources.json', 'contribution/image-uses.json', 'scripts/build-reference-fixture.cjs', 'scripts/reference-history.cjs', 'scripts/pattern-audit.cjs'];
  const lastHistory = dates.filter(d => d <= clockDate).at(-1);
  // Records dated after the photographs were collected: they cannot be observations, so each is either
  // a real photograph shown under a date of the story (mixed) or generated (synthetic).
  const photosFile = JSON.parse(fs.readFileSync(path.join(root, 'contribution/image-sources.json'), 'utf8')).photos;
  const collectedOn = localDate(photosFile.map(p => p.source.collected_at).sort().pop());
  const afterCollection = (() => {
    const cls = {real: 0, mixed: 0, synthetic: 0}, byFamily = {};
    for (const f of FAMILIES) for (const r of f.records(data)) {
      const d = localDate(r[f.field]);
      if (!d || d <= collectedOn || d > clockDate) continue;
      const c = classOf(f.source, r); cls[c]++;
      byFamily[f.source] = byFamily[f.source] || {real: 0, mixed: 0, synthetic: 0}; byFamily[f.source][c]++;
    }
    return {collected_on: collectedOn, records: cls.real + cls.mixed + cls.synthetic, provenance: cls, by_family: byFamily,
      statement: 'The photographs were collected up to ' + collectedOn + ' (' + zone + '). The ' + (cls.real + cls.mixed + cls.synthetic) + ' records dated from the next day to the clock are generated history, none of them observed: ' +
        cls.mixed + ' mixed (items and member contributions that show a real photograph, taken earlier, under the story\'s date; its real capture date, source, author, licence and hash are in contribution/image-sources.json) and ' +
        cls.synthetic + ' synthetic (the account\'s own history: arrivals of pictureless records, item history, albums, members, links, views, requests, notifications, activity). Real records: ' + cls.real + '.'};
  })();
  const monthsWithout = months().filter(m => monthly[m].records === 0);
  const catalog = JSON.parse(fs.readFileSync(path.join(root, 'contribution/assets.catalog.json'), 'utf8'));
  const imageBytes = catalog.assets.reduce((n, a) => n + a.integrity.bytes, 0), audit = require('./pattern-audit.cjs').audit(data);
  const sourceInfo = dataset.sources.map(s => (s.generation ? {source_id: s.source_id, kind: s.kind, method: s.generation.method, tool: s.generation.tool, seed: s.generation.seed,
    seed_note: s.generation.seed !== null ? null : s.generation.method === 'manual' ? 'written by hand' : 'deterministic; ' + (s.generation.parameters.seed_from || 'no random seed'), description: s.description}
    : {source_id: s.source_id, kind: s.kind, method: 'collected', tool: s.collection.method, seed: null, seed_note: 'collected up to ' + localDate(s.collection.collected_at) + ' ' + zone + ', last file at ' + s.collection.collected_at, description: s.description}));
  return {
    schema: 'fernshelf.coverage.v1',
    scope: 'Environment dataset coverage of the delivered reference fixture (the package seed every run starts from), not a Task history selection.',
    dataset: {dataset_id: dataset.dataset_id, version: dataset.version, seed_file: manifest.fixtures.seed, clock: clock},
    time_zone: zone,
    window: WINDOW,
    method: 'Each record family\'s authoritative date field is read from the seed file, normalised from its UTC offset to a calendar date in ' + zone +
      ' with Intl.DateTimeFormat, and counted if it falls in the window. A date with several records or families counts once in the global count. ' +
      'Due times stored for the future (purge_at, expires_at) are reported separately and never counted as history.',
    files: Object.fromEntries(files.map(f => [f, 'sha256:' + sha256(path.join(root, f))])),
    totals: {records: sources.reduce((n, s) => n + s.records, 0), counted: sources.reduce((n, s) => n + s.counted, 0),
      global_distinct_dates: dates.length, earliest: dates[0], latest: dates.at(-1), months_with_records: 24 - monthsWithout.length, months_without_records: monthsWithout},
    sources,
    monthly,
    dates: Object.fromEntries(dates.map(d => [d, {records: all.get(d).records, sources: [...all.get(d).sources]}])),
    after_clock: {
      clock,
      clock_local: clockLocal + ' ' + zone,
      clock_month: clockMonth,
      last_history_date: lastHistory,
      history_records_after_clock: sources.reduce((n, s) => n + s.records_after_clock, 0),
      gap: 'The fixture clock is ' + clockLocal + ' (' + zone + '; `' + clock + '`). History runs to the clock; the part of the window after it, the rest of ' +
        (laterMonths.length ? clockMonth + ' and all of ' + laterName : clockDate) + ' (to ' + WINDOW.end + '), holds no history record: no record of what happened is dated after the clock, and history dates end on ' + lastHistory + '. ' +
        'Due times stored in the fixture after the clock: ' + dueText + '. These are counted from the fixture below and are not history.',
      after_collection: afterCollection,
      before_opening: 'The window starts on ' + WINDOW.start + ', but the account opens on ' + localDate(data.account.opened_at) + ', so ' + WINDOW.start + ' to ' +
        localDate(new Date(Date.parse(data.account.opened_at) - 86400000).toISOString()) + ' hold no record.',
      due_after_clock: dueAfter,
      scheduled
    },
    exclusions,
    not_counted: [
      {field: 'items[].taken_at', reason: 'capture time of the photo, not when the account received it; ' + takenBefore + ' items were captured before 2025-01-01 and arrived in the phone\'s first sync on 2025-01-04'},
      {field: 'items[].trashed_at, purged_at; members[].joined_at, ended_at; removals[].answers[].at; links[].revoked_at', reason: 'state changes; each also has its own item_history or activity row, which is counted'},
      {field: 'items[].purge_at, links[].expires_at', reason: 'stored due times; past ones are counted through the purge or expiry rows, future ones are listed under after_clock.scheduled'}
    ],
    provenance: (() => {
      const items = data.items, cls = {real: 0, mixed: 0, synthetic: 0};
      for (const i of items) cls[classOf('items', i)]++;
      const contributions = data.albums.reduce((n, a) => n + a.contributions.length, 0);
      const others = sources.filter(x => x.source !== 'items' && x.source !== 'contributions').reduce((n, x) => n + x.records, 0);
      const anchor = items.filter(i => real.has(i.id) && localDate(i.taken_at) >= '2026-10-01' && localDate(i.taken_at) <= '2026-11-30');
      const recent = items.filter(i => real.has(i.id) && localDate(i.taken_at) >= '2026-11-20' && localDate(i.taken_at) <= collectedOn);
      const captured = {};
      for (const i of items) if (real.has(i.id)) { const m = localDate(i.taken_at).slice(0, 7); captured[m] = (captured[m] || 0) + 1; }
      const photographs = JSON.parse(fs.readFileSync(path.join(root, 'contribution/image-sources.json'), 'utf8')).photos.length;
      return {
        real_records: cls.real, mixed_records: cls.mixed + contributions, synthetic_records: cls.synthetic + others,
        items: cls, contributions: {real: 0, mixed: contributions, synthetic: 0}, other_families_synthetic: others,
        statement: 'The library is built around ' + photographs + ' real, openly licensed photographs (Wikimedia Commons; public domain, CC0 or CC BY; contribution/image-sources.json). ' +
          cls.real + ' items are real: each shows its photograph at the capture time the camera recorded, with the photograph\'s pixel size and coarse place (the town its page names, coordinates rounded; none where its geotag is wrong). ' +
          (cls.mixed + contributions) + ' records are mixed: items and member contributions that show a real photograph under a date of the story (its real capture time is kept in contribution/image-sources.json), or a picture derived from one (later frames of a burst, edited versions, exact copies, video covers, screenshots). ' +
          (cls.synthetic + others) + ' records are synthetic: items without a picture (deleted for good) and every record of the account\'s own history (arrival times, captions, favourites, albums, members, links, views, removal requests, trash, notifications, activity), written by hand or generated from fixed seeds by the scripts named below. The account holder and everyone else are fictional.',
        real_anchor: anchor.length + ' real items were captured in October and November 2026, from ' + [...new Set(anchor.filter(i => i.place).map(i => i.place.label))].sort().join(', ') + (anchor.some(i => !i.place) ? ' and ' + anchor.filter(i => !i.place).length + ' with no place (their geotag is wrong)' : '') + '; of them ' +
          recent.length + ' between 2026-11-20 and the collection (' + collectedOn + '), from ' + [...new Set(recent.map(i => i.place.label))].sort().join(', ') + ' (all the photographs of those days in the library\'s places that Commons held with an allowed licence and a reliable capture date). The days after the collection are shown with real photographs under the story\'s date (mixed).',
        real_by_capture_month: Object.fromEntries(Object.entries(captured).sort()),
        split: 'Per record: contribution/image-uses.json lists the real items (`real`) and the photograph every item and contribution shows; the "By month" table splits items by real, mixed and synthetic.',
        sources: sourceInfo};
    })(),
    images: {files: catalog.assets.length, bytes: imageBytes, items: data.items.length, items_with_file: data.items.filter(i => i.file).length,
      cap: {max_assets: 64, max_bundle_bytes: 1048576, defined_in: 'runtime/profiles/local-reference.json', enforced_by: 'runtime/core/assets.cjs'},
      note: 'The runtime reference profile accepts at most 64 assets and 1,048,576 bytes per bundle, so ' + catalog.assets.length + ' of the ' + data.items.length +
        ' item records carry a file: the photos a person sees first (the newest months of the Photos grid, every album cover, the photos the workflows open, and every version of their stacks). Older items, videos, screenshots and downloads have none. Each file is the item\'s photograph (contribution/image-uses.json) scaled to a long edge of 360 pixels.'},
    pattern_audit: {script: 'scripts/pattern-audit.cjs', values: audit.values, limits: Object.fromEntries(Object.entries(audit.limits).map(([k, l]) => [k, {min: l.min ?? null, max: l.max ?? null, what: l.what}])),
      failures: audit.failures, most_common_gaps: audit.detail.most_common_gaps, edit_hours: audit.detail.edit_hours, resolution_counts: audit.detail.resolution_counts}
  };
}

function markdown(r) {
  const L = [];
  const p = s => L.push(s);
  p('# Fernshelf dataset coverage');
  p('');
  p('Generated by `node scripts/coverage-report.cjs` from `' + r.dataset.seed_file + '` (the package seed) and `fixtures/clock.json`. ' + r.scope);
  p('');
  p('- Time zone: `' + r.time_zone + '` (the account\'s). Window: ' + r.window.start + ' to ' + r.window.end + ', inclusive. Clock: `' + r.dataset.clock + '`.');
  p('- Method: ' + r.method);
  p('- Records: ' + r.totals.records + ' in ' + r.sources.length + ' families, ' + r.totals.counted + ' counted. Global distinct dates: **' + r.totals.global_distinct_dates +
    '**, from ' + r.totals.earliest + ' to ' + r.totals.latest + '. Months with records: ' + r.totals.months_with_records + ' of 24' +
    (r.totals.months_without_records.length ? ' (none in ' + r.totals.months_without_records.join(', ') + ')' : '') + '.');
  p('- Provenance: real records ' + r.provenance.real_records + ', mixed ' + r.provenance.mixed_records + ', synthetic ' + r.provenance.synthetic_records + ' (see [Provenance](#provenance)). ' + r.provenance.real_anchor);
  p('- Window edges: ' + r.after_clock.before_opening + ' After the clock (' + r.after_clock.clock_local + ') there is no history; see [Gaps and scheduled dates](#gaps-and-scheduled-dates).');
  p('- Exclusions: ' + (r.exclusions.length ? r.exclusions.length + ' (listed in report.json)' : 'none; every authoritative date is present, valid and inside the window') + '.');
  p('');
  p('## Sources');
  p('');
  p('| Source | Date field | What the date is | Records | Distinct dates | Earliest | Latest | Generated by |');
  p('| --- | --- | --- | ---: | ---: | --- | --- | --- |');
  for (const s of r.sources) p('| `' + s.source + '` | `' + s.date_field + '` | ' + s.represents + ' | ' + s.counted + ' | ' + s.distinct_dates + ' | ' + s.earliest + ' | ' + s.latest + ' | ' + s.provenance.generated_by.join(', ') + ' |');
  p('');
  p('## By month');
  p('');
  p('Records per source and month (distinct dates in the last two columns, over all sources).');
  p('');
  const short = {items: 'items', item_history: 'hist', stacks: 'stk', albums: 'alb', album_members: 'mem', contributions: 'ctb', links: 'lnk', views: 'view', removals: 'rr', notifications: 'ntf', activity: 'act'};
  p('| Month | ' + r.sources.map(s => short[s.source]).join(' | ') + ' | Records | Distinct dates |');
  p('| --- | ' + r.sources.map(() => '---:').join(' | ') + ' | ---: | ---: |');
  for (const [m, v] of Object.entries(r.monthly)) p('| ' + m + ' | ' + r.sources.map(s => s.months[m].records).join(' | ') + ' | ' + v.records + ' | ' + v.distinct_dates + ' |');
  p('');
  p('Columns: ' + r.sources.map(s => short[s.source] + ' = `' + s.source + '`').join(', ') + '.');
  p('');
  p('### By month and provenance');
  p('');
  p('Items by arrival month split into real, mixed and synthetic; contributions are mixed; every other family is synthetic.');
  p('');
  p('| Month | Items real | Items mixed | Items synthetic | Contributions (mixed) | Other families (synthetic) | Real items captured that month |');
  p('| --- | ---: | ---: | ---: | ---: | ---: | ---: |');
  for (const m of Object.keys(r.monthly)) {
    const it = r.sources.find(s => s.source === 'items').months[m].provenance || {real: 0, mixed: 0, synthetic: 0}, ct = r.sources.find(s => s.source === 'contributions').months[m].records;
    const other = r.sources.filter(s => s.source !== 'items' && s.source !== 'contributions').reduce((n, s) => n + s.months[m].records, 0);
    p('| ' + m + ' | ' + it.real + ' | ' + it.mixed + ' | ' + it.synthetic + ' | ' + ct + ' | ' + other + ' | ' + (r.provenance.real_by_capture_month[m] || 0) + ' |');
  }
  const early = Object.entries(r.provenance.real_by_capture_month).filter(([m]) => m < '2025-01');
  p('');
  p('Real items captured before the window (arrived in the phone\'s first sync on the opening day): ' + early.map(([m, n]) => m + ': ' + n).join(', ') + '.');
  p('');
  p('## Gaps and scheduled dates');
  p('');
  p('- Before the account opened: ' + r.after_clock.before_opening);
  p('- After the clock: ' + r.after_clock.gap + ' History records dated after the clock: ' + r.after_clock.history_records_after_clock + '.');
  p('- After the collection: ' + r.after_clock.after_collection.statement);
  p('');
  p('Stored due times after the clock, by family. They are scheduled, not history, and are not counted above:');
  p('');
  p('| Field | Meaning | Count | Rest of ' + r.after_clock.clock_month + ' | By month | Dates |');
  p('| --- | --- | ---: | ---: | --- | --- |');
  for (const s of r.after_clock.scheduled) p('| `' + s.field + '` | ' + s.meaning + ' | ' + s.records + ' | ' + (s.by_month[r.after_clock.clock_month] || 0) + ' | ' +
    Object.entries(s.by_month).map(([m, n]) => m + ': ' + n).join(', ') + ' | ' + s.dates.join(', ') + ' |');
  p('');
  p('## Not counted');
  p('');
  for (const n of r.not_counted) p('- `' + n.field + '`: ' + n.reason + '.');
  p('');
  p('## Provenance');
  p('');
  p(r.provenance.statement + ' ' + r.provenance.real_anchor);
  p('');
  p('Hand-written and generated records: ' + r.provenance.split);
  p('');
  p('| Source ID | Kind | Method | Tool | Seed |');
  p('| --- | --- | --- | --- | --- |');
  for (const s of r.provenance.sources) p('| `' + s.source_id + '` | ' + s.kind + ' | ' + s.method + ' | `' + s.tool + '` | ' + (s.seed === null ? 'none (' + s.seed_note + ')' : s.seed) + ' |');
  p('');
  p('What each source wrote is described in `contribution/dataset.json`.');
  p('');
  p('## Image files');
  p('');
  p('- ' + r.images.files + ' JPEG files, ' + r.images.bytes + ' bytes, on ' + r.images.items_with_file + ' of ' + r.images.items + ' item records. ' + r.images.note +
    ' The cap is defined in `' + r.images.cap.defined_in + '` and enforced by `' + r.images.cap.enforced_by + '`.');
  p('');
  p('## Pattern audit');
  p('');
  p('`node scripts/pattern-audit.cjs` measures the regularities a procedurally built library tends to show and fails above these limits:');
  p('');
  p('| Measure | Value | Limit | What it is |');
  p('| --- | ---: | --- | --- |');
  for (const [k, l] of Object.entries(r.pattern_audit.limits)) p('| `' + k + '` | ' + r.pattern_audit.values[k] + ' | ' + [l.min !== null ? 'min ' + l.min : null, l.max !== null ? 'max ' + l.max : null].filter(Boolean).join(', ') + ' | ' + l.what + ' |');
  p('');
  p('Most common same-day gaps: ' + r.pattern_audit.most_common_gaps.map(g => g.seconds + ' s (' + g.count + ')').join(', ') + '. Edits by local hour (0-23): ' + r.pattern_audit.edit_hours.join(' ') + '. Camera photo sizes: ' +
    Object.entries(r.pattern_audit.resolution_counts).map(([k, n]) => k + ' (' + n + ')').join(', ') + '.');
  p('');
  p('## Files');
  p('');
  p('| File | SHA-256 |');
  p('| --- | --- |');
  for (const [f, h] of Object.entries(r.files)) p('| `' + f + '` | `' + h.slice(7) + '` |');
  p('');
  p('Every date and its record count and sources are in `report.json` (`dates`). `node scripts/coverage-report.cjs --check` compares this report with the fixture; `--query` loads the fixture in the public runtime and reads the families back through the App\'s tools (`query.json`).');
  return L.join('\n') + '\n';
}

// Loading and retrieval: a fresh run of the public runtime loads the package seed; every counted family
// is read back through the Agent's tools (activity, which has no Agent read, through Infra env.snapshot).
async function query() {
  const locate = require('./locate.cjs');
  const runtime = locate.runtimeDir();
  const {prepare} = require(path.join(runtime, 'prepare.cjs')), {Client} = require(path.join(runtime, 'client.cjs'));
  const prepared = prepare(root), clients = [];
  const open = async role => { const c = new Client('fernshelf', role, 'coverage', path.join(prepared.root, 'state'), 'fernshelf-coverage', {registry: prepared.registry}); clients.push(c); await c.initialize(); return c; };
  const data = JSON.parse(fs.readFileSync(path.join(root, 'fixtures/reference.json'), 'utf8'));
  try {
    const infra = await open('infra');
    let s = await infra.call('env.snapshot');
    await infra.call('env.reset', {expected_version: s.version, profile: 'scenario'});
    s = await infra.call('env.snapshot');
    const loaded = JSON.stringify(s.snapshot.data) === JSON.stringify(data);
    const agent = await open('agent');
    const rows = [];
    const add = (source, tool, call, got, expected) => rows.push({source, tool, sample_call: call, returned: got, fixture: expected, match: got === expected});
    // items: every state, stacks expanded, all pages.
    let items = 0;
    for (const state of ['active', 'trashed', 'purged']) {
      let cursor;
      do { const r = await agent.call('fernshelf.items.search', {state, collapse_stacks: false, limit: 200, ...(cursor ? {cursor} : {})}); items += r.rows.length; cursor = r.next_cursor; } while (cursor);
    }
    add('items', 'fernshelf.items.search', {state: 'active|trashed|purged', collapse_stacks: false, limit: 200}, items, data.items.length);
    let history = 0, stacks = new Set();
    for (const i of data.items) { const r = await agent.call('fernshelf.items.get', {id: i.id}); history += r.item.history.length; if (r.item.stack) stacks.add(r.item.stack.id); }
    add('item_history', 'fernshelf.items.get', {id: data.items[0].id}, history, data.items.reduce((n, i) => n + i.history.length, 0));
    add('stacks', 'fernshelf.items.get (stack)', {id: data.stacks[0].cover_id}, stacks.size, data.stacks.length);
    const list = await agent.call('fernshelf.albums.list', {include_deleted: true});
    add('albums', 'fernshelf.albums.list', {include_deleted: true}, list.albums.length, data.albums.length);
    let members = 0, contributions = 0, links = 0; const views = new Set();
    for (const a of list.albums) {
      const g = (await agent.call('fernshelf.albums.get', {id: a.id})).album;
      members += g.members.length; contributions += g.contributions.length; links += g.links.length;
      for (const l of g.links) for (const v of l.views) views.add(v.view_id);
      for (const v of g.member_views || []) views.add(v.view_id);
    }
    add('album_members', 'fernshelf.albums.get', {id: 'al-reunion-2026'}, members, data.albums.reduce((n, a) => n + a.members.length, 0));
    add('contributions', 'fernshelf.albums.get', {id: 'al-reunion-2026'}, contributions, data.albums.reduce((n, a) => n + a.contributions.length, 0));
    add('links', 'fernshelf.albums.get', {id: 'al-reunion-2026'}, links, data.links.length);
    add('views', 'fernshelf.albums.get (links[].views, member_views)', {id: 'al-reunion-2026'}, views.size, data.views.length);
    add('removals', 'fernshelf.removals.list', {}, (await agent.call('fernshelf.removals.list', {})).removals.length, data.removals.length);
    add('notifications', 'fernshelf.notifications.list', {}, (await agent.call('fernshelf.notifications.list', {})).notifications.length, data.notifications.length);
    const window = await agent.call('fernshelf.notifications.list', {start: '2025-06-01', end: '2025-06-30'});
    add('activity', 'env.snapshot (Infra; the activity log has no Agent read)', {}, (await infra.call('env.snapshot')).snapshot.data.activity.length, data.activity.length);
    return {schema: 'fernshelf.coverage-query.v1', runtime_version: JSON.parse(fs.readFileSync(path.join(runtime, 'package.json'), 'utf8')).version,
      run: 'coverage', profile: 'scenario (the ten reads)', seed_loaded_unchanged: loaded, virtual_now: s.snapshot.virtual_now, version: s.version,
      families: rows, sample_window: {call: {tool: 'fernshelf.notifications.list', start: '2025-06-01', end: '2025-06-30'}, returned: window.notifications.map(n => ({at: n.at, kind: n.kind, title: n.title}))},
      passed: loaded && rows.every(r => r.match)};
  } finally {
    await Promise.allSettled(clients.map(c => c.close()));
    prepared.cleanup();
  }
}

module.exports = {build, markdown};
if (require.main === module) {
  const args = process.argv.slice(2);
  if (args.includes('--query')) {
    query().then(r => {
      fs.mkdirSync(OUT, {recursive: true});
      fs.writeFileSync(path.join(OUT, 'query.json'), JSON.stringify(r, null, 2) + '\n');
      for (const f of r.families) console.log((f.match ? 'ok   ' : 'FAIL ') + f.source + ': ' + f.tool + ' returned ' + f.returned + ' of ' + f.fixture);
      console.log((r.passed ? 'PASS' : 'FAIL') + ': every counted family is retrievable; wrote ' + rel(path.join(OUT, 'query.json')));
      if (!r.passed) process.exitCode = 1;
    }).catch(e => { console.error(e); process.exitCode = 1; });
  } else {
    const r = build(), json = JSON.stringify(r, null, 2) + '\n', md = markdown(r);
    const files = [[path.join(OUT, 'report.json'), json], [path.join(OUT, 'report.md'), md]];
    if (args.includes('--check')) {
      const drift = files.filter(([f, text]) => !fs.existsSync(f) || fs.readFileSync(f, 'utf8') !== text).map(([f]) => rel(f));
      if (drift.length) { console.error('Coverage report differs from the fixture: ' + drift.join(', ') + '. Run node scripts/coverage-report.cjs'); process.exitCode = 1; }
      else console.log('Coverage report matches the fixture: ' + r.totals.counted + ' records, ' + r.totals.global_distinct_dates + ' distinct dates.');
    } else {
      fs.mkdirSync(OUT, {recursive: true});
      for (const [f, text] of files) fs.writeFileSync(f, text);
      console.log('Wrote ' + files.map(([f]) => rel(f)).join(', ') + ': ' + r.totals.counted + ' records, ' + r.totals.global_distinct_dates + ' distinct dates, ' +
        r.totals.months_with_records + ' of 24 months.');
    }
  }
}
