'use strict';
// Coverage report over the data env.load_seed accepted [R4, H4.2, H5.1, §4 Synthetic data]. For each seed of
// scripts/paths.cjs SEEDS, and for the smoke fixture (source authored), a registry is prepared over the package
// (runtime/prepare.cjs); Infra loads the file with env.load_seed, its clock as virtual_now, a request_id and its own bundle,
// then reads env.snapshot: virtual_now must equal the clock and SHA-256 of canonical(snapshot.data) must equal that of the
// file (both published). Every count is taken from snapshot.data: per record kind and month (America/Denver dates), distinct
// dates per kind, the global deduplicated count, earliest and latest dates, gaps, records outside the window, records dated
// after the clock (scheduled futures), real / mixed / synthetic records and the anchor statement. Each loaded source is
// retrieved once through the App's own tools on an Agent connection to the same run; calibration-only sources get a row
// "not loaded; no retrieval". The December check: no history instant after each clock.
//   node apps/lungelot/scripts/coverage-report.cjs              -> evidence/coverage-report.{json,md}, evidence/data/record-kinds.md
//   node apps/lungelot/scripts/coverage-report.cjs --out DIR    the same files under DIR (needed while a seed file is missing:
//                                                                a fixture-only run is never written to evidence/)
const fs = require('node:fs'), path = require('node:path'), os = require('node:os'), crypto = require('node:crypto');
const paths = require('./paths.cjs');
const anchors = require('./fetch-anchors.cjs');
const zone = require('../src/zone.cjs');
const model = require('../src/model.cjs');
const money = require('../src/money.cjs');
const {canonical} = require('../src/ids.cjs');
const {prepare} = require(paths.runtime('prepare.cjs'));
const {Client} = require(paths.runtime('client.cjs'));

const root = paths.PACKAGE, T = 'lungelot.';
const WINDOW = {start:'2025-01-01', end:'2026-12-31'};
const MONTHS = [];
for (let y = 2025; y <= 2026; y++) for (let m = 1; m <= 12; m++) MONTHS.push(y + '-' + String(m).padStart(2, '0'));
const sha = b => crypto.createHash('sha256').update(b).digest('hex');
const readJson = rel => JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8'));
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const dayOf = v => zone.toDate(v);
const inWindow = d => d >= WINDOW.start && d <= WINDOW.end;
const afterClock = (v, clock) => DATE_ONLY.test(v) ? v > zone.localDate(clock) : zone.parse(v) > zone.parse(clock);
const cell = v => (v === null || v === undefined ? '-' : String(v));

// One row per record kind: the list, its date field and its role. primary = the date fields the approved plan names [§4];
// extra = the further columns of the report; other = the remaining record lists with their natural date (null: undated).
// The CPI release-date row repeats the price_index records (dup) and is left out of every total.
const KINDS = [
  ['charges', 'charge (billing date)', r => r.date, 'primary'], ['checkins', 'check-in (at)', r => r.at, 'primary'],
  ['passes', 'guest pass (visit_date)', r => r.visit_date, 'primary'], ['freezes', 'freeze (start)', r => r.start, 'primary'],
  ['pt_sessions', 'PT session (start)', r => r.start, 'primary'], ['notices', 'notice (sent_at)', r => r.sent_at, 'primary'],
  ['hours_changes', 'hours change (from)', r => r.from, 'primary'], ['price_index', 'CPI value (period, first day)', r => r.period + '-01', 'primary'],
  ['market_facts', 'dues figure (published_on)', r => r.published_on, 'primary'],
  ['payments', 'payment (at)', r => r.at, 'extra'], ['announcements', 'announcement (posted_at)', r => r.posted_at, 'extra'],
  ['price_notices', 'price notice (noticed_at)', r => r.noticed_at, 'extra'], ['price_index', 'CPI value (released_on)', r => r.released_on, 'extra', true],
  ['price_book', 'price-book entry (effective_from)', r => r.effective_from, 'other'], ['plan_changes', 'plan change (requested_at)', r => r.requested_at, 'other'],
  ['receipts', 'receipt (issued_at)', r => r.issued_at, 'other'], ['cancellations', 'cancellation (requested_at)', r => r.requested_at, 'other'],
  ['household', 'add-on (added_on)', r => r.added_on, 'other'], ['cards', 'card (added_on)', r => r.added_on, 'other'],
  ['pt_packages', 'PT package (purchased_on)', r => r.purchased_on, 'other'], ['clubs', 'club (opened_on)', r => r.opened_on, 'other'],
  ['trainers', 'trainer (since)', r => r.since, 'other'], ['guests', 'guest (undated)', () => null, 'other'], ['plans', 'plan (undated)', () => null, 'other']
].map(([list, label, date, role, dup = false]) => ({list, label, date, role, dup}));
// The instants validateSeed rule 4 compares with the clock (history), read for the December check.
const HISTORY = [
  ['charges', r => [r.posted_at, ...r.attempts.map(a => a.at)]], ['payments', r => [r.at]], ['receipts', r => [r.issued_at]], ['checkins', r => [r.at]],
  ['passes', r => [r.issued_at, r.used_at, r.cancelled_at, ...r.attempts.map(a => a.at)]], ['notices', r => [r.sent_at]],
  ['freezes', r => [r.requested_at, r.cancelled_at, r.note && r.note.attached_at, r.note && r.note.decided_at]],
  ['cancellations', r => [r.requested_at, r.reversed_at]], ['plan_changes', r => [r.requested_at, r.applied_at, r.withdrawn_at]],
  ['household', r => [r.added_at]], ['pt_sessions', r => [r.booked_at, r.changed_at, r.cancelled_at]], ['price_notices', r => [r.noticed_at]],
  ['hours_changes', r => [r.created_at]], ['announcements', r => [r.posted_at]], ['guests', r => [r.waiver_signed_at]], ['activity', r => [r.at]]
];
const ID = list => r => r[require('../src/ids.cjs').ID_KEYS[list]];
const isMixed = {hours_changes:r => !!(r.holiday && r.holiday.source_id), price_notices:r => !!(r.basis && r.basis.source_id)};
const REAL = ['price_index', 'market_facts'];
const partitionOf = (list, r) => (REAL.includes(list) ? 'real' : isMixed[list] && isMixed[list](r) ? 'mixed' : 'synthetic');
const CALIBRATION = [
  {source_id:'hfa-press-2024', what:'HFA release of 2024-10-16 (2023 average dues); corroborates a dues figure'},
  {source_id:'bls-atus-a3', what:'BLS ATUS Table A-3 (2025); named by the approved plan for check-in hour weights; not fetched at build, nothing from it stored'},
  {source_id:'B1 /company/policies/member_policies', what:'reference page, read 2026-11-29; rule structures'},
  {source_id:'B2 /members/cancel', what:'reference page, read 2026-11-29; cancellation methods'},
  {source_id:'C1 /Pages/MembershipQuestions.aspx', what:'reference page, read 2026-11-29; freeze rules'}];

// ---- counts over one loaded snapshot ---------------------------------------------------------------------------------------
function counts(data, clock) {
  const clockDay = zone.localDate(clock), kinds = [], futures = [];
  const distinct = {all:new Set(), primary:new Set()}, perMonth = Object.fromEntries(MONTHS.map(m => [m, {real:0, mixed:0, synthetic:0}]));
  for (const k of KINDS) {
    const t = {kind:k.label, list:k.list, role:k.role, dup:k.dup, entries:data[k.list].length, dated:0, distinct_dates:0, earliest:null, latest:null, out_of_window:0, after_clock:0,
      real:0, mixed:0, synthetic:0, per_month:Object.fromEntries(MONTHS.map(m => [m, 0])), months_without_records:[]};
    const days = new Set();
    for (const r of data[k.list]) {
      const v = k.date(r), part = partitionOf(k.list, r);
      if (!k.dup) t[part]++;
      if (!v) continue;
      const d = dayOf(v);
      t.dated++;
      if (!t.earliest || d < t.earliest) t.earliest = d;
      if (!t.latest || d > t.latest) t.latest = d;
      if (afterClock(v, clock)) {t.after_clock++; if (!k.dup) futures.push({kind:k.label, id:ID(k.list)(r), date:v});}
      if (!inWindow(d)) {t.out_of_window++; continue;}
      days.add(d); t.per_month[d.slice(0, 7)]++;
      if (!k.dup) {distinct.all.add(d); perMonth[d.slice(0, 7)][part]++; if (k.role === 'primary') distinct.primary.add(d);}
    }
    t.distinct_dates = days.size;
    const span = MONTHS.filter(m => [...days].some(d => d.slice(0, 7) <= m) && [...days].some(d => d.slice(0, 7) >= m));
    t.months_without_records = span.filter(m => t.per_month[m] === 0);
    if (k.dup) {delete t.real; delete t.mixed; delete t.synthetic;}
    kinds.push(t);
  }
  // Longest run of days without a primary-dated record, inside the window and up to the clock.
  const dense = [...distinct.primary].filter(d => d <= clockDay).sort();
  let longest = null;
  for (let i = 1; i < dense.length; i++) {
    const gap = zone.daysBetween(dense[i - 1], dense[i]) - 1;
    if (gap > 0 && (!longest || gap > longest.days)) longest = {from:zone.addDays(dense[i - 1], 1), to:zone.addDays(dense[i], -1), days:gap};
  }
  const records = model.records(data).length, real = REAL.reduce((n, l) => n + data[l].length, 0);
  const mixed = Object.entries(isMixed).reduce((n, [l, f]) => n + data[l].filter(f).length, 0);
  const late = [];
  for (const [list, fields] of HISTORY) for (const r of data[list]) for (const v of fields(r)) if (v && zone.parse(v) > zone.parse(clock)) late.push(list + ' ' + (ID(list)(r) || 'seq ' + r.seq) + ' ' + v);
  // Seeded-direct records are never dated after the default seed's clock: none of these may follow it.
  const dflt = paths.SEEDS.default.clock, dfltDay = zone.localDate(dflt);
  const direct = {announcements:data.announcements.filter(a => zone.parse(a.posted_at) > zone.parse(dflt)).length,
    session_notes:data.pt_sessions.filter(x => x.note && zone.parse(x.end) > zone.parse(dflt)).length, cpi_values:data.price_index.filter(r => r.released_on > dfltDay).length};
  const december = kinds.filter(k => !k.dup).map(k => ({kind:k.kind, entries:k.per_month['2026-12']})).filter(x => x.entries > 0);
  return {records, partition:{real, mixed, synthetic:records - real - mixed}, activity_entries:data.activity.length, kinds,
    distinct_dates_in_window:{all_kinds:distinct.all.size, primary_kinds:distinct.primary.size},
    earliest:kinds.filter(k => !k.dup && k.earliest).map(k => k.earliest).sort()[0] || null,
    latest:kinds.filter(k => !k.dup && k.latest).map(k => k.latest).sort().pop() || null,
    primary_in_window:{earliest:[...distinct.primary].sort()[0] || null, latest:[...distinct.primary].sort().pop() || null},
    out_of_window:kinds.filter(k => !k.dup).reduce((n, k) => n + k.out_of_window, 0), per_month:perMonth,
    gaps:{months_without_records:MONTHS.filter(m => perMonth[m].real + perMonth[m].mixed + perMonth[m].synthetic === 0),
      longest_run_without_primary_dates:longest},
    direct_inserts_after_default_clock:{...direct, passed:direct.announcements + direct.session_notes + direct.cpi_values === 0},
    scheduled_futures:futures.sort((a, b) => (dayOf(a.date) < dayOf(b.date) ? -1 : 1)),
    december_check:{rule:'no history instant (validateSeed rule 4 fields and activity) after the clock; December 2026 holds history only up to the clock',
      december_2026_by_kind:december, history_after_clock:late.slice(0, 25), passed:late.length === 0}};
}

// "the 2024-09 base month and one per month from 2025-01 to 2026-10"
function cpiSpan(data) {
  const ps = data.price_index.map(r => r.period).sort();
  if (!ps.length) return 'none';
  const next = p => {const [y, m] = p.split('-').map(Number); return m === 12 ? (y + 1) + '-01' : y + '-' + String(m + 1).padStart(2, '0');};
  const base = ps.length > 1 && next(ps[0]) < ps[1] && ps[0] < '2025-01' ? ps[0] : null, rest = base ? ps.slice(1) : ps, missing = [];
  for (let p = rest[0]; p < rest[rest.length - 1]; p = next(p)) if (!rest.includes(p)) missing.push(p);
  const other = missing.filter(p => p !== '2025-10');
  return (base ? 'the ' + base + ' base month and ' : '') + 'one per month from ' + rest[0] + ' to ' + rest[rest.length - 1] +
    (missing.includes('2025-10') ? '; October 2025 was never published' : '') + (other.length ? '; no value loaded for ' + other.join(', ') : '');
}
function anchor(c, data) {
  const n0 = data.price_index.length, n4 = data.market_facts.length, n1 = data.hours_changes.filter(isMixed.hours_changes).length;
  const n2 = data.price_notices.filter(isMixed.price_notices).length;
  return 'Real data loaded as records: ' + n0 + ' published values of the U.S. consumer price index for club membership and participant sports fees (BLS, ' + cpiSpan(data) + ')' +
    (n4 ? ' and ' + n4 + ' published U.S. fitness-facility dues figures (HFA)' : '') + '. Mixed records: ' + n1 + ' holiday-hours entries (OPM date and name; hours invented) and ' +
    n2 + ' price notice' + (n2 === 1 ? '' : 's') + ' (BLS CPI 12-month change). Everything else (' + c.partition.synthetic + ' records) is synthetic. Calibration-only sources load nothing.';
}

// ---- retrievals through the App's own tools -----------------------------------------------------------------------------------
async function retrievals(agent, scope, data) {
  const rows = [], add = (source_id, tool, args, r, excerpt, passed) => rows.push({source_id, tool:T + tool, args, status:r.status, version:r.version || null, excerpt, passed:!!passed});
  if (scope === 'fixture') {
    const r = await agent.call(T + 'account.get', {});
    add('authored', 'account.get', {}, r, {name:r.profile && r.profile.name, plan:r.membership && r.membership.plan, balance_cents:r.standing && r.standing.balance_cents},
      r.status === 'ok' && r.profile && r.profile.member_id === 'mbr-nadia');
  }
  if (data.hours_changes.some(isMixed.hours_changes)) {
    const r = await agent.call(T + 'clubs.list', {date:'2026-11-26'}), k = (r.clubs || []).find(x => x.club_id === 'club-riverside') || {};
    const ch = (k.changes || []).find(x => x.holiday && x.holiday.source_id === 'opm-federal-holidays' && x.from === '2026-11-26') || null;
    add('opm-federal-holidays', 'clubs.list', {date:'2026-11-26'}, r, {club:k.name, hours_on_date:k.hours_on_date, change:ch && {change_id:ch.change_id, kind:ch.kind, holiday:ch.holiday}},
      r.status === 'ok' && ch && ch.holiday.name === 'Thanksgiving Day' && k.hours_on_date && k.hours_on_date.change_id === ch.change_id);
  }
  const ag = data.price_index.length || data.market_facts.length ? await agent.call(T + 'agreement.get', {}) : null;
  if (data.price_index.length) {
    const entry = (((ag.plans || []).find(p => p.plan_id === 'all_clubs') || {}).price_history || []).find(h => h.effective_from === '2026-01-01') || null;
    const named = entry && entry.basis ? (ag.price_index || []).filter(x => entry.basis.index_ids.includes(x.index_id)).map(x => ({index_id:x.index_id, period:x.period, value:x.value, released_on:x.released_on})) : [];
    add('bls-cpi-serf01', 'agreement.get', {}, ag, {price_history_entry:entry && {effective_from:entry.effective_from, monthly_cents:entry.monthly_cents, notice_id:entry.notice_id, basis:entry.basis},
      basis_values:named, price_index_loaded:(ag.price_index || []).length},
      ag.status === 'ok' && entry && entry.monthly_cents === 3299 && named.map(x => x.value).join(' ') === '159.907 169.758');
  }
  if (data.market_facts.length) {
    const m = (ag.market || []).find(x => x.fact_id === 'mkt-median_monthly_dues-2024') || null;
    add('hfa-consumer-report-2025', 'agreement.get', {}, ag, {market:m && {fact_id:m.fact_id, cents:m.cents, data_year:m.data_year, published_on:m.published_on, source_title:m.source_title}},
      ag.status === 'ok' && m && m.cents === 3800);
  }
  if (scope !== 'fixture') {
    const args = {month:'2026-11', member_id:'mbr-nadia'}, r = await agent.call(T + 'visits.list', args), byM = ((r.counts || {}).by_member || {})['mbr-nadia'] || {};
    add('evaluation-dataset', 'visits.list', args, r, {admitted:byM.admitted, refused:byM.refused, oldest:(r.checkins || []).slice(-1).map(x => x.checkin_id)[0] || null, newest:(r.checkins || []).map(x => x.checkin_id)[0] || null},
      r.status === 'ok' && (scope !== 'default' || byM.admitted === 10));
    const c = await agent.call(T + 'clubs.list', {}), news = ((c.clubs || []).find(x => (x.news || []).length) || {}).news || [];
    const drafted = fs.existsSync(path.join(root, 'data/prompts/drafting/draft-log.json'));
    add('bulk-text', 'clubs.list', {}, c, {announcement:news[0] ? {announcement_id:news[0].announcement_id, title:news[0].title} : null,
      text:drafted ? 'drafted bank' : 'provisional template text (the drafted bank is not frozen yet)'}, c.status === 'ok' && news.length > 0);
  }
  for (const x of CALIBRATION) rows.push({source_id:x.source_id, tool:null, args:null, status:'not loaded; no retrieval', excerpt:x.what, passed:true});
  return rows;
}

// ---- one loaded file --------------------------------------------------------------------------------------------------------
async function loaded(spec, prepared, stateDir, clients) {
  const file = path.join(root, spec.file);
  if (!fs.existsSync(file)) return {label:spec.label, scope:spec.scope, file:'apps/lungelot/' + spec.file, clock:spec.clock, status:'not_run', reason:'seed file not generated yet', passed:false};
  const bytes = fs.readFileSync(file), seed = JSON.parse(bytes), run = 'coverage-' + spec.scope;
  const start = async role => {const c = new Client(prepared.app, role, run, stateDir, 'lungelot-coverage-' + role, {registry:prepared.registry}); clients.push(c); await c.initialize(); return c;};
  const infra = await start('infra'), agent = await start('agent');
  const dataset = readJson('contribution/dataset.json');
  dataset.expected_counts = {records:model.records(seed).length, assets:0};
  const v = (await infra.call('env.snapshot')).version;
  const L = await infra.call('env.load_seed', {expected_version:v, request_id:'coverage-load-' + spec.scope, data:seed, virtual_now:spec.clock,
    bundle:{dataset, catalog:readJson('contribution/assets.catalog.json'), blobs:{}}});
  if (L.status !== 'ready') return {label:spec.label, scope:spec.scope, file:'apps/lungelot/' + spec.file, clock:spec.clock, status:L.status, message:L.message || null, passed:false};
  const snap = (await infra.call('env.snapshot')).snapshot, data = snap.data;
  const hashes = {file_sha256:sha(bytes), seed_canonical_sha256:sha(canonical(seed)), loaded_canonical_sha256:sha(canonical(data))};
  const c = counts(data, snap.virtual_now), r = await retrievals(agent, spec.scope, data);
  const load = {status:L.status, loaded:L.loaded, quality_automated_pass:L.quality.automated_pass, virtual_now:snap.virtual_now, initial_virtual_now:snap.initial_virtual_now,
    clock_matches:snap.virtual_now === spec.clock && snap.initial_virtual_now === spec.clock, data_matches_file:hashes.seed_canonical_sha256 === hashes.loaded_canonical_sha256};
  return {label:spec.label, scope:spec.scope, file:'apps/lungelot/' + spec.file, clock:spec.clock, bytes:bytes.length, ...hashes, load, ...c,
    anchor_statement:anchor(c, data), retrievals:r,
    passed:load.clock_matches && load.data_matches_file && load.quality_automated_pass === true && c.december_check.passed && c.direct_inserts_after_default_clock.passed &&
      r.every(x => x.passed)};
}

async function report() {
  const specs = [
    {label:'Default seed', scope:'default', file:paths.SEEDS.default.file, clock:paths.SEEDS.default.clock},
    {label:'End-of-window seed', scope:'end', file:paths.SEEDS.end.file, clock:paths.SEEDS.end.clock},
    {label:'Smoke fixture (source authored; not the evaluation dataset)', scope:'fixture', file:'fixtures/minimal.json', clock:readJson('fixtures/clock.json').initial_time}];
  const prepared = prepare(root), stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lungelot-coverage-')), clients = [], seeds = [];
  try {
    for (const s of specs) seeds.push(await loaded(s, prepared, stateDir, clients));
  } finally {
    await Promise.allSettled(clients.map(c => c.close()));
    fs.rmSync(stateDir, {recursive:true, force:true});
    prepared.cleanup();
  }
  const src = anchors.load();
  const sources = Object.entries(anchors.FILES).map(([k, f]) => {
    const j = src[k];
    return j && {file:'apps/lungelot/data/sources/' + f, source_id:j.source_id, uri:j.uri, retrieved_on:j.retrieved_on, sha256:j.sha256, facts:j.facts.length};
  }).filter(Boolean);
  const evaluation = seeds.filter(s => s.scope !== 'fixture');
  return {schema:'pale.environment-coverage-report.v1', app_id:'lungelot', dataset:'apps/lungelot/contribution/dataset.json', window:WINDOW, time_zone:zone.TZ,
    counting:'Every dated field is counted as its America/Denver calendar date (date-only fields as that date); a record counts once, in the month of its kind\'s date ' +
      '(primary kinds: the date fields the approved plan names; extra kinds: payments, announcements and price notices; other kinds: their natural date). The CPI ' +
      'release-date row repeats the CPI values by their release date and is not added to the totals. Real: price_index and market_facts records; mixed: hours changes whose holiday cites a source and price notices ' +
      'whose basis cites one; synthetic: every other record of records(seed).',
    reproduce:'From the repository root: node apps/lungelot/scripts/coverage-report.cjs (rewrites evidence/coverage-report.json and .md and evidence/data/record-kinds.md).',
    seeds, sources, calibration_only:CALIBRATION,
    passed:evaluation.every(s => s.passed) && seeds.every(s => s.status === 'not_run' || s.passed)};
}

// ---- markdown --------------------------------------------------------------------------------------------------------------
function markdown(r) {
  const md = ['# Data coverage: Lungelot', '', 'Window **' + r.window.start + ' to ' + r.window.end + '**, time zone `' + r.time_zone + '`. ' + r.reproduce, '',
    'Overall: **' + (r.passed ? 'passed' : 'FAILED') + '** (each file loaded through real Core with its clock; loaded data equal to the file; quality gate; one retrieval per ' +
    'loaded source; no history after the clock).', '', r.counting, ''];
  for (const s of r.seeds) {
    md.push('## ' + s.label, '');
    if (s.status === 'not_run' || !s.load) {md.push('Not run: `' + s.file + '` ' + (s.reason || s.status + ' ' + (s.message || '')) + '.', ''); continue;}
    md.push('File `' + s.file + '` (' + s.bytes + ' bytes, SHA-256 `' + s.file_sha256 + '`), clock `' + s.clock + '`.', '',
      '- Loaded through `env.load_seed` with `virtual_now` and its own bundle: ' + s.load.status + ', ' + s.load.loaded + ' records, quality gate ' +
        (s.load.quality_automated_pass ? 'passed' : 'FAILED') + '. `env.snapshot`: virtual_now `' + s.load.virtual_now + '`, initial_virtual_now `' + s.load.initial_virtual_now + '`.',
      '- SHA-256 of canonical JSON: file `' + s.seed_canonical_sha256 + '`, loaded snapshot data `' + s.loaded_canonical_sha256 + '` (' + (s.load.data_matches_file ? 'equal' : '**different**') + ').',
      '- Records (records(seed)): **' + s.records + '**: real ' + s.partition.real + ', mixed ' + s.partition.mixed + ', synthetic ' + s.partition.synthetic + '; activity entries ' + s.activity_entries + '.',
      '- Global deduplicated distinct dates in the window: **' + s.distinct_dates_in_window.all_kinds + '** (primary date fields only: ' + s.distinct_dates_in_window.primary_kinds +
        '). Primary date fields in the window run from ' + cell(s.primary_in_window.earliest) + ' to ' + cell(s.primary_in_window.latest) + '; over every record ' +
        'kind the earliest date is ' + cell(s.earliest) + ' and the latest ' + cell(s.latest) + '; records dated outside the window: ' + s.out_of_window + '.',
      '- Gaps: months without any record: ' + (s.gaps.months_without_records.join(', ') || 'none') + '; longest run without a primary-dated record up to the clock: ' +
        (s.gaps.longest_run_without_primary_dates ? s.gaps.longest_run_without_primary_dates.days + ' days (' + s.gaps.longest_run_without_primary_dates.from + ' to ' +
          s.gaps.longest_run_without_primary_dates.to + ')' : 'none') + '.',
      '- December check: ' + (s.december_check.passed ? 'passed' : '**FAILED**') + ' (history after the clock: ' + (s.december_check.history_after_clock.join(', ') || 'none') +
        '); December 2026 records by kind: ' + (s.december_check.december_2026_by_kind.map(x => x.kind + ' ' + x.entries).join(', ') || 'none') + '.',
      '- Records with no creating operation dated after the default seed\'s clock (' + paths.SEEDS.default.clock + '): ' + (s.direct_inserts_after_default_clock.passed
        ? 'none, so this file has no announcements, session notes or CPI values dated after 2026-11-18'
        : '**' + JSON.stringify(s.direct_inserts_after_default_clock) + '**') + '.',
      '- Scheduled futures (dated after the clock): ' + (s.scheduled_futures.length ? s.scheduled_futures.length + ': ' + s.scheduled_futures.map(x => x.id + ' ' + dayOf(x.date)).join(', ') : 'none') + '.', '',
      '**Anchor:** ' + s.anchor_statement, '',
      '| Kind | Role | Entries | Real | Mixed | Synthetic | Distinct dates | Earliest | Latest | Out of window | After clock | Months without records (inside its span) |',
      '| --- | --- | ---: | ---: | ---: | ---: | ---: | --- | --- | ---: | ---: | --- |',
      ...s.kinds.map(k => '| ' + [k.kind, k.role, k.entries, cell(k.real), cell(k.mixed), cell(k.synthetic), k.distinct_dates, cell(k.earliest), cell(k.latest), k.out_of_window,
        k.after_clock, k.months_without_records.join(', ') || '-'].join(' | ') + ' |'), '');
    const dated = s.kinds.filter(k => k.role !== 'other' || k.dated);
    md.push('Records per month (America/Denver date of each kind\'s field):', '', '| Month | ' + dated.map(k => k.kind.replace(/ \(.*\)$/, '') + (k.dup ? ' (' + k.kind.replace(/^.*\(|\)$/g, '') + ')' : '')).join(' | ') +
      ' | Real | Mixed | Synthetic |', '| --- |' + dated.map(() => ' ---: |').join('') + ' ---: | ---: | ---: |',
      ...MONTHS.map(m => '| ' + [m, ...dated.map(k => k.per_month[m]), s.per_month[m].real, s.per_month[m].mixed, s.per_month[m].synthetic].join(' | ') + ' |'), '',
      'Retrievals through the App\'s own tools (Agent connection, same run):', '', '| Source | Tool | Arguments | Result | Excerpt | Passed |', '| --- | --- | --- | --- | --- | --- |',
      ...s.retrievals.map(x => '| ' + [x.source_id, x.tool ? '`' + x.tool + '`' : '-', x.args ? '`' + JSON.stringify(x.args) + '`' : '-', x.status + (x.version ? ' (version ' + x.version.epoch + '.' + x.version.revision + ')' : ''),
        typeof x.excerpt === 'string' ? x.excerpt : '`' + JSON.stringify(x.excerpt).replace(/\|/g, '/') + '`', x.passed ? 'yes' : '**no**'].join(' | ') + ' |'), '');
  }
  md.push('## Source files', '', 'Facts with URI, terms, retrieval date and SHA-256 (scripts/fetch-anchors.cjs); the records above are written from them by the generator.', '',
    '| File | Source | URI | Retrieved | SHA-256 | Facts |', '| --- | --- | --- | --- | --- | ---: |',
    ...r.sources.map(x => '| `' + x.file + '` | ' + x.source_id + ' | ' + x.uri + ' | ' + x.retrieved_on + ' | `' + x.sha256.slice(0, 16) + '` | ' + x.facts + ' |'), '');
  return md.join('\n');
}

// ---- record kinds (the env-real-data template) ----------------------------------------------------------------------------------
function recordKinds(r) {
  const s = r.seeds.find(x => x.scope === 'default' && x.kinds) || r.seeds.find(x => x.kinds), e = r.seeds.find(x => x.scope === 'end' && x.kinds);
  const kind = (st, list) => st && st.kinds.find(k => k.list === list && !k.dup);
  const inSeed = list => [s, e].filter(Boolean).map(st => (st === e ? 'end ' : st.scope === 'fixture' ? 'fixture ' : 'default ') + kind(st, list).entries).join('; ');
  const split = list => {const k = kind(s, list); return k.real + ' / ' + k.mixed + ' / 0 / ' + k.synthetic;};
  const src = anchors.load(), collected = {price_index:src.bls ? src.bls.facts.filter(f => f.published).length + ' (BLS monthly values ' + src.bls.facts[0].period + ' to ' +
    src.bls.facts[src.bls.facts.length - 1].period + ')' : '-', market_facts:src.hfa ? String(src.hfa.facts.length) : '-',
    hours_changes:src.opm ? src.opm.facts.length + ' (OPM holidays)' : '-'};
  const PRIVATE = 'the account\'s own records; no real person\'s data';
  const rows = [
    ['plans', 'plans', 'yes (a chain publishes its tiers)', 'no', 'invented brand', 'invented brand; fee levels pinned by the approved plan; no chain prices in the package'],
    ['price book entries', 'price_book', 'yes', 'yes', '-', 'as plans; every level lies below the loaded 2024 median dues figure'],
    ['price notices', 'price_notices', 'yes (a club\'s posted notice)', 'yes', 'bls-cpi-serf01', 'the 2027 notice is the approved plan\'s example'],
    ['CPI values (price_index)', 'price_index', 'yes (BLS)', 'yes (monthly)', 'bls-cpi-serf01, https://data.bls.gov/timeseries/CUUR0000SERF01', ''],
    ['dues figures (market_facts)', 'market_facts', 'yes (HFA report, as published)', 'yes (yearly)', 'hfa-consumer-report-2025', ''],
    ['clubs', 'clubs', 'yes', 'no', '-', 'invented brand and places (no real addresses)'],
    ['hours changes', 'hours_changes', 'yes', 'yes', 'opm-federal-holidays, https://www.opm.gov/policy-data-oversight/pay-leave/federal-holidays/', 'non-holiday changes are storyline events'],
    ['announcements', 'announcements', 'yes', 'no', '-', 'club news of an invented brand (drafted text)'],
    ['trainers', 'trainers', 'yes (staff pages)', 'no', '-', 'invented people'],
    ...[['add-ons', 'household'], ['plan changes', 'plan_changes'], ['cards', 'cards'], ['charges', 'charges'], ['payments', 'payments'], ['receipts', 'receipts'],
      ['freezes', 'freezes'], ['cancellations', 'cancellations'], ['guests', 'guests'], ['guest passes', 'passes'], ['check-ins', 'checkins'], ['PT packages', 'pt_packages'],
      ['PT sessions', 'pt_sessions'], ['notices', 'notices']].map(([n, l]) => [n, l, 'no (one member\'s account)', 'no', '-', PRIVATE])];
  const fixtureOnly = !s || s.scope === 'fixture';
  return ['# Record kinds: Lungelot, a member portal of an invented 12-club gym chain', '',
    (fixtureOnly ? '**Development run on the smoke fixture: the "In the seed" counts are the fixture\'s; regenerate with the seeds.** ' : '') +
    'Collected: ' + [src.bls, src.hfa, src.opm].filter(Boolean).map(j => j.source_id + ' ' + j.retrieved_on).join(', ') + ' (scripts/fetch-anchors.cjs); the approved plan\'s ' +
    'reference pages read 2026-11-29 (calibration only, not loaded). Seeds: `apps/lungelot/' + paths.SEEDS.default.file + '` (' + paths.SEEDS.default.clock + '), `apps/lungelot/' +
    paths.SEEDS.end.file + '` (' + paths.SEEDS.end.clock + ').',
    'Window: ' + r.window.start + ' to ' + r.window.end + '. Counting timezone: ' + r.time_zone + '.', '',
    '| Record kind | Public? | Time-sensitive? | Source IDs / URLs | Collected locally | In the seed | Real / mixed / filled / synthetic | Reason if synthetic |',
    '| --- | --- | --- | --- | ---: | ---: | --- | --- |',
    ...rows.map(([name, list, pub, ts, sources, why]) => '| ' + [name, pub, ts, sources, collected[list] || '-', inSeed(list), split(list), why].join(' | ') + ' |'),
    '| agreement and terms | partly (published terms); the signed agreement is private | no | reference pages (calibration) | - | 1 | 0 / 0 / 0 / 1 | invented terms per the approved plan |', '',
    'Local collection, per record kind: only source facts were collected, one request per page, kept in `apps/lungelot/data/sources/` with URI, terms, retrieval date ' +
    'and the SHA-256 of the artifact read (' + r.sources.map(x => x.source_id + ' ' + x.facts + ' facts, SHA-256 `' + x.sha256.slice(0, 16) + '`').join('; ') + '). ' +
    'The raw artifacts stay outside the repository. No page was crawled and no reference chain page was fetched by a package script.', '',
    'How the seed was chosen: all records come from the generator; the real ones are written directly from `data/sources/*.json`: every CPI value of a month from 2025-01 ' +
    'released on or before the default seed\'s clock date plus the 2024-09 base month (the end seed holds the same ones), all four dues figures, and one chain-wide holiday-hours entry per OPM holiday of 2025 and 2026 ' +
    '(hours invented).', '',
    'The product\'s own count for the same query: N/A (invented brand).', '',
    'Advisory notes and exceptions: the public kinds of an invented brand (plans, prices, clubs, trainers, announcements) stay synthetic, because the approved plan pins ' +
    'invented fee levels and the package carries no chain names, prices or text; the published figures are loaded as their own dated records instead. The account\'s own ' +
    'records are private kinds. ' + (s && s.anchor_statement ? s.anchor_statement : ''), ''].join('\n');
}

async function main(argv) {
  const i = argv.indexOf('--out'), outDir = i >= 0 ? path.resolve(argv[i + 1]) : null;
  const missing = Object.values(paths.SEEDS).filter(s => !fs.existsSync(path.join(root, s.file)));
  if (!outDir && missing.length) {console.error('Not written: ' + missing.map(s => s.file).join(', ') + ' missing; a fixture-only run needs --out DIR outside evidence/.'); return 1;}
  if (outDir && missing.length && (outDir + path.sep).startsWith(path.join(root, 'evidence') + path.sep)) {console.error('A fixture-only run is not written under evidence/.'); return 1;}
  const r = await report();
  const json = JSON.stringify(r, null, 1) + '\n', md = markdown(r) + '\n', kinds = recordKinds(r);
  for (const t of [json, md, kinds]) if (/\/(home|tmp|Users|var)\//.test(t)) throw new Error('The report would contain an absolute path');
  const dir = outDir || path.join(root, 'evidence');
  fs.mkdirSync(path.join(dir, 'data'), {recursive:true});
  const write = (rel, text) => {const t = path.join(dir, rel), tmp = t + '.tmp-' + process.pid; fs.writeFileSync(tmp, text); fs.renameSync(tmp, t);};
  write('coverage-report.json', json); write('coverage-report.md', md); write('data/record-kinds.md', kinds);
  for (const s of r.seeds) console.log(s.load ? (s.passed ? 'PASS ' : 'FAIL ') + s.label + ': ' + s.records + ' records (real ' + s.partition.real + ', mixed ' + s.partition.mixed +
    ', synthetic ' + s.partition.synthetic + '), ' + s.distinct_dates_in_window.all_kinds + ' distinct dates in the window (primary ' + cell(s.primary_in_window.earliest) + '..' +
    cell(s.primary_in_window.latest) + '), loaded = file ' +
    s.load.data_matches_file + ', retrievals ' + s.retrievals.filter(x => x.tool && x.passed).length + '/' + s.retrievals.filter(x => x.tool).length
    : 'NOT RUN ' + s.label + ': ' + (s.reason || s.status));
  console.log((r.passed ? 'PASS' : 'FAIL') + ' coverage report written (' + (outDir ? 'to the --out folder' : 'evidence/') + ')');
  return r.passed ? 0 : 1;
}
module.exports = {report, counts, anchor, markdown, recordKinds};
if (require.main === module) main(process.argv.slice(2)).then(code => {process.exitCode = code;}, e => {console.error(e.stack || e.message); process.exitCode = 1;});
