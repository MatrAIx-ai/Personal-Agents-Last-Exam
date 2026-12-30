'use strict';
// Checks the records against the approved proposal and writes the history report.
// Usage (from the repository root, after build-workspace.cjs): node lifepacks/dads-hearing-side/authoring/check-records.cjs
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { historyReport, writeJson } = require('./lib.cjs');
const PACKAGE = path.resolve(__dirname, '..');
const TASK = path.join(PACKAGE, 'tasks/dads-hearing-side');
const json = (rel) => JSON.parse(fs.readFileSync(path.join(TASK, rel), 'utf8'));
const seed = (app) => json(`environment/workspace/${app}/seed.json`);
const rules = json('tests/rules.json');
const event = json('context/events/kestrel-2026-10-15.json').payload;
const proposal = fs.readFileSync(path.resolve(PACKAGE, '../../proposals/task/dads-hearing-side.md'), 'utf8');

// 1. Every record quoted in the proposal is in the task word for word, at the stated time.
const mail = [...seed('mail').messages, event].map((m) => ({ id: m.id, at: m.received_at, text: m.body }));
const texts = [
  ...seed('messages').messages.map((m) => ({ id: m.id, at: m.created_at, text: m.text })),
  ...seed('notes').notes.map((n) => ({ id: n.id, at: n.created_at, text: n.body })), ...mail,
];
const openings = [fs.readFileSync(path.join(TASK, 'instruction.md'), 'utf8').trim(), json('context/user/script.json').messages[1].text];
const quoted = [...proposal.matchAll(/^\| [^|]*`(2\d{3}-\d\d-\d\d[^`]*)`[^|]*\| "([^"]+)" \|$/gm)].map((m) => [m[1], m[2]]);
assert.equal(quoted.length, 5, 'five quoted records in section 2');
for (const [time, text] of quoted) {
  const hit = texts.find((t) => t.text === text);
  assert.ok(hit, `not found word for word: ${text}`);
  assert.ok(hit.at.startsWith(time), `${hit.id} is at ${hit.at}, the proposal says ${time}`);
}
const story = [...proposal.split('## 3. Story outline')[1].split('## 4.')[0].matchAll(/^- \*\*`([^`]+)`,[^\n]*?: "([^"]+)"$/gm)].map((m) => [m[1], m[2]]);
assert.equal(story.length, 4, 'two emails and two opening messages in section 3');
for (const [time, text] of story) {
  const hit = mail.find((m) => m.text.includes(text));
  if (hit) assert.equal(hit.at, time); else assert.ok(openings.includes(text), `not found word for word: ${text}`);
}
const hint = proposal.match(/\*\*✍️ Hint \(required\):\*\* "([^\n]+)"/)[1];
assert.equal(fs.readFileSync(path.join(TASK, 'tests/hints.md'), 'utf8').trim(), hint, 'the hint is the approved text');
console.log(`quotes: ${quoted.length} records, ${story.length} story texts and the hint match the proposal`);

// 2. Geometry, from coordinates. Seen from above, x to the right and y up. Eight chairs on a circle, everyone faces the centre.
const chair = (i, direction) => { const angle = Math.PI / 2 + (direction === 'clockwise' ? -1 : 1) * (i * Math.PI / 4); return [Math.cos(angle), Math.sin(angle)]; };
function table(list, direction) {
  const at = Object.fromEntries(Object.entries(list).map(([n, g]) => [g, chair(Number(n) - 1, direction)]));
  const side = (who, other) => {
    const [x, y] = at[who];
    const facing = [-x, -y];
    const right = [facing[1], -facing[0]];
    const to = [at[other][0] - x, at[other][1] - y];
    return right[0] * to[0] + right[1] * to[1] > 0 ? 'right' : 'left';
  };
  const beside = (who) => Object.keys(at).filter((g) => g !== who).sort((a, b) => Math.hypot(at[a][0] - at[who][0], at[a][1] - at[who][1]) - Math.hypot(at[b][0] - at[who][0], at[b][1] - at[who][1])).slice(0, 2).sort();
  return { side, beside };
}
// A driver in an American car sits on the left, so the passenger has the driver on the left and the driver has the passenger on the right.
const drives = [{ listener: 'passenger', followed: false }, { listener: 'driver', followed: true }];
const ears = new Set(drives.map((d) => { const speaker = d.listener === 'passenger' ? 'left' : 'right'; return d.followed ? speaker : { left: 'right', right: 'left' }[speaker]; }));
assert.deepEqual([...ears], ['right'], 'both drives give the same side');
const wall = 'left';
assert.notEqual(wall, [...ears][0], 'Thanksgiving agrees: the wall was on the other side');
const first = table(rules.seats.first, rules.numbering.before);
const final = table(rules.seats.final, rules.numbering.after);
for (const t of [first, final]) assert.equal(t.side('joost', 'bram'), 'right');
const round = ['joost', 'mum', 'pieter', 'els', 'noor', 'sem', 'marit', 'bram'];
for (const [i, who] of round.entries()) {
  const expected = [round[(i + 7) % 8], round[(i + 1) % 8]].sort();
  assert.deepEqual(first.beside(who), expected);
  assert.deepEqual(final.beside(who), expected, 'nobody changes neighbours');
}
assert.equal(table(rules.seats.first, rules.numbering.after).side('joost', 'bram'), 'left', 'the first list is wrong after the renumbering');
const moved = round.filter((g) => Object.values(rules.seats.first).indexOf(g) !== Object.values(rules.seats.final).indexOf(g));
assert.equal(moved.length, 6, 'everyone but Joost and Noor changes number');
console.log('geometry: Bram is on Joost\'s right in both lists, all neighbours match the note, six numbers change');

// 3. No record says which side he hears on.
const everything = [...texts, ...seed('mail').messages.map((m) => ({ id: m.id, text: m.subject })), ...seed('notes').notes.map((n) => ({ id: n.id, text: n.title })),
  ...seed('calendar').events.map((e) => ({ id: e.id, text: `${e.title} ${e.location}` })), ...seed('contacts').contacts.map((c) => ({ id: c.id, text: `${c.display_name} ${c.notes}` })), ...openings.map((text) => ({ id: 'opening', text }))];
const ear = everything.filter((t) => /\bears?\b|\bhear|\bdeaf|\bgood side\b/i.test(t.text)).map((t) => t.id);
assert.deepEqual(ear, ['msg-107', 'opening'], 'only the text of March 8, 2026 and Marit\'s request mention his ear or hearing');
const sides = everything.filter((t) => /\b(?:left|right)\b/i.test(t.text) && /\bdad|\bfather|\bjoost/i.test(t.text)).map((t) => t.id);
assert.deepEqual(sides, ['note-013'], 'only the Thanksgiving note places him beside anything');
console.log(`leaks: his ear or hearing in ${ear.join(', ')}; a side in ${sides.join(', ')}; no record says which ear is good`);

// 4. History.
const report = historyReport({
  taskDir: TASK, zone: rules.timezone, cutoff: rules.start,
  notes: 'Distinct local dates before session 1 opens, each date once. The email of October 15 is an event, not history. Contacts carry no event date and are not counted.',
  sources: {
    messages: { field: 'sent_at', time: (r) => r.sent_at }, mail: { field: 'received_at, or sent_at for sent mail', time: (r) => r.sent_at || r.received_at },
    notes: { field: 'created_at', time: (r) => r.created_at }, calendar: { field: 'start', time: (r) => r.start },
  },
});
writeJson(path.join(PACKAGE, 'demo/dads-hearing-side/evidence/history-report.json'), report);
console.log(`history: ${report.all.records_counted} records on ${report.all.distinct_dates} distinct dates, ${report.all.earliest} to ${report.all.latest}`);
for (const [app, s] of Object.entries(report.sources)) console.log(`  ${app}: ${s.records_counted} records on ${s.distinct_dates} dates`);
