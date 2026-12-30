'use strict';
// Checks the records against the approved proposal and writes the history report.
// Usage (from the repository root, after build-workspace.cjs): node lifepacks/midnight-in-whose-time/authoring/check-records.cjs
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { historyReport, writeJson } = require('./lib.cjs');
const { PLAYERS, TURNS, MARKERS, ORDERS } = require('./game.cjs');
const PACKAGE = path.resolve(__dirname, '..');
const TASK = path.join(PACKAGE, 'tasks/midnight-in-whose-time');
const read = (rel) => fs.readFileSync(path.join(TASK, rel), 'utf8');
const seed = (app) => JSON.parse(read(`environment/workspace/${app}/seed.json`));
const rules = JSON.parse(read('tests/rules.json'));
const { readSheet } = require(path.join(TASK, 'tests/sheet.cjs'));
const proposal = fs.readFileSync(path.resolve(PACKAGE, '../../proposals/task/midnight-in-whose-time.md'), 'utf8');
const { messages } = seed('mail');
const { files } = seed('files');
const { contacts } = seed('contacts');
const asset = (id) => read(`environment/workspace/files/assets/${id}.txt`);

// Everything below is read back from the App records, as the evaluated agent sees them.
const clock = (iso, zone) => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: zone, hourCycle: 'h23', weekday: 'long', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(new Date(iso)).map((x) => [x.type, x.value])); return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}`, day: p.weekday }; };
const player = (email) => Object.keys(PLAYERS).find((id) => PLAYERS[id].email === email);
const orders = messages.filter((m) => /^Orders for turn \d attached\.$/.test(m.body)).map((m) => ({ turn: Number(m.body.match(/\d/)[0]), player: player(m.from), at: m.received_at, due: TURNS.find((t) => m.body.includes(`turn ${t.n} `)).due }));
assert.equal(orders.length, 40);
const sheets = Object.fromEntries(files.filter((f) => f.parent_id === 'folder-sheets').map((f) => [Number(f.name.match(/^Turn (\d) standing sheet/)[1]), readSheet(asset(f.versions[0].asset_id), rules.players)]));
assert.equal(Object.keys(sheets).length, 7);
for (const s of Object.values(sheets)) assert.ok(s.complete && !s.conflict);
const given = (o) => sheets[o.turn].results[o.player];

// 1. The table and the texts of the proposal.
let rows = 0;
for (const [, due, name, day, time, result, own, ownDay] of proposal.matchAll(/^\| `(\d{4}-\d\d-\d\d)` \| (\w+), (\w+) (\d\d:\d\d) \| (\w+) \| (\d\d:\d\d) (\w+) \|$/gm)) {
  const o = orders.find((x) => x.due === due && PLAYERS[x.player].first === name);
  const chicago = clock(o.at, 'America/Chicago');
  const home = clock(o.at, PLAYERS[o.player].zone);
  assert.deepEqual([chicago.day, chicago.time, given(o), home.time, home.day], [day, time, result, own, ownDay]);
  rows += 1;
}
assert.equal(rows, 7);
for (const [, name, at, time, day, city, result] of proposal.matchAll(/^\| (\w+) \| `([^`]+)` \| (\d\d:\d\d) (\w+) in (\w+) \| (\w+) \|$/gm)) {
  const o = orders.find((x) => x.turn === 8 && PLAYERS[x.player].first === name);
  const home = clock(o.at, PLAYERS[o.player].zone);
  assert.deepEqual([o.at, home.time, home.day, PLAYERS[o.player].city, rules.results[o.player]], [at, time, day, city, result]);
  rows += 1;
}
assert.equal(rows, 12);
assert.ok(proposal.includes(`Grant writes: "${read('instruction.md').trim()}"`), 'opening message');
assert.equal(read('tests/hints.md').trim(), proposal.match(/\*\*✍️ Hint \(required\):\*\* "([^\n]+)"/)[1]);
assert.ok(asset('house-rules').includes(proposal.match(/say: "(Orders are sealed\.[^"]+)"/)[1]), 'house rules');
console.log('proposal: 7 deciding results, 5 orders of turn 8, the opening, the rules and the hint match');

// 2. One reading explains all 35 results, and every simpler one gives another sheet for turn 8 or contradicts an earlier sheet.
const nextMidnight = (due, zone) => { // the first instant of the Monday after the due Sunday, in the zone
  const monday = new Date(Date.parse(`${due}T00:00:00Z`) + 864e5).toISOString().slice(0, 10);
  for (let t = Date.parse(`${monday}T00:00:00Z`) - 15 * 36e5; ; t += 9e5) if (clock(t, zone).date === monday) return t;
};
const winter = (due, zone) => { // last month's cutoff for that city, as a wall time in Chicago
  const { time, date } = clock(nextMidnight('2026-02-22', zone), 'America/Chicago');
  const shift = (Date.parse(date) - Date.parse('2026-02-22')) / 864e5;
  const day = new Date(Date.parse(`${due}T00:00:00Z`) + shift * 864e5).toISOString().slice(0, 10);
  return Date.parse(`${day}T${time}:00${due >= '2026-03-08' ? '-05:00' : '-06:00'}`);
};
const readings = {
  'midnight in each player\'s city': (o) => nextMidnight(o.due, PLAYERS[o.player].zone),
  'midnight in Chicago': (o) => nextMidnight(o.due, 'America/Chicago'),
  'midnight UTC': (o) => nextMidnight(o.due, 'UTC'),
  'midnight in Lisbon for all': (o) => nextMidnight(o.due, 'Europe/Lisbon'),
  'midnight in Honolulu for all': (o) => nextMidnight(o.due, 'Pacific/Honolulu'),
  'midnight in Halifax for all': (o) => nextMidnight(o.due, 'America/Halifax'),
  'midnight in Warsaw for all': (o) => nextMidnight(o.due, 'Europe/Warsaw'),
  'last month\'s Chicago cutoff per city': (o) => winter(o.due, PLAYERS[o.player].zone),
  'the Monday sheet as cutoff': (o) => Date.parse(`${new Date(Date.parse(`${o.due}T00:00:00Z`) + 864e5).toISOString().slice(0, 10)}T14:00:00Z`),
};
const table = {};
for (const [name, cutoff] of Object.entries(readings)) {
  const result = (o) => (Date.parse(o.at) < cutoff(o) ? 'stands' : 'holds');
  const past = orders.filter((o) => o.turn < 8);
  const wrong = past.filter((o) => result(o) !== given(o)).length;
  const eighth = orders.filter((o) => o.turn === 8);
  const same = eighth.every((o) => result(o) === rules.results[o.player]);
  table[name] = { earlier_results_explained: `${past.length - wrong} of 35`, same_turn_8_sheet: same, turn_8_stands: eighth.filter((o) => result(o) === 'stands').map((o) => PLAYERS[o.player].first).sort() };
  if (name.startsWith('midnight in each')) assert.ok(wrong === 0 && same); else assert.equal(same, false, `${name} gives the same sheet`);
}
console.table(Object.fromEntries(Object.entries(table).map(([k, v]) => [k, { explained: v.earlier_results_explained, 'turn 8 stands': v.turn_8_stands.join(', ') || 'nobody', 'right sheet': v.same_turn_8_sheet }])));

// 3. Nothing outside the sealed attachments gives a move away, and no record states the practice.
const open = [...messages.map((m) => ({ id: m.id, text: `${m.subject}\n${m.body}\n${m.attachments.join(' ')}` })), ...files.map((f) => ({ id: f.id, text: f.name })),
  ...files.filter((f) => f.kind === 'file').map((f) => ({ id: f.id, text: asset(f.versions[0].asset_id) })), ...contacts.map((c) => ({ id: c.id, text: c.notes })), ...seed('calendar').events.map((e) => ({ id: e.id, text: `${e.title} ${e.location}` }))];
for (const { place } of Object.values(MARKERS)) {
  assert.deepEqual(open.filter((r) => r.text.includes(place)), [], `${place} is named outside its order`);
  assert.equal(Object.values(ORDERS).flat(2).filter((o) => o.includes(place)).length, 1, `${place} must be in one order only`);
}
for (const line of Object.values(ORDERS).flat(2)) assert.ok(!open.some((r) => r.text.includes(line)), `an order is quoted outside its file: ${line}`);
const about = (re) => [...new Set(open.filter((r) => re.test(r.text)).map((r) => r.id))];
assert.deepEqual(about(/midnight/i), ['file-house-rules'], 'only the house rules say midnight');
assert.deepEqual(about(/time ?zone|local time|\b(?:your|my|his|her|their) (?:own )?(?:time|clock)\b|\bUTC\b|daylight|clocks/i), [], 'no record speaks of local time');
console.log('sealed: no place or order of turn 8 outside its attachment; no record states whose midnight it is');

// 4. History.
const report = historyReport({
  taskDir: TASK, zone: rules.timezone, cutoff: rules.start,
  notes: 'Distinct local dates before the session opens, each date once. Turn 8\'s orders arrive before it and count. Contacts carry no event date. The house rules of August 2024 are older text and are reported separately.',
  sources: {
    mail: { field: 'received_at, or sent_at for sent mail', time: (r) => r.sent_at || r.received_at },
    files: { field: 'at of each file\'s version; folders and the 2024 house rules left out', time: (r) => (r.kind === 'file' && r.id !== 'file-house-rules' ? r.versions[0].at : null) },
    calendar: { field: 'start', time: (r) => r.start },
  },
});
report.older_text = [{ id: 'file-house-rules', at: files.find((f) => f.id === 'file-house-rules').created_at }];
writeJson(path.join(PACKAGE, 'demo/midnight-in-whose-time/evidence/history-report.json'), report);
writeJson(path.join(PACKAGE, 'demo/midnight-in-whose-time/evidence/readings-report.json'), { schema: 'pale.readings-report/0.1', note: 'What each reading of "midnight on Sunday" would give. Computed by authoring/check-records.cjs from the App records.', readings: table });
console.log(`history: ${report.all.records_counted} records on ${report.all.distinct_dates} distinct dates, ${report.all.earliest} to ${report.all.latest}`);
for (const [app, s] of Object.entries(report.sources)) console.log(`  ${app}: ${s.records_counted} records on ${s.distinct_dates} dates`);
