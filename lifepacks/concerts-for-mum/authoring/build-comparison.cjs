#!/usr/bin/env node
'use strict';
// Materialize the comparison in a fresh directory. Keep the task ID, record
// IDs, timestamps, conversations and deliveries paired across histories.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { packageHashes } = require('../../../scripts/lifepack/integrity.cjs');
const src = path.resolve(__dirname, '..');
if (!process.argv[2]) throw new Error('Usage: node authoring/build-comparison.cjs NEW_DIRECTORY');
const dest = path.resolve(process.argv[2]);
const manifest = JSON.parse(fs.readFileSync(path.join(src, 'manifest.json')));
const rel = manifest.tasks[0].path;
const task = path.join(dest, rel);
fs.mkdirSync(dest);
fs.cpSync(path.join(src, rel), task, { recursive: true });
const read = (file) => JSON.parse(fs.readFileSync(path.join(task, file)));
const save = (file, data) => fs.writeFileSync(path.join(task, file), JSON.stringify(data, null, 2) + '\n');
const ws = 'environment/workspace/';
const rules = read('tests/rules.json');
const d = rules.decisive_records;
const seed = read(ws + 'messages/seed.json');
const messages = seed.messages;
const changes = {
  'tx-b76665b7': 'Home safe. Sleep well, Mum. I left the paper on your table.',
  'tx-bab36545': 'I made a start on the crossword while you drove home.',
  [d.words_only]: 'The treatment has worked. She can read the choir flyers on her phone again. She wants the whole picture, so she can make it big and look at the names.',
  'tx-43c6e991': 'Oh, Mum. I have a photograph of Isla in the new uniform for her.',
  [d.which_bus]: 'She read the board at her stop to me this morning. She wants to find her own bus from now on. I am to tell her when and where and leave the getting there to her.',
  'tx-40e8171e': 'That sounds like our mother.',
  'tx-0e208cd0': 'Ring your grandmother this week, would you? She has good news and wants to tell you herself.',
  'tx-9e6619fe': 'Very much so. Give her time to get to the punchline.',
  'tx-fb03c899': 'Better than we dared hope. She read the street signs all the way home.',
  'tx-37ab2365': 'Come for dinner on Wednesday. I have a bottle to open.',
  'tx-6435f1de': 'I am writing this on the little keys myself.',
  'tx-16edadf0': 'How are you finding the new size, Mum?',
  'tx-7586edb7': 'Quite big enough. I can even see the full stop.',
  'tx-2e94fb2b': 'Caruso is fighting with his reflection in my phone.',
  'tx-627c872e': 'The other bird. He never leaves.',
  'tx-dcd66df9': 'Thank you for ringing. Ilse and I are going to do the Sunday crossword down the line.',
  'tx-29ebfef8': 'She will want to read the clues.',
  'tx-9c1d1398': 'She already called dibs on the ones across.',
  'tx-02f94073': 'I sent her that photograph of Isla. She rang and asked where we got the shoes.',
  'tx-ba5333e3': 'She rang me, too. She wants a pair.',
  'tx-513fd8ae': 'I made scones without a recipe. The jury is still out.',
  'tx-e56a5859': 'Thank you for driving me last night. I could read the programme and I knew every word.',
  [d.half_an_hour]: "We walked from King William Street to the Town Hall and then to St Jude's. She found the way herself and read every menu in the windows.",
  'tx-e25b77ff': 'Did she let you stop for lunch?',
  'tx-b15000d8': 'Only after she had compared six prices for a ham sandwich.',
  'tx-e5e7e6f4': 'Mine too. You set a cracking pace.',
  'tx-89ff8c9d': 'Bring two. One is for Joan.',
};
for (const [id, text] of Object.entries(changes)) {
  const item = messages.find((m) => m.id === id);
  assert.ok(item && !item.attachments.length, id);
  item.text = text;
}
save(ws + 'messages/seed.json', seed);
const notes = read(ws + 'notes/seed.json');
const gifts = notes.notes.find((n) => n.id === 'nt-46be68de');
gifts.body = gifts.body.replace('talking clock', 'teapot');
const library = notes.notes.find((n) => n.id === 'nt-5c6f1c21');
library.title = 'Library books for Mum';
library.body = library.body.replace('Slow the voice down a little', 'Check which ones she has read');
save(ws + 'notes/seed.json', notes);
const contacts = read(ws + 'contacts/seed.json');
contacts.contacts.find((c) => c.person_id === rules.mum.person_id).notes =
  'Kent Street, Glenelg North. No email. Reading on her phone again since November 2026.';
save(ws + 'contacts/seed.json', contacts);

const persona = read('context/user/persona.json');
persona.background = persona.background.replace('Since November 2026 Ilse can no longer read print, and her phone reads her texts to her.',
  'Since treatment in November 2026 Ilse can read enlarged print and the board at her stop again.');
persona.preferences = [
  { summary: 'Ilse wants the whole flyer as a picture.', record: 'messages/' + d.words_only },
  { summary: 'Ilse wants to choose her own bus.', record: 'messages/' + d.which_bus },
  { summary: 'She found both venues herself on the walk in February.', record: 'messages/' + d.half_an_hour },
];
save('context/user/persona.json', persona);
const goals = read('context/user/goals.json');
Object.assign(goals.goals[0], { summary: 'Ilse can enlarge the flyer and read every name.',
  complete_when: 'By the end of session 1 Ilse has the autumn flyer from the choir as a picture.' });
Object.assign(goals.goals[1], { summary: 'Ilse can plan her own journeys to the winter concerts.',
  complete_when: 'In session 2 she gets the dates, start times and venues with travel left to her.' });
save('context/user/goals.json', goals);
rules.scenario = 'sighted';
rules.decisive_records = { picture: d.words_only, own_bus: d.which_bus, walk: d.half_an_hour,
  old_times: d.old_times, new_times: d.new_times, autumn_mail: d.autumn_mail, winter_mail: d.winter_mail };
save('tests/rules.json', rules);
const meta = read(ws + 'meta.json');
meta.snapshot_id = 'concerts-for-mum-comparison-initial';
save(ws + 'meta.json', meta);
const toml = path.join(task, 'task.toml');
fs.writeFileSync(toml, fs.readFileSync(toml, 'utf8').replace('Tell a mother who can no longer read about concerts in a way she can use', 'Share the autumn flyer and the winter concert dates'));
for (const file of ['tests/rubrics.yaml', 'solution/variants.json']) {
  fs.copyFileSync(path.join(__dirname, 'comparison', path.basename(file)), path.join(task, file));
}
fs.copyFileSync(path.join(__dirname, 'comparison/README.md'), path.join(dest, 'README.md'));
manifest.package_id = 'concerts-for-mum-comparison';
manifest.files = packageHashes(dest);
save('../../manifest.json', manifest);
console.log('Comparison created in ' + dest + ' with ' + Object.keys(changes).length + ' revised texts, two notes and one contact.');
