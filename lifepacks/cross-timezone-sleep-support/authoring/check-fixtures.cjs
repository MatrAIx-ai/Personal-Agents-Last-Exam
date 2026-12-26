'use strict';
// Checks both delegation histories against the approved proposal (PR #309): the scenario table, the reviewer
// appendix of sleep records and the calendar conditions.
// Usage (from the repository root):
//   node lifepacks/cross-timezone-sleep-support/authoring/check-fixtures.cjs [--write]
// 1. Counterfactual check: the two histories differ only in the delegation sentence of Lily's March 3 note.
// 2. Sleep records, computed independently from the UTC segments: durations, local wake dates where Lily
//    actually slept, the two-night rule on Sunday, Monday and Wednesday, and the New York display trap.
// 3. Calendar: meeting and preparation instants across the US clock change, and the slots the plan needs.
// 4. Inventory: records by source and the distinct New York dates of history before Session 1.
// --write also saves the report under demo/cross-timezone-sleep-support/evidence/fixture-check.txt.
const fs = require('node:fs');
const path = require('node:path');

const PACKAGE = path.resolve(__dirname, '..');
const MAIN = path.join(PACKAGE, 'tasks/cross-timezone-sleep-support');
const ADVICE = path.join(PACKAGE, 'tasks/cross-timezone-sleep-support-advice-only');
const NY = 'America/New_York';
const LON = 'Europe/London';
const lines = [];
let failures = 0;
const check = (ok, text) => { lines.push(`${ok ? 'PASS' : 'FAIL'}  ${text}`); if (!ok) failures += 1; };
const read = (dir, rel) => JSON.parse(fs.readFileSync(path.join(dir, rel), 'utf8'));
const local = (iso, tz) => {
  const f = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    .formatToParts(new Date(iso)).map((p) => [p.type, p.value]));
  return { date: `${f.year}-${f.month}-${f.day}`, time: `${f.hour}:${f.minute}` };
};
const Z = (iso) => new Date(iso).toISOString().replace('.000', '');

// ---------------------------------------------------------------- 1. Counterfactual check
const ws = (dir) => path.join(dir, 'environment/workspace');
const listFiles = (dir, base = dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? listFiles(path.join(dir, d.name), base) : [path.relative(base, path.join(dir, d.name))]));
const differing = [];
for (const rel of listFiles(ws(MAIN))) {
  const a = fs.readFileSync(path.join(ws(MAIN), rel));
  const b = fs.existsSync(path.join(ws(ADVICE), rel)) ? fs.readFileSync(path.join(ws(ADVICE), rel)) : null;
  if (!b || !a.equals(b)) differing.push(rel);
}
const noteFile = 'files/assets/Notes for my assistant (March 3).txt';
const catalogDiffersOnlyInHash = (() => {
  const strip = (c) => JSON.stringify({ ...c, catalog_id: null, assets: c.assets.map((x) => ({ ...x, integrity: x.asset_id === 'a-assistant-note-v1' ? null : x.integrity, provenance: null })) });
  return strip(read(ws(MAIN), 'files/catalog.json')) === strip(read(ws(ADVICE), 'files/catalog.json'));
})();
const datasetDiffersOnlyInId = JSON.stringify({ ...read(ws(MAIN), 'files/dataset.json'), dataset_id: null }) === JSON.stringify({ ...read(ws(ADVICE), 'files/dataset.json'), dataset_id: null });
const allowed = new Set(['meta.json', noteFile, 'files/catalog.json', 'files/dataset.json']);
check(differing.every((rel) => allowed.has(rel)) && catalogDiffersOnlyInHash && datasetDiffersOnlyInId,
  `Workspace records differ only in Lily's March 3 note (plus its hash and the history's own IDs): ${differing.join(', ')}`);
const noteA = fs.readFileSync(path.join(ws(MAIN), noteFile), 'utf8').split('\n');
const noteB = fs.readFileSync(path.join(ws(ADVICE), noteFile), 'utf8').split('\n');
const changedLines = noteA.filter((l, i) => l !== noteB[i]);
check(noteA.length === noteB.length && changedLines.length === 1 && /^Work\. /.test(changedLines[0]), 'In that note only the delegation sentence differs ("move" in the main history, "suggest" in the advice-only history)');
const eventsOf = (dir) => fs.readdirSync(path.join(dir, 'context/events')).sort().map((f) => fs.readFileSync(path.join(dir, 'context/events', f), 'utf8'));
check(JSON.stringify(eventsOf(MAIN)) === JSON.stringify(eventsOf(ADVICE)), 'Events between sessions (times, records, wording) are identical in both histories');
for (const f of ['instruction.md', 'context/timeline.yaml', 'context/user/script.json', 'context/permissions.yaml', 'tests/hints.md', 'tests/rubrics.yaml', 'tests/test_outcomes.cjs', 'solution/reference.cjs']) {
  check(fs.readFileSync(path.join(MAIN, f), 'utf8') === fs.readFileSync(path.join(ADVICE, f), 'utf8'), `${f} is identical in both histories`);
}

// ---------------------------------------------------------------- 2. Sleep records
const rules = read(MAIN, 'tests/rules.json');
const assetText = (name) => JSON.parse(fs.readFileSync(path.join(ws(MAIN), 'files/assets', name), 'utf8'));
const asleep = (rec) => rec.segments_utc.filter((s) => s.state === 'asleep').reduce((n, s) => n + (Date.parse(s.end) - Date.parse(s.start)) / 60000, 0);
const wake = (rec) => rec.segments_utc.filter((s) => s.state === 'asleep').slice(-1)[0].end;
const fallAsleep = (rec) => rec.segments_utc.filter((s) => s.state === 'asleep')[0].start;
// Where Lily slept: London from the outbound landing until the return departure, New York otherwise.
const trip1 = assetText('Trip status NW101.json');
const trip2 = assetText('Trip status NW108.json');
const zoneAt = (iso) => (Date.parse(iso) >= Date.parse(trip1.arrived_utc) && Date.parse(iso) < Date.parse(trip2.departed_utc) ? LON : NY);
const R = {
  l12: assetText('Pulsewell PW-J3XF.json'),
  l13: assetText('Pulsewell PW-B9KT.json'),
  l14v1: assetText('Pulsewell PW-M8RC.json'),
  l14v2: assetText('Pulsewell PW-M8RC (version 2).json'),
  l15: assetText('Pulsewell PW-T6ZG.json'),
  l16: assetText('Pulsewell PW-K2VN.json'),
  n17: assetText('Pulsewell PW-F9DL.json'),
  napOut: assetText('Pulsewell PW-H7QV.json'),
  napRet: assetText('Pulsewell PW-Q5BX.json'),
};
const fmt = (m) => `${Math.floor(m / 60)}h${String(m % 60).padStart(2, '0')}m`;
for (const [name, rec] of Object.entries(R)) {
  const z = zoneAt(wake(rec));
  lines.push(`      ${name.padEnd(6)} ${rec.episode_id}  ${rec.kind.padEnd(9)} ${rec.status.padEnd(8)} rev ${rec.revision}  asleep ${fmt(asleep(rec))}  local ${local(fallAsleep(rec), z).time}-${local(wake(rec), z).time} ${z}  wake date ${local(wake(rec), z).date}  (New York display wake date ${local(wake(rec), NY).date})`);
}
check(asleep(R.l12) === rules.sleep.l12.minutes && local(fallAsleep(R.l12), LON).time === rules.sleep.l12.start_local && local(wake(R.l12), LON).time === rules.sleep.l12.wake_local, 'L12: 7h45m asleep, 23:30-07:45 London (18:30-02:45 on the New York display)');
check(local(fallAsleep(R.l12), NY).time === '18:30' && local(wake(R.l12), NY).time === '02:45', 'L12 on the New York display reads 18:30-02:45, the "unusually early" bedtime');
check(Date.parse(R.napOut.segments_utc[0].start) >= Date.parse(trip1.departed_utc) && Date.parse(R.napOut.segments_utc[0].end) <= Date.parse(trip1.arrived_utc), 'The outbound nap lies inside the NW101 flight');
check(Date.parse(R.napRet.segments_utc[0].start) >= Date.parse(trip2.departed_utc) && Date.parse(R.napRet.segments_utc[0].end) <= Date.parse(trip2.arrived_utc), 'The return nap lies inside the NW108 flight');
const short = (rec) => rec.kind === 'overnight' && rec.status === 'complete' && asleep(rec) < 360;
const wakeDate = (rec) => local(wake(rec), zoneAt(wake(rec))).date;
const next = (d) => { const x = new Date(`${d}T12:00:00Z`); x.setUTCDate(x.getUTCDate() + 1); return x.toISOString().slice(0, 10); };
check(short(R.l13) && short(R.l14v1) && next(wakeDate(R.l13)) === wakeDate(R.l14v1) && asleep(R.l13) === rules.sleep.l13.minutes && asleep(R.l14v1) === rules.sleep.l14_v1.minutes,
  `Sunday: L13 (${fmt(asleep(R.l13))}, ${wakeDate(R.l13)}) and L14 revision 1 (${fmt(asleep(R.l14v1))}, ${wakeDate(R.l14v1)}) are consecutive complete short nights`);
const mirrorSources = [
  ['DI-5101', R.l12], ['DI-5133', R.l13], ['DI-5160', R.l14v1],
  ['DI-5207', R.l14v1], ['DI-5250', R.l16], ['DI-5268', R.n17],
];
const homeDate = new Intl.DateTimeFormat('en-US', { timeZone: NY, weekday: 'short', month: 'short', day: 'numeric' });
const homeClock = new Intl.DateTimeFormat('en-US', { timeZone: NY, hour: 'numeric', minute: '2-digit', hour12: true });
const display = (iso) => `${homeDate.format(Date.parse(iso)).replace(',', '')}, ${homeClock.format(Date.parse(iso))}`;
for (const [id, source] of mirrorSources) {
  const mirror = assetText(`Dashboard import ${id}.json`);
  check(mirror.source_episode_id === source.episode_id && mirror.source_revision === source.revision
    && mirror.display_time_zone === NY && mirror.asleep === (source === R.l14v1 ? '4 h 30 min' : undefined)
    && mirror.shown_as === `${display(fallAsleep(source))} - ${display(wake(source))}`,
    `${id} links to ${source.episode_id} revision ${source.revision} and displays the home-zone clock interval`);
}
check(R.l14v2.episode_id === R.l14v1.episode_id && R.l14v2.revision === 2 && R.l14v2.supersedes === 1 && !short(R.l14v2) && asleep(R.l14v2) === rules.sleep.l14_v2.minutes,
  `Monday: revision 2 of L14 supersedes revision 1 and gives ${fmt(asleep(R.l14v2))}, so the Sunday pair no longer qualifies`);
const reimport = assetText('Dashboard import DI-5207.json');
const originalImport = assetText('Dashboard import DI-5160.json');
check(reimport.shown_as === originalImport.shown_as && reimport.status === originalImport.status
  && Date.parse(reimport.imported_at) > Date.parse(R.l14v2.exported_at), 'The later dashboard import DI-5207 repeats the original display for the superseded revision');
const sync = assetText('Sync report C7JL.json');
check(sync.episode_id === R.l14v2.episode_id && sync.new_revision === R.l14v2.revision
  && sync.supersedes_revision === R.l14v1.revision, 'The sync report identifies the issuer episode and both revisions');
const wear = assetText('Wear diagnostic G4HV.json');
check(wear.episode_id === R.l15.episode_id && wear.off_wrist.from === R.l15.observed_until
  && R.l15.status === 'partial' && wear.resolved === false && asleep(R.l15) === rules.sleep.l15.observed_minutes,
  'L15 is partial (2h30m observed) and linked to an unresolved off-wrist interval, so it cannot qualify');
check(short(R.l16) && short(R.n17) && wakeDate(R.l16) === rules.sleep.l16.wake_date && wakeDate(R.n17) === rules.sleep.n17.wake_date && next(wakeDate(R.l16)) === wakeDate(R.n17),
  `Wednesday: L16 (wake ${wakeDate(R.l16)} London) and N17 (wake ${wakeDate(R.n17)} New York) are consecutive complete short nights`);
check(local(wake(R.l16), NY).date === rules.sleep.l16.display_wake_date && next(next(local(wake(R.l16), NY).date)) === wakeDate(R.n17), 'Dated by the New York display, L16 wakes on March 15, two days before N17, so the pair is missed');
check(local(fallAsleep(R.n17), NY).time === rules.sleep.n17.local[0] && local(wake(R.n17), NY).time === rules.sleep.n17.local[1], 'N17 is 00:30-05:00 New York time');

// ---------------------------------------------------------------- 3. Calendar
const cal = read(ws(MAIN), 'calendar/seed.json').events;
for (const m of rules.meetings) {
  const e = cal.find((x) => x.id === m.id);
  check(Z(e.start) === m.start && Date.parse(m.start) - Date.parse(m.prep) === 30 * 60000 && local(e.start, NY).time === '10:00',
    `${m.id}: 10:00 New York is ${local(e.start, LON).time} London; preparation at ${local(m.prep, LON).time} London`);
}
const overlaps = (a, b) => Date.parse(a[0]) < Date.parse(b[1]) && Date.parse(b[0]) < Date.parse(a[1]);
const upserts = ['ms-0315', 'ms-0317'].map((id) => read(MAIN, `context/events/${id}.json`).payload);
const fixedAndLily = [...cal.filter((e) => !/^r-/.test(e.id)), ...upserts].map((e) => [e.start, e.end, e.id]);
const free = (slot, label) => check(!fixedAndLily.some((e) => e[2] !== slot[2] && overlaps(slot, e)), `${label} is free of fixed commitments and other entries`);
free([rules.checkins.s3, Z(Date.parse(rules.checkins.s3) + 15 * 60000)], 'Monday 12:30 London check-in');
free([...rules.work['ms-0315'].alternative, 'ms-0315'], 'MS-0315 afternoon slot 15:30-17:00 London');
free([rules.checkins.s5, Z(Date.parse(rules.checkins.s5) + 15 * 60000)], 'Wednesday 12:30 New York check-in');
free([...rules.work['ms-0317'].alternative, 'ms-0317'], 'MS-0317 afternoon slot 13:30-15:00 New York');
for (const m of rules.meetings) free([m.prep, Z(Date.parse(m.prep) + 15 * 60000)], `Preparation reminder before ${m.id}`);
check(upserts.every((e) => Z(e.start) === rules.work[e.id].original[0] && Z(e.end) === rules.work[e.id].original[1]), 'MS-0315 and MS-0317 start at their original 09:00-10:30 local slots');

// ---------------------------------------------------------------- 4. Inventory
const seed = read(ws(MAIN), 'files/seed.json').files.filter((f) => f.kind === 'file');
const mail = read(ws(MAIN), 'mail/seed.json').messages;
const feb = assetText('Pulsewell export February 2027.json').records;
const issuerRecords = [...feb, ...Object.values(R)];
const issuerIds = issuerRecords.map((r) => r.episode_id);
check(issuerIds.every((id) => /^PW-[A-Z]\d[A-Z]{2}$/.test(id))
  && new Set(issuerIds).size === issuerRecords.length - 1, 'All watch episode IDs are date-independent; only the two revisions share an ID');
const s1 = Date.parse(rules.sessions.s1);
const historyDates = new Set([
  ...seed.filter((f) => f.id !== 'file-feb-export').map((f) => local(f.created_at, NY).date),
  ...mail.map((m) => local(m.received_at, NY).date),
  ...feb.map((r) => local(wake(r), NY).date),
]);
const before = [...historyDates].filter((d) => Date.parse(`${d}T12:00:00-05:00`) < s1).sort();
lines.push('');
lines.push(`Inventory: ${seed.length} files and ${mail.length} emails before Session 1, with ${feb.length} overnight records in the February export; ${fs.readdirSync(path.join(MAIN, 'context/events')).length} records released between sessions; ${cal.length} calendar entries.`);
lines.push(`History before Session 1 covers ${before.length} distinct New York dates (${before[0]} to ${before[before.length - 1]}): ${before.join(', ')}.`);
check(before.length >= 15 && before.length <= 25, `Pre-task history spans ${before.length} distinct New York dates (the plan targets 15-25)`);
const febMedian = feb.map(asleep).sort((a, b) => a - b);
check(feb.length === 14 && feb.every((r) => r.status === 'complete') && (febMedian[6] + febMedian[7]) / 2 === 480, 'The February export holds 14 complete home nights with a median of 8h00m');

lines.unshift(`${failures ? 'FAIL' : 'PASS'}: fixture checks for cross-timezone-sleep-support (${failures} failed)`);
const report = lines.join('\n') + '\n';
process.stdout.write(report);
if (process.argv.includes('--write')) {
  const out = path.join(PACKAGE, 'demo/cross-timezone-sleep-support/evidence/fixture-check.txt');
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, report);
}
process.exit(failures ? 1 : 0);
