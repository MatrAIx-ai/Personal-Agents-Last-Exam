'use strict';
// Coverage of the Waypoint, Skyline and Harbor 2025-2026 evaluation dataset, counted over the
// records Core actually holds after loading each seed.
//
//   node examples/workflows/points-trip/dataset/coverage.cjs [--write]
//
// For every file in apps/<app>/data/corpus/, an Infra client loads the seed with env.load_seed
// (with the App's dataset descriptor in the bundle) on a fresh run, reads it back with env.snapshot,
// and checks it equals the file. Dated rows are taken from that snapshot with one authoritative
// date field per row type (TYPES below), joined to apps/<app>/data/provenance.json for their
// real / mixed / synthetic label and sources, and counted in America/Chicago. Two quality checks
// run on the same rows: repeated values (the same content under different IDs) and fixed
// intervals (rows of one type in one account spaced by the same gap). With --write the report goes
// to docs/validation/points-and-awards-dataset-coverage.md and coverage.json here, and the real
// share of each App by record kind and month to apps/<app>/data/real-share.md.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '../../../..');
const {Client} = require(path.join(root, 'runtime/client.cjs'));
const registry = path.join(root, 'registry.points.json');
const ZONE = 'America/Chicago', FROM = '2025-01-01', TO = '2026-12-31';
const APPS = ['waypoint', 'skyline', 'harbor'];

// Row types with their authoritative date (the date the represented thing happened) and the value compared for repeats.
const strip = x => { const {id, at, created_at, updated_at, history, balance_after, locator, confirmation, charge_ids, ...rest} = x; return JSON.stringify(rest); };
const TYPES = {
  waypoint:d => [
    ...d.ledger.map(x => ['ledger_' + x.kind, 'ledger:' + x.id, x.at, 'ledger[].at', x.description + '|' + x.points]),
    ...d.transfers.map(x => [x.kind, 'transfer:' + x.id, x.created_at, 'transfers[].created_at (when it was requested)', strip(x)]),
    ...d.bonuses.map(x => ['bonus', 'bonus:' + x.id, x.created_at, 'bonuses[].created_at (when it was announced)', strip(x)])],
  skyline:d => [
    ...d.bookings.map(x => ['booking', 'booking:' + x.id, x.created_at, 'bookings[].created_at (when it was ticketed)', JSON.stringify([x.segments, x.passenger_ids])]),
    ...d.notices.map(x => ['notice_' + x.kind, 'notice:' + x.id, x.created_at, 'notices[].created_at', x.title + '|' + x.body]),
    ...d.ledger.map(x => ['ledger_' + x.kind, 'ledger:' + x.id, x.at, 'ledger[].at', strip(x)])],
  harbor:d => [
    ...d.reservations.map(x => ['reservation', 'reservation:' + x.id, x.created_at, 'reservations[].created_at (when it was booked)', JSON.stringify([x.hotel_id, x.check_in, x.check_out])]),
    ...d.notices.map(x => ['notice_' + x.kind, 'notice:' + x.id, x.created_at, 'notices[].created_at', x.title + '|' + x.body]),
    ...d.certificates.map(x => ['certificate', 'certificate:' + x.id, x.created_at, 'certificates[].created_at (when it was issued)', strip(x)]),
    ...d.ledger.map(x => ['ledger_' + x.kind, 'ledger:' + x.id, x.at, 'ledger[].at', strip(x)])]
};
const UNDATED = {waypoint:'partners and household (account settings)', skyline:'airports, award chart rows and flights (the airline\'s schedule the member searched; flights are dated by departure, not by when they were published)',
  harbor:'hotels (20 fictional hotels per account; 3 have real holiday blackout dates) and the award chart'};
// Types that are periodic by design: their equal gaps are the program's calendar, not a generator artifact.
const PERIODIC = {'waypoint.bonus':'transfer bonuses announced to every account on the same dates', 'harbor.notice_category_change':'the yearly category change, announced to every account at once',
  'harbor.certificate':'one certificate a year on the card anniversary', 'waypoint.ledger_opening':'one per account'};

const dayIn = value => {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {timeZone:ZONE, year:'numeric', month:'2-digit', day:'2-digit'}).formatToParts(new Date(value)).map(x => [x.type, x.value]));
  return p.year + '-' + p.month + '-' + p.day;
};
const months = (() => { const out = []; for (let y = 2025; y <= 2026; y++) for (let m = 1; m <= 12; m++) out.push(y + '-' + String(m).padStart(2, '0')); return out; })();

async function loadApp(appId, stateDir) {
  const plugin = require(path.join(root, 'apps', appId, 'plugin.cjs'));
  const descriptor = require(path.join(root, 'apps', appId, 'data/dataset.json'));
  const prov = require(path.join(root, 'apps', appId, 'data/provenance.json'));
  const dir = path.join(root, 'apps', appId, 'data/corpus');
  const files = fs.readdirSync(dir).filter(f => f.endsWith('.json')).sort();
  const loaded = [];
  for (const file of files) {
    const infra = new Client(appId, 'infra', 'coverage-' + path.basename(file, '.json'), path.join(stateDir, file), 'coverage', {registry, initialProfile:'sandbox'});
    await infra.initialize();
    try {
      const bytes = fs.readFileSync(path.join(dir, file)), {seed, binding} = JSON.parse(bytes);
      const listed = prov.seeds.find(s => s.file === 'data/corpus/' + file);
      assert.ok(listed, file + ' is not listed in provenance.json');
      assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'), listed.sha256, file + ' hash differs from provenance.json');
      const snap = await infra.call('env.snapshot'), bundle = structuredClone(snap.snapshot.resources.bundle);
      bundle.dataset = {...structuredClone(descriptor), expected_counts:{records:plugin.records(seed).length, assets:0}};
      bundle.catalog.assets = []; bundle.blobs = {};
      const out = await infra.call('env.load_seed', {expected_version:snap.version, request_id:'coverage-' + file, data:seed, binding, policies:snap.snapshot.policies, bundle,
        virtual_now:'2026-12-31T23:59:59-06:00'});
      assert.equal(out.status, 'ready', file + ': ' + JSON.stringify(out).slice(0, 300));
      const back = (await infra.call('env.snapshot')).snapshot.data;
      assert.deepEqual(back, seed, file + ': the loaded state differs from the file');
      loaded.push({file, seed:path.basename(file, '.json'), data:back, sha256:listed.sha256, records:plugin.records(back).length});
    } finally { await infra.close(); }
  }
  return {appId, loaded, prov};
}

function count(results) {
  const rows = [], errors = [], fields = {};
  for (const {appId, loaded, prov} of results) {
    const labels = new Map(prov.rows.filter(r => !r.reference && !r.aux && r.date).map(r => [r.seed + '|' + r.record, r]));
    const seen = new Set();
    for (const s of loaded) for (const [type, record, date, field, value] of TYPES[appId](s.data)) {
      fields[appId + '.' + type] = field;
      const key = s.seed + '|' + record, label = labels.get(key);
      if (!label) { errors.push(appId + ': no provenance for ' + key); continue; }
      seen.add(key);
      if (!date) { errors.push(appId + ': no date for ' + key); continue; }
      rows.push({app:appId, seed:s.seed, type, record, at:date, day:dayIn(date), kind:label.kind, sources:label.sources, value});
    }
    for (const key of labels.keys()) if (!seen.has(key)) errors.push(appId + ': provenance row without a loaded record ' + key);
  }
  return {rows, errors, fields};
}

// Trips: a hotel stay between the two directions of a booked round trip starts the day the outbound lands and ends the day
// the return leaves, on the hotel's calendar, also after a schedule change moved a direction to another day.
function trips(results) {
  const of = id => new Map((results.find(r => r.appId === id) || {loaded:[]}).loaded.map(s => [s.seed.slice(id.length + 1), s.data]));
  const harbor = of('harbor'), errors = [];
  let stays = 0;
  for (const [member, sk] of of('skyline')) {
    const hb = harbor.get(member); if (!hb) continue;
    const flight = id => sk.flights.find(f => f.id === id), city = code => sk.airports.find(a => a.code === code).city;
    const legs = sk.bookings.filter(b => b.status === 'ticketed').map(b => ({id:b.id, first:flight(b.segments[0]), last:flight(b.segments.at(-1))})).sort((a, b) => Date.parse(a.first.departs_at) - Date.parse(b.first.departs_at));
    for (const out of legs) {
      const back = legs.find(x => x.first.origin === out.last.dest && x.last.dest === out.first.origin && Date.parse(x.first.departs_at) > Date.parse(out.last.arrives_at));
      if (!back || Date.parse(back.first.departs_at) - Date.parse(out.last.arrives_at) > 30 * 86400000) continue;
      const hotels = hb.hotels.filter(h => h.city === city(out.last.dest)); if (!hotels.length) continue;
      const on = value => new Intl.DateTimeFormat('en-CA', {timeZone:hotels[0].timezone}).format(new Date(value)), lands = on(out.last.arrives_at), leaves = on(back.first.departs_at);
      const near = (day, n) => new Date(Date.parse(day) + n * 86400000).toISOString().slice(0, 10);
      const own = hb.reservations.filter(r => r.status === 'confirmed' && hotels.some(h => h.id === r.hotel_id) && r.check_in >= near(lands, -2) && r.check_out <= near(leaves, 2)).sort((a, b) => a.check_in < b.check_in ? -1 : 1);
      if (!own.length) continue;
      stays++;
      if (own[0].check_in !== lands || own.at(-1).check_out !== leaves) errors.push(member + ': ' + own.map(r => r.id).join(', ') + ' is ' + own[0].check_in + ' to ' + own.at(-1).check_out + ', but ' + out.id + ' lands ' + lands + ' and ' + back.id + ' leaves ' + leaves);
    }
  }
  return {stays, errors};
}

// Repeated values: rows of one type in one account whose compared value is identical.
// Fixed intervals: within one account and type (at least 8 rows), the share of consecutive gaps equal to the most common gap.
function quality(rows) {
  const groups = {};
  for (const r of rows) (groups[r.app + '.' + r.type] = groups[r.app + '.' + r.type] || []).push(r);
  const repeated = [], intervals = [];
  for (const [type, list] of Object.entries(groups).sort()) {
    const bySeed = list.reduce((m, r) => ((m[r.seed] = m[r.seed] || []).push(r), m), {});
    let dup = 0;
    for (const seedRows of Object.values(bySeed)) {
      const seen = new Map();
      for (const r of seedRows) seen.set(r.value, (seen.get(r.value) || 0) + 1);
      for (const n of seen.values()) if (n > 1) dup += n - 1;
    }
    repeated.push({type, rows:list.length, repeated_rows:dup, share:+(dup / list.length).toFixed(3)});
    let worst = null;
    for (const [seed, seedRows] of Object.entries(bySeed)) {
      if (seedRows.length < 8) continue;
      const t = seedRows.map(r => Date.parse(r.at)).sort((a, b) => a - b), gaps = t.slice(1).map((x, i) => Math.round((x - t[i]) / 60000));
      const counts = gaps.reduce((m, g) => m.set(g, (m.get(g) || 0) + 1), new Map());
      const [gap, n] = [...counts.entries()].sort((a, b) => b[1] - a[1])[0], share = n / gaps.length;
      if (!worst || share > worst.share) worst = {seed, gap_minutes:gap, share:+share.toFixed(3), gaps:gaps.length};
    }
    if (worst) intervals.push({type, ...worst, periodic:PERIODIC[type] || null, flagged:worst.share > 0.5 && !PERIODIC[type]});
  }
  return {repeated, intervals};
}

function report(results, {rows, errors, fields}) {
  const stays = trips(results);
  const inside = rows.filter(r => r.day >= FROM && r.day <= TO), before = rows.filter(r => r.day < FROM), after = rows.filter(r => r.day > TO);
  const distinct = list => new Set(list.map(r => r.day)).size;
  const by = (list, f) => list.reduce((m, r) => { const k = f(r); (m[k] = m[k] || []).push(r); return m; }, {});
  const {repeated, intervals} = quality(inside);
  return {
    scope:'Environment dataset coverage of Waypoint, Skyline and Harbor (proposal #193), counted over the records Core holds after env.load_seed of every corpus seed',
    timezone:ZONE, window:[FROM, TO], date_fields:fields, undated:UNDATED,
    corpus:results.map(r => ({app:r.appId, seeds:r.loaded.length, records:r.loaded.reduce((n, s) => n + s.records, 0), files:r.loaded.map(s => ({file:'apps/' + r.appId + '/data/corpus/' + s.file, sha256:s.sha256, records:s.records}))})),
    dated_rows:rows.length, in_window:inside.length, before_window:before.length, after_window:after.length,
    distinct_dates:{global:distinct(inside), ...Object.fromEntries(APPS.map(a => [a, distinct(inside.filter(r => r.app === a))]))},
    earliest:inside.map(r => r.day).sort()[0], latest:inside.map(r => r.day).sort().at(-1),
    by_type:Object.fromEntries(Object.entries(by(rows, r => r.app + '.' + r.type)).sort().map(([k, list]) => [k, {total:list.length, in_window:list.filter(r => r.day >= FROM && r.day <= TO).length, distinct_dates:distinct(list.filter(r => r.day >= FROM && r.day <= TO))}])),
    by_seed:Object.fromEntries(Object.entries(by(inside, r => r.seed)).sort().map(([k, list]) => [k, {rows:list.length, distinct_dates:distinct(list)}])),
    by_kind:Object.fromEntries(Object.entries(by(inside, r => r.kind)).map(([k, list]) => [k, list.length])),
    by_source:Object.fromEntries(Object.entries(inside.flatMap(r => r.sources).reduce((m, s) => (m[s] = (m[s] || 0) + 1, m), {})).sort()),
    monthly:months.map(m => {
      const list = inside.filter(r => r.day.startsWith(m)), row = {month:m, rows:list.length, distinct_dates:distinct(list)};
      for (const a of APPS) { const l = list.filter(r => r.app === a); row[a] = {rows:l.length, distinct_dates:distinct(l)}; }
      for (const k of ['real', 'mixed', 'synthetic']) row[k] = list.filter(r => r.kind === k).length;
      return row;
    }),
    gaps:{months_without_rows:Object.fromEntries(APPS.map(a => [a, months.filter(m => !inside.some(r => r.app === a && r.day.startsWith(m)))])),
      days_in_window:730, days_with_rows:distinct(inside), days_with_rows_by_app:Object.fromEntries(APPS.map(a => [a, distinct(inside.filter(r => r.app === a))]))},
    quality:{repeated, intervals, flagged_intervals:intervals.filter(x => x.flagged).map(x => x.type)},
    trip_plans:require('./plans.json').plans,
    trip_stays:stays.stays,
    errors:[...errors, ...stays.errors]
  };
}

// Real share per App: every provenance row, by record kind and by month. A row without a date of its
// own (an airport, a chart row, a hotel, a partner, a traveller) is counted under "No date"; a flight is
// counted in the month it departs.
const NAMES = {waypoint:'Waypoint', skyline:'Skyline', harbor:'Harbor'};
const kindOf = type => type.startsWith('ledger_') ? 'ledger' : type.startsWith('notice_') ? 'notice' : type === 'partner_transfer' || type === 'household_combine' ? 'transfer' : type;
function realShare({appId, loaded, prov}) {
  const tally = () => ({real:0, mixed:0, synthetic:0});
  const by = Object.fromEntries(Object.entries(prov.record_kinds).map(([k, scope]) => [k, {kind:scope, rows:0, ...tally(), reasons:{}, sources:{}, distinct:new Set(), before:tally(), after:tally(), undated:tally(),
    months:Object.fromEntries(months.map(m => [m, tally()]))}]));
  // Every labelled row is a record the loaded seed holds, and every record of these kinds is labelled.
  const held = new Set(loaded.flatMap(s => [...TYPES[appId](s.data).map(x => x[1]), ...(s.data.partners || []).map(x => 'partner:' + x.id), ...(s.data.airports || []).map(x => 'airport:' + x.code),
    ...(s.data.flights || []).map(x => 'flight:' + x.id), ...(s.data.award_chart || []).map(x => 'chart:' + (x.category ? 'category-' + x.category : x.origin + '-' + x.dest + '-' + x.cabin)),
    ...(s.data.hotels || []).map(x => 'hotel:' + x.id), ...(s.data.passengers || []).map(x => 'passenger:' + x.id), ...(s.data.payment_labels || []).map(x => 'payment_label:' + x),
    ...(s.data.charges || []).map(x => 'charge:' + x.id)].map(r => s.seed + '|' + r)));
  const labelled = new Set(prov.rows.map(r => r.seed + '|' + r.record));
  assert.equal(labelled.size, prov.rows.length, appId + ': a record is labelled twice');
  for (const k of held) assert.ok(labelled.has(k), appId + ': no provenance row for ' + k);
  for (const k of labelled) assert.ok(held.has(k), appId + ': provenance row without a loaded record ' + k);
  for (const r of prov.rows) {
    const t = by[kindOf(r.type)], day = r.date ? dayIn(r.date) : null;
    assert.ok(r.kind === 'real' || prov.reasons[r.reason], appId + ': ' + r.record + ' is not real and gives no reason');
    t.rows++; t[r.kind]++; t.distinct.add(t.kind === 'public' ? r.record : r.seed + '|' + r.record);
    if (r.reason) t.reasons[r.reason] = (t.reasons[r.reason] || 0) + 1;
    for (const src of r.sources) t.sources[src] = (t.sources[src] || 0) + 1;
    const cell = !day ? t.undated : day < FROM ? t.before : day > TO ? t.after : t.months[day.slice(0, 7)];
    cell[r.kind]++;
  }
  for (const t of Object.values(by)) t.distinct = t.distinct.size;
  const total = tally(), scope = {public:{rows:0, ...tally()}, personal:{rows:0, ...tally()}};
  for (const t of Object.values(by)) for (const k of Object.keys(total)) { total[k] += t[k]; scope[t.kind][k] += t[k]; scope[t.kind].rows += t[k]; }
  return {app:appId, rows:prov.rows.length, ...total, by_scope:scope, reasons:prov.reasons, by_kind:by};
}
function realShareMarkdown(a) {
  const L = [], pct = (n, d) => d ? (100 * n / d).toFixed(1) + '%' : 'n/a', cell = c => c.real + c.mixed + c.synthetic ? c.real + ' / ' + c.mixed + ' / ' + c.synthetic : '·';
  const t = (head, body) => { L.push('| ' + head.join(' | ') + ' |', '| ' + head.map(() => '---').join(' | ') + ' |', ...body.map(r => '| ' + r.join(' | ') + ' |'), ''); };
  const kinds = Object.entries(a.by_kind), pub = a.by_scope.public;
  L.push('# ' + NAMES[a.app] + ': real share of the 2025-2026 dataset', '',
    'Generated by `node examples/workflows/points-trip/dataset/coverage.cjs --write` from [`provenance.json`](provenance.json); do not edit by hand. ' +
    'It counts every row of the provenance file: ' + a.rows + ' rows, of which ' + a.real + ' real (' + pct(a.real, a.rows) + '), ' + a.mixed + ' mixed (' + pct(a.mixed, a.rows) + ') and ' + a.synthetic + ' synthetic (' + pct(a.synthetic, a.rows) + '). ' +
    'Of the ' + pub.rows + ' rows of public kinds, ' + pub.real + ' are real and ' + pub.mixed + ' mixed (' + pct(pub.real + pub.mixed, pub.rows) + ' real or mixed).', '',
    '- **Real**: the record states facts from a collected page.',
    '- **Mixed**: a record that joins collected facts (an airport of the open register, a federal holiday date) with generated parts; the row names the generated fields or gives the reason.',
    '- **Synthetic**: generated.',
    '- **Public** kinds describe the program (what its site shows to anyone); **personal** kinds are one fictional member\'s records.', '',
    'The approved plan for this Environment lists "Data and image collection: N/A. No external data or images" and three invented programs, so the programs\' own tables (flights, award prices, hotels, transfer terms) are generated. ' +
    'The reason each kind is not real is given below and on every row of the provenance file (`reason`).', '');
  L.push('## By record kind', '');
  t(['Record kind', 'Public or personal', 'Rows', 'Distinct records', 'Real', 'Mixed', 'Synthetic', 'Real share', 'Real or mixed', 'Sources'],
    kinds.map(([k, v]) => ['`' + k + '`', v.kind, v.rows, v.distinct, v.real, v.mixed, v.synthetic, pct(v.real, v.rows), pct(v.real + v.mixed, v.rows), Object.keys(v.sources).sort().map(x => '`' + x + '`').join(', ')]));
  L.push('A row is one record in one seed. A public record that several seeds repeat (an airport, a flight, a chart row, a hotel, a partner, a bonus) is one distinct record with several rows.', '');
  L.push('## Why a kind is not real', '');
  t(['Record kind', 'Rows not real', 'Reason'], kinds.flatMap(([k, v]) => Object.entries(v.reasons).map(([id, n]) => ['`' + k + '`', n, a.reasons[id] + ' (`' + id + '`)'])));
  L.push('## By record kind and month', '',
    'Each cell is real / mixed / synthetic; a dot means no rows. Dates are counted in ' + ZONE + '.' + (a.app === 'skyline' ? ' A flight is counted in the month it departs; flights after 2026 are the ones booked trips fly in 2027.' : ''), '');
  const line = (label, pick) => [label, ...kinds.map(([, v]) => cell(pick(v))), cell(kinds.reduce((sum, [, v]) => { const c = pick(v); for (const k of ['real', 'mixed', 'synthetic']) sum[k] += c[k]; return sum; }, {real:0, mixed:0, synthetic:0}))];
  t(['Month', ...kinds.map(([k]) => '`' + k + '`'), 'All kinds'], [line('Before 2025', v => v.before), ...months.map(m => line(m, v => v.months[m])), line('After 2026', v => v.after), line('No date', v => v.undated),
    line('**Total**', v => v)]);
  return L.join('\n');
}

function markdown(s) {
  const L = [];
  const t = (head, body) => { L.push('| ' + head.join(' | ') + ' |', '| ' + head.map(() => '---').join(' | ') + ' |', ...body.map(r => '| ' + r.join(' | ') + ' |'), ''); };
  L.push('# Points and awards: 2025-2026 dataset coverage', '',
    'Generated by `node examples/workflows/points-trip/dataset/coverage.cjs --write`; do not edit by hand. ' + s.scope + '. Dates are counted in ' + s.timezone + ' after normalizing each timestamp. Window ' + s.window[0] + ' to ' + s.window[1] + '.', '',
    '## Totals', '',
    '- Seeds loaded: ' + s.corpus.map(c => c.app + ' ' + c.seeds + ' (' + c.records + ' App records)').join(', ') + '. Each was loaded with `env.load_seed` on its own run and read back equal with `env.snapshot`.',
    '- Dated rows (App records plus ledger entries): ' + s.dated_rows + '; in the window ' + s.in_window + ', before it ' + s.before_window + ' (December 2024, and Hannah\'s opening Harbor balance from May 2024), after it ' + s.after_window + '.',
    '- Distinct dates in the window: **' + s.distinct_dates.global + ' of 730** (Waypoint ' + s.distinct_dates.waypoint + ', Skyline ' + s.distinct_dates.skyline + ', Harbor ' + s.distinct_dates.harbor + '). Earliest ' + s.earliest + ', latest ' + s.latest + '.',
    '- By provenance (rows in the window): ' + Object.entries(s.by_kind).map(([k, n]) => k + ' ' + n).join(', ') + '. Labels: mixed = a fictional member\'s booking, notice or ledger entry for a trip dated by a real federal holiday; synthetic = generated. No row states an observed real-world record.',
    '- Trips with a Harbor stay between two booked directions: ' + s.trip_stays + '; each stay starts the day the outbound lands and ends the day the return leaves, also after an accepted schedule change.',
    '- Errors: ' + (s.errors.length ? s.errors.join('; ') : 'none') + '.', '');
  L.push('## Real share', '', 'Every record of every kind, counted from each App\'s provenance file (the counts above are the dated rows only). The tables by record kind and by month, with the reason each kind is not real, are in the linked reports.', '');
  t(['App', 'Rows', 'Real', 'Mixed', 'Synthetic', 'Public rows', 'Public real or mixed', 'By record kind and month'],
    s.real_share.map(a => [NAMES[a.app], a.rows, a.real, a.mixed, a.synthetic, a.by_scope.public.rows, a.by_scope.public.real + a.by_scope.public.mixed + ' (' + (100 * (a.by_scope.public.real + a.by_scope.public.mixed) / a.by_scope.public.rows).toFixed(1) + '%)',
      '[`apps/' + a.app + '/data/real-share.md`](../../apps/' + a.app + '/data/real-share.md)']));
  L.push('## Monthly coverage', '');
  t(['Month', 'Rows', 'Distinct dates', 'Waypoint rows / dates', 'Skyline rows / dates', 'Harbor rows / dates', 'Mixed', 'Synthetic'],
    s.monthly.map(m => [m.month, m.rows, m.distinct_dates, m.waypoint.rows + ' / ' + m.waypoint.distinct_dates, m.skyline.rows + ' / ' + m.skyline.distinct_dates, m.harbor.rows + ' / ' + m.harbor.distinct_dates, m.mixed, m.synthetic]));
  L.push('Months with no rows: ' + Object.entries(s.gaps.months_without_rows).map(([a, list]) => a + ' ' + (list.length ? list.join(', ') : 'none')).join('; ') + '. ' + s.gaps.days_with_rows + ' of ' + s.gaps.days_in_window + ' days in the window have at least one row (Waypoint ' + s.gaps.days_with_rows_by_app.waypoint + ', Skyline ' + s.gaps.days_with_rows_by_app.skyline + ', Harbor ' + s.gaps.days_with_rows_by_app.harbor + '). Skyline and Harbor rows cluster around bookings, trips and program events; card purchases make Waypoint the daily source.', '');
  L.push('## Accounts', '');
  t(['Seed', 'Rows in window', 'Distinct dates'], Object.entries(s.by_seed).map(([k, v]) => [k, v.rows, v.distinct_dates]));
  L.push('## Row types and date fields', '');
  t(['Type', 'Date field', 'Total', 'In window', 'Distinct dates'], Object.entries(s.by_type).map(([k, v]) => [k, s.date_fields[k], v.total, v.in_window, v.distinct_dates]));
  L.push('Not counted (no own date): ' + Object.entries(s.undated).map(([a, x]) => a + ': ' + x).join('; ') + '.', '');
  L.push('## Quality checks', '', 'Repeated values: rows of one type in one account whose content is identical apart from IDs and times (card purchases compare their description, which includes the amount, and points).', '');
  t(['Type', 'Rows', 'Repeated rows', 'Share'], s.quality.repeated.map(x => [x.type, x.rows, x.repeated_rows, x.share]));
  L.push('Fixed intervals: for each type, the account whose consecutive gaps are most often the same gap (types with at least 8 rows in an account).', '');
  t(['Type', 'Account', 'Most common gap (minutes)', 'Share of gaps', 'Periodic by design', 'Flagged'], s.quality.intervals.map(x => [x.type, x.seed, x.gap_minutes, x.share, x.periodic || '', x.flagged ? 'yes' : 'no']));
  L.push('Flagged (more than half the gaps equal, not periodic by design): ' + (s.quality.flagged_intervals.length ? s.quality.flagged_intervals.join(', ') : 'none') + '.', '');
  L.push('## Trip plans changed or not booked', '', 'A trip is booked both ways for every traveler or not at all: `build.cjs` quotes both directions first and books only when the points cover them, after the transfers the member would make (from Waypoint, the household\'s pooled points, or waiting for a transfer bonus) or after switching business to economy. These plans changed or were not booked ([`plans.json`](../../examples/workflows/points-trip/dataset/plans.json)):', '');
  t(['Member', 'Trip', 'Depart / return', 'Travelers', 'Planned cabins', 'Outcome', 'Why'], s.trip_plans.map(x => [x.member, x.trip, x.depart + ' / ' + x.return, x.travelers, x.cabins, x.outcome, x.detail]));
  L.push('## Sources', '');
  t(['Source', 'Rows in window citing it'], Object.entries(s.by_source).map(([k, n]) => [k, n]));
  L.push('The collected source (URL, capture time, SHA-256, facts used) is in [`sources.json`](../../examples/workflows/points-trip/dataset/sources.json); `points-generator` is the scripted simulation in [`build.cjs`](../../examples/workflows/points-trip/dataset/build.cjs).', '');
  L.push('## Corpus files', '');
  t(['File', 'Records', 'SHA-256'], s.corpus.flatMap(c => c.files.map(f => ['`' + f.file + '`', f.records, '`' + f.sha256.slice(0, 16) + '…`'])));
  return L.join('\n');
}

(async () => {
  const state = fs.mkdtempSync(path.join(os.tmpdir(), 'pale-points-coverage-'));
  try {
    const results = [];
    for (const a of APPS) results.push(await loadApp(a, path.join(state, a)));
    const summary = report(results, count(results));
    summary.real_share = results.map(realShare);
    if (process.argv.includes('--write')) {
      fs.writeFileSync(path.join(__dirname, 'coverage.json'), JSON.stringify(summary, null, 2) + '\n');
      fs.writeFileSync(path.join(root, 'docs/validation/points-and-awards-dataset-coverage.md'), markdown(summary) + '\n');
      for (const a of summary.real_share) fs.writeFileSync(path.join(root, 'apps', a.app, 'data/real-share.md'), realShareMarkdown(a) + '\n');
    }
    const {monthly, by_type, by_seed, quality:q, date_fields, real_share, ...head} = summary;
    console.log(JSON.stringify({...head, corpus:summary.corpus.map(c => ({app:c.app, seeds:c.seeds, records:c.records})),
      months_covered:Object.fromEntries(APPS.map(a => [a, 24 - summary.gaps.months_without_rows[a].length])),
      real_share:real_share.map(a => ({app:a.app, rows:a.rows, real:a.real, mixed:a.mixed, synthetic:a.synthetic, public:a.by_scope.public})), flagged_intervals:q.flagged_intervals}, null, 1));
    if (summary.errors.length) process.exitCode = 1;
  } finally { fs.rmSync(state, {recursive:true, force:true}); }
})().catch(e => { console.error(e); process.exit(1); });
