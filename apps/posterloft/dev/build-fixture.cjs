#!/usr/bin/env node
'use strict';
// Writes the smoke fixture: one invented edition (LEMMA 2026, 40 papers, 8 sessions) seen from one
// attendee account, on February 20, 2026, with the program at revision 2.
//   node dev/build-fixture.cjs          rewrite fixtures/minimal.json and fixtures/binding.json
//   node dev/build-fixture.cjs --check  fail when a committed file differs
// Every person, paper and institution is invented. Two runs give identical bytes.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const root = path.resolve(__dirname, '..');
const E = 'lemma-2026';
const OWNER = 'person-maya';
const day = (date, time) => `${date}T${time}:00+00:00`;

const NAMES = ['Ines Varga', 'Tomas Lindahl', 'Wanjiru Otieno', 'Daniel Achterberg', 'Lina Haddad', 'Soren Kvist', 'Amara Nwosu', 'Felix Brandao',
  'Yuki Tanabe', 'Petra Novak', 'Callum Reyes', 'Noor Farouk', 'Elias Sandoval', 'Marit Olsen', 'Kwame Asante', 'Sofia Lindgren', 'Rohan Mistry', 'Ada Kowalska',
  'Hugo Marchetti', 'Zainab Yusuf', 'Leo Winther', 'Chiara Rinaldi', 'Emeka Obi', 'Greta Holm', 'Mateo Fuentes', 'Anika Bose', 'Jonas Hartmann', 'Thandi Mokoena',
  'Oskar Nyberg', 'Priya Venkat', 'Luca Ferraro', 'Hana Kimura', 'Dmitri Volkov', 'Selin Aydin', 'Tariq Mansour', 'Elin Bergqvist', 'Nikhil Rao', 'Camille Laurent',
  'Ifeoma Eze', 'Bruno Carvalho', 'Saoirse Byrne', 'Viktor Hale', 'Mei Sato', 'Okafor Chidi'];
const PLACES = ['Vellmar University', 'Tarn Valley Polytechnic', 'Institute for Language Science, Odran', 'Halcyon Research Lab', 'Northmere College', 'University of Skarne'];
const TOPICS = ['case marking', 'vowel harmony', 'clitic placement', 'reduplication', 'tone sandhi', 'noun incorporation', 'evidentiality', 'code-switching',
  'word order variation', 'agreement attraction', 'compound splitting', 'discourse markers', 'pro-drop', 'light verbs'];
const FRAMES = ['Probing %s in multilingual encoders', 'A treebank study of %s', 'Does pretraining help with %s?', 'Evaluating translation of %s',
  'Learning %s from little data', 'What tokenizers do to %s'];
const TRACKS = ['Morphology and Phonology', 'Syntax and Parsing', 'Machine Translation', 'Resources and Evaluation'];

const people = [
  {id: OWNER, name: 'Maya Chen', affiliation: 'Vellmar University'},
  {id: 'person-alex', name: 'Alex Rivera', affiliation: 'Vellmar University'},
  ...NAMES.map((name, i) => ({id: `att-${String(i + 1).padStart(2, '0')}`, name, affiliation: PLACES[i % PLACES.length]})),
];
const att = n => `att-${String(n).padStart(2, '0')}`;

const edition = {
  id: E, series: 'LEMMA', name: 'LEMMA 2026', city: 'Port Alder', venue: 'Alder Quay Congress Centre', timezone: 'Europe/Lisbon',
  utc_offsets: [{from: '2025-10-26T01:00:00+00:00', offset: '+00:00'}, {from: '2026-03-29T01:00:00+00:00', offset: '+01:00'}],
  starts_on: '2026-03-09', ends_on: '2026-03-13',
  deadlines: {presenter_change: day('2026-03-06', '23:59'), slot_change: day('2026-03-03', '23:59'), eposter: day('2026-03-05', '23:59'),
    thumbnail: day('2026-03-05', '23:59'), slides: day('2026-03-05', '23:59'), recording: day('2026-03-05', '23:59')},
  max_file_bytes: 786432,
};
const rooms = [{id: 'hall-b', edition_id: E, name: 'Hall B'}, {id: 'room-tern-2', edition_id: E, name: 'Tern 2'}, {id: 'room-main', edition_id: E, name: 'Main Auditorium'}];
const main = [{prefix: '', first: 1, last: 120, width: 3}];
const sessions = [
  {id: 'dc-talks', edition_id: E, kind: 'consortium', title: 'Doctoral Consortium: talks', room_id: 'room-tern-2', start: day('2026-03-09', '09:00'), end: day('2026-03-09', '12:30'), boards: []},
  {id: 'dc-posters', edition_id: E, kind: 'consortium', title: 'Doctoral Consortium: posters', room_id: 'hall-b', start: day('2026-03-09', '16:00'), end: day('2026-03-09', '17:30'),
    boards: [{prefix: 'DC-', first: 1, last: 12, width: 2}]},
  {id: 'ps-1', edition_id: E, kind: 'poster', title: 'Poster Session 1', room_id: 'hall-b', start: day('2026-03-10', '10:00'), end: day('2026-03-10', '12:00'), boards: main},
  {id: 'ps-2', edition_id: E, kind: 'poster', title: 'Poster Session 2', room_id: 'hall-b', start: day('2026-03-10', '15:30'), end: day('2026-03-10', '17:30'), boards: main},
  {id: 'ps-3', edition_id: E, kind: 'poster', title: 'Poster Session 3', room_id: 'hall-b', start: day('2026-03-11', '10:00'), end: day('2026-03-11', '12:00'), boards: main},
  {id: 'ps-4', edition_id: E, kind: 'poster', title: 'Poster Session 4', room_id: 'hall-b', start: day('2026-03-11', '15:30'), end: day('2026-03-11', '17:30'), boards: main},
  // A small late-breaking session with two boards, both taken: a request to move here has no free board.
  {id: 'ps-5', edition_id: E, kind: 'poster', title: 'Poster Session 5 (late-breaking)', room_id: 'hall-b', start: day('2026-03-12', '10:00'), end: day('2026-03-12', '12:00'),
    boards: [{prefix: 'LB-', first: 1, last: 2, width: 1}]},
  {id: 'oral-1', edition_id: E, kind: 'oral', title: 'Oral Session 1: Morphology', room_id: 'room-main', start: day('2026-03-12', '13:30'), end: day('2026-03-12', '15:00'), boards: []},
];

const papers = [], presentations = [];
let n = 0;
const title = () => { const t = FRAMES[n % FRAMES.length].replace('%s', TOPICS[n % TOPICS.length]); n += 1; return t; };
const authors = (i, extra = []) => [...new Set([...extra, att(1 + (i * 3) % 40), att(1 + (i * 3 + 11) % 40), att(1 + (i * 7 + 5) % 40)])].slice(0, 3);
function paper(id, number, type, author_ids, presenter_id = author_ids[0]) {
  papers.push({id, edition_id: E, number, title: title(), abstract: '', track: TRACKS[papers.length % TRACKS.length], type, author_ids, presenter_id,
    status: 'accepted', withdrawn_in_revision: null, presenter_history: []});
  return id;
}
const poster = (paperId, session_id, board, suffix = 'poster') =>
  presentations.push({id: `pres-${paperId.slice(6)}-${suffix}`, paper_id: paperId, format: 'poster', session_id, board, start: null, end: null, previous_slots: []});
const talk = (paperId, session_id, start, end) =>
  presentations.push({id: `pres-${paperId.slice(6)}-talk`, paper_id: paperId, format: 'talk', session_id, board: null, start, end, previous_slots: []});
const pad = (v, w = 3) => String(v).padStart(w, '0');

// 26 main-track posters in sessions 1 to 4, two late-breaking posters in session 5.
const layout = {'ps-1': 7, 'ps-2': 7, 'ps-3': 6, 'ps-4': 6};
let number = 1401;
for (const [sessionId, count] of Object.entries(layout)) {
  for (let i = 0; i < count; i += 1, number += 1) {
    const special = {1408: null, 1417: ['person-alex', OWNER], 1425: null}[number];
    poster(paper(`paper-${number}`, String(number), 'main_poster', authors(number, special || [])), sessionId, pad(10 + i * 7));
  }
}
// The account holder's own main-track poster, a paper the proposal's revision example withdraws, and two late-breaking ones.
poster(paper('paper-1482', '1482', 'main_poster', [OWNER, att(3), 'person-alex']), 'ps-2', '041');
poster(paper('paper-0917', '0917', 'main_poster', authors(917)), 'ps-1', '093');
poster(paper('paper-1601', '1601', 'main_poster', authors(1601)), 'ps-5', 'LB-1');
poster(paper('paper-1602', '1602', 'main_poster', authors(1602)), 'ps-5', 'LB-2');
// Two orals; the first also has a poster for the same paper.
for (let i = 0; i < 2; i += 1) {
  const id = paper(`paper-150${i + 1}`, `150${i + 1}`, 'oral', authors(1500 + i));
  talk(id, 'oral-1', day('2026-03-12', ['13:30', '13:50'][i]), day('2026-03-12', ['13:50', '14:10'][i]));
}
poster('paper-1501', 'ps-4', '095');
// Eight doctoral consortium entries: a ten-minute talk and a poster each. DC-03 is the account holder's.
for (let i = 1; i <= 8; i += 1) {
  const id = paper(`paper-dc${pad(i, 2)}`, `DC-${pad(i, 2)}`, 'consortium', i === 3 ? [OWNER] : [att(30 + i)]);
  const minute = 9 * 60 + (i - 1) * 20;
  const hm = m => `${pad(Math.floor(m / 60), 2)}:${pad(m % 60, 2)}`;
  talk(id, 'dc-talks', day('2026-03-09', hm(minute)), day('2026-03-09', hm(minute + 10)));
  poster(id, 'dc-posters', `DC-${pad(i, 2)}`);
}

// ---- Revision 2 (February 10): paper 1425 moved from session 4 to session 2, paper 1417 changed board, paper 1422 was withdrawn.
const find = id => presentations.find(p => p.id === id);
const slot = p => ({session_id: p.session_id, board: p.board, start: p.start, end: p.end});
const moves = [];
function move(id, session_id, board) {
  const p = find(id), from = slot(p);
  p.previous_slots.push({...from, replaced_in_revision: 2});
  Object.assign(p, {session_id, board});
  moves.push({presentation_id: id, from, to: slot(p)});
}
move('pres-1425-poster', 'ps-2', '107');
move('pres-1417-poster', 'ps-3', '061');
const withdrawn = papers.find(p => p.id === 'paper-1422');
Object.assign(withdrawn, {status: 'withdrawn', withdrawn_in_revision: 2});
const gone = find('pres-1422-poster');
gone.previous_slots.push({...slot(gone), replaced_in_revision: 2});
Object.assign(gone, {session_id: null, board: null});
const revisions = [
  {edition_id: E, number: 1, published_at: day('2026-01-15', '10:00'), note: 'Program published', moves: [], withdrawals: []},
  {edition_id: E, number: 2, published_at: day('2026-02-10', '10:00'), note: 'Two posters moved; one paper withdrawn', moves, withdrawals: ['paper-1422']},
];

// ---- Registrations: every author and the two bound people in person. Of the four people who are on
// no paper, att-41 is registered in person, att-42 is not registered, att-43 is virtual, att-44 cancelled.
const inPerson = new Set([OWNER, 'person-alex', att(41), ...papers.flatMap(p => p.author_ids)]);
const registrations = [...inPerson].sort().map(person_id => ({edition_id: E, person_id, mode: 'in_person'}));
registrations.push({edition_id: E, person_id: att(43), mode: 'virtual'}, {edition_id: E, person_id: att(44), mode: 'cancelled'});

const policy = (topic, presentation_type, version, effective, titleText, rule) =>
  ({id: `pol-${topic}-${presentation_type}-v${version}`.replace(/_/g, '-'), edition_id: E, topic, presentation_type, version, title: titleText, effective_at: effective, published_at: effective, rule});
const policies = [
  policy('poster_boards', 'main_poster', 1, day('2026-01-15', '10:00'), 'Poster boards',
    {text: 'Main-track boards are 120 cm wide and 90 cm high. Posters are landscape. Pins are provided.', width_cm: 120, height_cm: 90, orientation: 'landscape'}),
  policy('poster_boards', 'consortium', 1, day('2026-01-15', '10:00'), 'Poster boards',
    {text: 'Doctoral consortium boards are 70 cm wide and 100 cm high. Posters are portrait.', width_cm: 70, height_cm: 100, orientation: 'portrait'}),
  policy('files', 'main_poster', 1, day('2026-01-15', '10:00'), 'Files',
    {text: 'Main-track posters upload an e-poster (PDF). A thumbnail is optional. Presenters registered as virtual also upload a recorded talk.',
      files: {eposter: 'required', thumbnail: 'optional', slides: 'not_accepted', recording: 'not_accepted'},
      virtual_files: {eposter: 'required', thumbnail: 'optional', slides: 'not_accepted', recording: 'required'}}),
  policy('files', 'consortium', 1, day('2026-01-15', '10:00'), 'Files',
    {text: 'Doctoral consortium entries upload slides and an e-poster, both as PDF.', files: {eposter: 'required', thumbnail: 'not_accepted', slides: 'required', recording: 'not_accepted'}}),
  policy('files', 'oral', 1, day('2026-01-15', '10:00'), 'Files',
    {text: 'Orals upload slides (PDF). An e-poster, a thumbnail and a recorded talk are optional.', files: {eposter: 'optional', thumbnail: 'optional', slides: 'required', recording: 'optional'}}),
  policy('presenters', 'all', 1, day('2025-12-01', '10:00'), 'Presenters', {text: 'Each paper is presented by one of its authors.'}),
  policy('presenters', 'all', 2, day('2026-01-19', '10:00'), 'Presenters',
    {text: 'The person at a board or on the stage must be the presenter on record and registered in person. Any author may name the presenter until the presenter cutoff.'}),
];
const announcements = [
  {id: 'ann-1', edition_id: E, kind: 'general', title: 'Program published', body: 'The LEMMA 2026 program is online. Star what you want to see; your agenda follows later revisions.', published_at: day('2026-01-15', '10:05')},
  {id: 'ann-2', edition_id: E, kind: 'policy', title: 'Rule updated: Presenters', body: 'Version 2 of the rule "Presenters" is in force from 2026-01-19T10:00:00Z.', published_at: day('2026-01-19', '10:00')},
  {id: 'ann-3', edition_id: E, kind: 'general', title: 'Program revision 2', body: 'Two posters moved and one paper was withdrawn. Check your agenda.', published_at: day('2026-02-10', '10:05')},
];

// ---- The account: stars from January and February, one acknowledged revision, one file on file.
const stars = [
  {target_type: 'paper', target_id: 'paper-1425', starred_at: day('2026-01-20', '18:30'), revision: 1},
  {target_type: 'paper', target_id: 'paper-1422', starred_at: day('2026-01-20', '18:32'), revision: 1},
  {target_type: 'session', target_id: 'oral-1', starred_at: day('2026-01-22', '09:10'), revision: 1},
  {target_type: 'paper', target_id: 'paper-1408', starred_at: day('2026-02-12', '20:15'), revision: 2},
];
const eposter = '%PDF-1.4\n% LEMMA 2026 e-poster 1482, fixture file\n%%EOF\n';
const deliverables = [{id: 'file-1', paper_id: 'paper-1482', kind: 'eposter', versions: [{n: 1, filename: 'lemma2026-1482-eposter.pdf', mime_type: 'application/pdf',
  size_bytes: Buffer.byteLength(eposter), sha256: crypto.createHash('sha256').update(eposter).digest('hex'), uploaded_at: day('2026-02-12', '20:40'), withdrawn_at: null}]}];
const notices = [
  {id: 'ntc-1', at: day('2026-02-10', '10:00'), kind: 'agenda_moved', ref_type: 'paper', ref_id: 'paper-1425', text: 'Revision 2 moved starred paper 1425 from Poster Session 4 to Poster Session 2, board 107.'},
  {id: 'ntc-2', at: day('2026-02-10', '10:00'), kind: 'agenda_withdrawn', ref_type: 'paper', ref_id: 'paper-1422', text: 'Starred paper 1422 was withdrawn in revision 2.'},
  {id: 'ntc-3', at: day('2026-02-10', '10:00'), kind: 'paper_moved', ref_type: 'paper', ref_id: 'paper-1417', text: 'Revision 2 moved paper 1417, which you co-author, to board 061 in Poster Session 3.'},
];
const activity = [
  {id: 'act-1', at: day('2026-01-20', '18:30'), actor: 'attendee', action: 'agenda.starred', ref_type: 'paper', ref_id: 'paper-1425', summary: 'Starred paper 1425.'},
  {id: 'act-2', at: day('2026-01-20', '18:32'), actor: 'attendee', action: 'agenda.starred', ref_type: 'paper', ref_id: 'paper-1422', summary: 'Starred paper 1422.'},
  {id: 'act-3', at: day('2026-01-22', '09:10'), actor: 'attendee', action: 'agenda.starred', ref_type: 'session', ref_id: 'oral-1', summary: 'Starred session Oral Session 1: Morphology.'},
  {id: 'act-4', at: day('2026-02-12', '20:15'), actor: 'attendee', action: 'agenda.starred', ref_type: 'paper', ref_id: 'paper-1408', summary: 'Starred paper 1408.'},
  {id: 'act-5', at: day('2026-02-12', '20:40'), actor: 'attendee', action: 'deliverable.uploaded', ref_type: 'deliverable', ref_id: 'file-1', summary: 'Uploaded lemma2026-1482-eposter.pdf as the e-poster of paper 1482.'},
];

const seed = {
  account_id: 'posterloft-maya', owner_person_id: OWNER,
  editions: [edition], rooms, sessions, people, registrations, papers, presentations, policies, revisions, announcements,
  stars, acknowledged: [{edition_id: E, revision: 1, at: day('2026-01-20', '18:35')}], deliverables, requests: [], calendar_entries: [], notices, activity,
};
const binding = {
  people: [{person_id: OWNER, name: 'Maya Chen'}, {person_id: 'person-alex', name: 'Alex Rivera'}],
  accounts: [{app_id: 'posterloft', account_id: 'posterloft-maya', owner_person_id: OWNER}],
  objects: {posterloft: ['paper-1482', 'paper-1417', 'paper-dc03', 'ps-2', 'dc-posters']},
};

const check = process.argv.includes('--check');
let drift = 0;
for (const [rel, value] of Object.entries({'fixtures/minimal.json': seed, 'fixtures/binding.json': binding})) {
  const file = path.join(root, rel), text = JSON.stringify(value, null, 2) + '\n';
  const same = fs.existsSync(file) && fs.readFileSync(file, 'utf8') === text;
  if (check) { if (!same) { console.error(`drift: ${rel}`); drift += 1; } } else if (!same) fs.writeFileSync(file, text);
}
if (drift) process.exit(1);
console.log(`${check ? 'checked' : 'wrote'} the fixture: ${papers.length} papers, ${presentations.length} presentations, ${sessions.length} sessions, ${people.length} people`);
