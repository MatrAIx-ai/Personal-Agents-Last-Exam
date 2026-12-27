'use strict';
// Builds the evaluation dataset (seed 20250101): Nadia Brennan's account replayed as one ordered log (scripts/gen/story.cjs)
// through the App's own handlers, with the seeded-direct inserts of the records no operation creates, up to the default
// clock and on to the end of the window. Writes data/default-seed.json (2026-11-18T09:00:00-07:00), data/end-seed.json
// (2026-12-31T21:00:00-07:00), examples/schedule.json (the log after the default clock) and data/text/briefs.json; reads
// data/text/bank.json (drafted text by key; a missing key gets a neutral placeholder and is counted) and data/sources/*.json.
// The seed schema and validateSeed run at every month start and at both clocks; afterwards the seeds are re-validated at
// 2027-12-31, the pinned facts are checked on the default seed (scripts/check-pinned.cjs), and replaying the schedule on
// the default seed through the test harness must give the end seed byte for byte. A post-pass sets seeded: true on every
// activity entry.
//   node scripts/generate-dataset.cjs [--check-only] [--strict] [--clock ISO --out FILE] [--text-dir DIR]
//     --check-only   run every check and print the summary, write nothing
//     --strict       also validate after every committed step (slow)
//     --clock, --out stop the log at another clock and write that state to FILE (a prefix of the full run)
//     --text-dir     read bank.json from DIR instead of data/text (only with --check-only or --out, for comparisons)
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const c = require('../src/common.cjs');
const model = require('../src/model.cjs');
const plugin = require('../plugin.cjs');
const {zone} = c;
const {SEEDS, label} = require('./paths.cjs');
const story = require('./gen/story.cjs');
const {createText} = require('./gen/text.cjs');
const sources = require('./gen/sources.cjs');
const schedule = require('./gen/schedule.cjs');

const root = path.resolve(__dirname, '..');
const has = flag => process.argv.includes(flag);
const arg = flag => { const i = process.argv.indexOf(flag); return i > 0 && i + 1 < process.argv.length ? process.argv[i + 1] : null; };
const sha256 = s => crypto.createHash('sha256').update(s).digest('hex');
const SEED_LIMIT = 1500000, LINE_LIMIT = 1900000, DATASET_BUDGET = 80 * 1024, LATER = '2027-12-31T23:00:00-07:00';
// The proposal's ranges [§4 "Records from 2025-01-01"] and the storyline's fixed counts; counts outside them fail the run.
const RANGES = {monthly_postings:[23, 23], annual_fees:[2, 2], checkins:[550, 700], refused_checkins:[8, 15], passes:[14, 20], guests:[6, 10],
  pt_packages:[2, 2], price_notices:[2, 2], holiday_hours:[22, 22], other_hours_changes:[4, 6], announcements:[30, 40], trainers:[9, 9], clubs:[12, 12]};

function counts(data, clock) {
  const c0 = zone.parse(clock), inWindow = d => d >= '2025-01-01' && d <= '2026-12-31';
  const postings = data.charges.filter(k => (k.kind === 'dues' || k.kind === 'freeze_fee') && k.date >= '2025-01-05' && k.date <= '2026-11-05');
  const sessions = data.pt_sessions.reduce((m, s) => (m[s.state] = (m[s.state] || 0) + 1, m), {});
  const passes = data.passes.reduce((m, p) => (m[p.state] = (m[p.state] || 0) + 1, m), {});
  const notices = data.notices.reduce((m, n) => (m[n.kind] = (m[n.kind] || 0) + 1, m), {});
  return {
    monthly_postings:postings.length, freeze_fee_postings:postings.filter(k => k.kind === 'freeze_fee').length,
    annual_fees:data.charges.filter(k => k.kind === 'annual_fee').length, charges:data.charges.length, payments:data.payments.length, receipts:data.receipts.length,
    checkins:data.checkins.length, refused_checkins:data.checkins.filter(k => k.outcome === 'refused').length,
    refusal_reasons:data.checkins.filter(k => k.outcome === 'refused').reduce((m, k) => (m[k.reason] = (m[k.reason] || 0) + 1, m), {}),
    checkins_by_member:data.checkins.reduce((m, k) => (m[k.member_id] = (m[k.member_id] || 0) + 1, m), {}),
    nadia_november_admitted:data.checkins.filter(k => k.member_id === 'mbr-nadia' && k.outcome === 'admitted' && zone.localDate(k.at) >= '2026-11-01' &&
      zone.localDate(k.at) <= '2026-11-30' && zone.parse(k.at) <= c0).length,
    passes:data.passes.length, pass_states:passes, guests:data.guests.length, pt_packages:data.pt_packages.length, pt_sessions:data.pt_sessions.length, session_states:sessions,
    session_notes:data.pt_sessions.filter(s => s.note !== null).length, trainer_cancellations:sessions.cancelled_by_trainer || 0,
    price_notices:data.price_notices.length, price_index:data.price_index.length, market_facts:data.market_facts.length,
    holiday_hours:data.hours_changes.filter(h => h.holiday && h.holiday.source_id).length,
    other_hours_changes:data.hours_changes.filter(h => !(h.holiday && h.holiday.source_id)).length,
    announcements:data.announcements.length, trainers:data.trainers.length, clubs:data.clubs.length, freezes:data.freezes.length, cancellations:data.cancellations.length,
    plan_changes:data.plan_changes.length, household:data.household.length, notices:data.notices.length, notices_by_kind:notices,
    activity:data.activity.length, activity_by_actor:data.activity.reduce((m, e) => (m[e.actor] = (m[e.actor] || 0) + 1, m), {}),
    records:model.records(data).length,
    records_outside_window:model.RECORD_LISTS.reduce((n, l) => n + data[l].filter(r => {
      const d = r.date || r.visit_date || r.start || r.from || r.at || r.posted_at || r.sent_at || r.released_on || r.published_on;
      return typeof d === 'string' && !inWindow(d.slice(0, 10));
    }).length, 0)
  };
}

function loadLine(seed, clock) {
  const dataset = JSON.parse(fs.readFileSync(path.join(root, 'contribution/dataset.json'), 'utf8'));
  dataset.expected_counts = {records:model.records(seed).length, assets:0};
  const catalog = JSON.parse(fs.readFileSync(path.join(root, 'contribution/assets.catalog.json'), 'utf8'));
  const line = JSON.stringify({jsonrpc:'2.0', id:2, method:'tools/call', params:{name:'env.load_seed', arguments:{expected_version:{epoch:1, revision:0},
    request_id:'seed-load', data:seed, virtual_now:clock, bundle:{dataset, catalog, blobs:{}}}}});
  const datasetBytes = Buffer.byteLength(JSON.stringify(dataset));
  return {bytes:Buffer.byteLength(line), with_80kb_dataset:Buffer.byteLength(line) + Math.max(0, DATASET_BUDGET - datasetBytes)};
}

const postPass = data => { const out = structuredClone(data); for (const e of out.activity) e.seeded = true; return out; };
const validateAt = (data, at, binding, seedValid) => {
  if (!seedValid(data)) throw new Error('seed schema rejects the state at ' + at);
  model.validateSeed(Object.freeze({app_id:c.APP, virtual_now:at, binding}), data);
};

function generate({clock = SEEDS.end.clock, strict = false, textDir = null} = {}) {
  const fixtureBuilder = require('./minimal-fixture.cjs'), fixture = fixtureBuilder.build(), binding = fixtureBuilder.BINDING;
  const text = createText(textDir || path.join(root, 'data/text'));
  const src = sources.load(root, fixture);
  const S = story.build(root, {fixture, text, sources:src, binding});
  const seedValid = c.compile(require('../schemas/seed.schema.json'), path.join(root, 'schemas'));
  const E = S.E;
  let mark = zone.atLocal('2025-01-01', '00:00'), checks = 0;
  const monthly = step => {
    while (step.t > mark) {
      E.validate(mark, seedValid);
      checks++;
      const d = zone.localDate(mark);
      mark = zone.atLocal(zone.addMonths(d.slice(0, 7) + '-01', 1), '00:00');
    }
  };
  const committed = () => E.log.length;
  let seen = 0;
  const onStep = step => {
    monthly(step);
    if (strict && committed() > seen) { E.validate(E.now, seedValid); checks++; seen = committed(); }
  };
  const snapshots = {};
  const stops = [SEEDS.default.clock, SEEDS.end.clock].filter(x => zone.parse(x) <= zone.parse(clock));
  if (!stops.includes(clock)) stops.push(clock);
  stops.sort((a, b) => zone.parse(a) - zone.parse(b));
  for (const stop of stops) {
    E.run(zone.parse(stop), onStep);
    E.validate(zone.parse(stop), seedValid);
    checks++;
    snapshots[stop] = postPass(E.data);
  }
  return {S, E, text, src, binding, seedValid, snapshots, checks};
}

function produce({strict = false, textDir = null} = {}) {
  const G = generate({strict, textDir}), def = G.snapshots[SEEDS.default.clock], end = G.snapshots[SEEDS.end.clock];
  const summary = {generated_by:'apps/lungelot/scripts/generate-dataset.cjs', seed:require('./gen/rng.cjs').SEED, node:process.version,
    validated:G.checks + ' checkpoints (every month start and both clocks' + (strict ? ', and after every committed step' : '') + ')'};
  const files = {}, problems = [];
  for (const [name, data] of [['default', def], ['end', end]]) {
    const clock = SEEDS[name].clock;
    validateAt(data, clock, G.binding, G.seedValid);
    validateAt(data, LATER, G.binding, G.seedValid);
    const n = counts(data, clock), json = JSON.stringify(data), bytes = Buffer.byteLength(json), line = loadLine(data, clock);
    const transitions = plugin.effectiveState(data, clock).transitions.map(x => x.rule + ' ' + x.record_ids.join(','));
    const outside = Object.entries(RANGES).filter(([k, [lo, hi]]) => n[k] < lo || n[k] > hi).map(([k, [lo, hi]]) => k + ' ' + n[k] + ' (' + lo + '-' + hi + ')');
    if (name === 'default' && n.nadia_november_admitted !== 10) outside.push('Nadia has ' + n.nadia_november_admitted + ' admitted November visits by the clock, not 10');
    // A chain-wide holiday inside a club's own hours entry gives the holiday hours that day.
    for (const h of data.hours_changes.filter(x => x.club_id && x.kind === 'hours')) {
      for (const x of data.hours_changes.filter(y => y.club_id === null && y.holiday && y.kind === 'hours' && h.from <= y.from && y.from <= h.to)) {
        const got = require('../src/engines/access.cjs').hoursOn(data, h.club_id, x.from).change_id;
        if (got !== x.change_id) outside.push(h.club_id + ' on ' + x.from + ' takes its hours from ' + got + ', not the holiday entry ' + x.change_id);
      }
    }
    if (bytes > SEED_LIMIT) outside.push(name + ' seed ' + bytes + ' bytes > ' + SEED_LIMIT);
    if (line.with_80kb_dataset >= LINE_LIMIT) outside.push(name + ' env.load_seed line ' + line.with_80kb_dataset + ' bytes >= ' + LINE_LIMIT);
    problems.push(...outside.map(x => name + ': ' + x));
    files[SEEDS[name].file] = json + '\n';
    summary[name] = {file:SEEDS[name].file, clock, bytes, load_line_bytes:line.bytes, load_line_bytes_with_80kb_dataset:line.with_80kb_dataset,
      validate_seed:'passes at ' + clock + ' and at ' + LATER, transitions_due_at_clock:transitions, counts:n, outside_ranges:outside};
  }
  // The schedule and the determinism replay.
  const sched = schedule.build(G.E.log, SEEDS.default.clock);
  const replayed = schedule.replay(def, sched, SEEDS.default.clock);
  const same = JSON.stringify(replayed.data) === JSON.stringify(end);
  if (!same) problems.push('replaying examples/schedule.json on the default seed does not give the end seed');
  files['examples/schedule.json'] = JSON.stringify(sched, null, 1) + '\n';
  summary.schedule = {events:sched.events.length, member_actions:sched.storyline_member_actions.length,
    event_types:[...new Set(sched.events.map(e => e.operation))].sort(), named_events:sched.events.map(e => e.event_id).filter(id => id.startsWith('evt-')),
    replay_equals_end_seed:same};
  // Pinned facts on the default seed (scripts/check-pinned.cjs).
  try {
    const rows = require('./check-pinned.cjs').checkPinned(def, {defaultSeed:true});
    summary.pinned = {passed:rows.length, failed:0};
  } catch (e) {
    summary.pinned = {passed:null, failed:1, error:e.message};
    problems.push('check-pinned: ' + e.message);
  }
  try {
    summary.examples = require('./gen/examples.cjs').check(def);
    if (summary.examples.failed) problems.push(summary.examples.failed + ' pinned example rows fail on the default seed');
  } catch (e) {
    summary.examples = {error:e.message};
    problems.push('examples: ' + e.message);
  }
  const briefs = G.text.briefsFile();
  files['data/text/briefs.json'] = JSON.stringify(briefs, null, 1) + '\n';
  summary.text = G.text.summary();
  summary.sources = G.src.used;
  summary.routine = G.S.stats;
  summary.sha256 = Object.fromEntries(Object.entries(files).map(([k, v]) => [k, sha256(v)]));
  summary.problems = problems;
  return {files, summary};
}

function main() {
  const textDir = arg('--text-dir') ? path.resolve(arg('--text-dir')) : null;
  if (textDir && !has('--check-only') && !arg('--out')) throw new Error('--text-dir is for comparisons: use it with --check-only or --clock and --out');
  if (arg('--clock')) {
    const clock = zone.iso(zone.parse(arg('--clock'))), out = arg('--out');
    const G = generate({clock, strict:has('--strict'), textDir}), data = G.snapshots[clock];
    const json = JSON.stringify(data) + '\n';
    if (out) fs.writeFileSync(path.resolve(out), json);
    console.log(JSON.stringify({clock, bytes:Buffer.byteLength(json), sha256:sha256(json), counts:counts(data, clock), text:G.text.summary(),
      out:out ? label(out) : null}, null, 1));
    return;
  }
  const {files, summary} = produce({strict:has('--strict'), textDir});
  if (!has('--check-only') && !summary.problems.length) {
    fs.mkdirSync(path.join(root, 'data/text'), {recursive:true});
    for (const [rel, body] of Object.entries(files)) fs.writeFileSync(path.join(root, rel), body);
  }
  console.log(JSON.stringify(summary, null, 1));
  const d = summary.default, e = summary.end;
  console.log((summary.problems.length ? 'FAIL' : 'PASS') + ' dataset: default ' + d.bytes + ' bytes, ' + d.counts.records + ' records, ' + d.counts.checkins + ' check-ins (' +
    d.counts.refused_checkins + ' refused); end ' + e.bytes + ' bytes, ' + e.counts.records + ' records, ' + e.counts.checkins + ' check-ins (' + e.counts.refused_checkins +
    ' refused); schedule ' + summary.schedule.events + ' events and ' + summary.schedule.member_actions + ' member actions, replay ' +
    (summary.schedule.replay_equals_end_seed ? 'equals' : 'differs from') + ' the end seed; pinned ' + summary.pinned.passed + '; text ' + summary.text.from_bank + '/' +
    summary.text.briefs + ' from the bank, ' + summary.text.missing + ' missing' + (summary.problems.length ? '; problems: ' + summary.problems.join('; ') : '') +
    (has('--check-only') || summary.problems.length ? ' (nothing written)' : ''));
  if (summary.problems.length) process.exitCode = 1;
}

if (require.main === module) {
  try { main(); } catch (e) { console.error(e.stack || e.message); process.exit(1); }
}
module.exports = {generate, produce, counts, RANGES};
