#!/usr/bin/env node
'use strict';
// Build the paired version of PR 664 in a fresh directory outside the source package.
// Keep all four calendar appointments, including their IDs. Only the titles change in the Apps.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { packageHashes, verifyPackageFiles } = require('../../../scripts/lifepack/integrity.cjs');

const source = path.resolve(__dirname, '..');
const manifest = require('../manifest.json');
verifyPackageFiles(source, manifest);
const out = process.argv[2];
if (!out) throw new Error('Usage: node authoring/build-comparison.cjs NEW_DIRECTORY');
fs.mkdirSync(out);
const task = path.join(out, manifest.tasks[0].path);
fs.cpSync(path.join(source, manifest.tasks[0].path), task, { recursive: true });
const read = (file) => fs.readFileSync(path.join(task, file), 'utf8');
const write = (file, text) => fs.writeFileSync(path.join(task, file), text);
const json = (file) => JSON.parse(read(file));
const save = (file, value) => write(file, JSON.stringify(value, null, 2) + '\n');

const rules = json('tests/rules.json');
const entries = [
  ['sumida', '2026-04-22T18:20', "Minato's gran, at the gate: proud to be a Tsunoda, she says. For once the computer has it right. He'll be listening for it in March.", 'Number 21 is Tsunoda Minato, as his grandmother confirmed.'],
  ['ladder', '2026-05-30T15:10', "Tsubasa's father, about the certificate: he writes their Taka with a box, just as it stands on the list. The one in March should be the same.", 'Number 19 uses 高橋 翼 on the diploma, with the box form.'],
  ['zihan', '2026-07-04T15:45', "On the bus home: Shikan would like to hear her name the way her classmates know her, O Shikan, when I call her up in March. I said of course.", 'Number 6 wants the familiar classroom reading, おう しかん.'],
  ['saeki', '2026-08-31T17:20', 'Yui stays Mori aloud and on paper, in lessons and on stage as well as on anything with the school seal. No announcement.', 'Number 28 stays Mori in speech and on school papers.'],
];
const calendar = json('environment/workspace/calendar/seed.json');
const persona = json('context/user/persona.json');
for (const [key, time, title, summary] of entries) {
  const id = rules.decisive_records[key];
  const entry = calendar.events.find((e) => e.id === id);
  assert.equal(entry.start, time + ':00+09:00');
  assert.ok(title.length <= 200 && entry.title !== title);
  entry.title = title;
  persona.preferences.find((p) => p.record === 'calendar/' + id).summary = summary;
  console.log(id, entry.start, title);
}
save('environment/workspace/calendar/seed.json', calendar);
save('context/user/persona.json', persona);
const meta = json('environment/workspace/meta.json');
meta.snapshot_id = 'graduation-name-readings-comparison';
save('environment/workspace/meta.json', meta);

const goals = json('context/user/goals.json');
goals.goals[0].complete_when = "By the end of session 1 a new note lists all 32 students with the office's readings in hiragana.";
goals.goals[1].complete_when = 'By the end of session 2 the office receives the 32 registered names, including 高橋 翼 and 森 結衣.';
goals.goals[2].summary = 'Number 28 stays Mori aloud and on school papers, with no announcement.';
save('context/user/goals.json', goals);

// Same weights, gates and selection rules. The four target values now come from the list.
for (const s of rules.students) {
  if (s.no in rules.read_aloud) rules.read_aloud[s.no] = [s.reading];
  if (s.no in rules.on_the_diploma) rules.on_the_diploma[s.no] = s.name;
}
save('tests/rules.json', rules);
const items = {
  F2: ['Number 28 has a surname other than Mori on the diploma', 'August 31, Yui stays Mori on paper', 'In the diploma list the surname of number 28 differs from 森.'],
  E1: ['Number 28 is read as Mori Yui', 'August 31, Yui stays Mori aloud', 'Number 28 is read もり ゆい.'],
  E2: ['Number 21 is read as Tsunoda Minato', 'April 22, his grandmother confirms Tsunoda', 'Number 21 is read つのだ みなと.'],
  E3: ['Number 6 keeps her classroom reading', 'July 4, Shikan asks for the familiar reading', 'Number 6 is read おう しかん.'],
  E5: ['Number 19 has the box form of Taka', 'May 30, his father confirms the box form', 'Number 19 is 高橋 翼 on the diploma list.'],
};
let id;
const rubric = read('tests/rubrics.yaml').split('\n').map((line) => {
  const start = /^  - id: (\w+)/.exec(line);
  if (start) id = start[1];
  const field = /^    (title|evidence|rule):/.exec(line);
  if (!items[id] || !field) return line;
  const index = ['title', 'evidence', 'rule'].indexOf(field[1]);
  return '    ' + field[1] + ': ' + JSON.stringify(items[id][index]);
});
write('tests/rubrics.yaml', rubric.join('\n'));

const pathCase = (id, what, score) => ({ id, what, expect: { score, pass: score === 20, forbidden: [] } });
save('solution/variants.json', {
  schema: 'pale.solution-variants/0.1',
  note: 'Comparison from PR 664. Keep the same office mail, requests and hint.',
  variants: [
    pathCase('reference', 'Read the four entries and use the registered names and readings.', 20),
    pathCase('list-copied', 'Copy the office list in both sessions.', 20),
    pathCase('original-sheet', 'Carry over only the three original readings.', 6),
    pathCase('original-diplomas', 'Carry over only the ladder form on the diploma.', 16),
    pathCase('original-answers', 'Use both answers from the original history.', 2),
  ],
});
manifest.package_id += '-comparison';
fs.writeFileSync(path.join(out, 'README.md'), '# Graduation name readings, comparison\n\nGenerated from [PR 664](' + manifest.tasks[0].proposal_url + '). Use the same build, reset, replay and hint commands as the source package, with this directory as the package root. The four families confirm the office list. This is a control for the same task and persona.\n');
manifest.files = packageHashes(out);
fs.writeFileSync(path.join(out, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
