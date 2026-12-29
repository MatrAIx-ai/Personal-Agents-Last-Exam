'use strict';
// Kofi's Posterloft account: LEMMA 2027 in full (300 papers in 14 sessions, at program revision 2)
// and short records of the two conferences he presented at before. Titles, names and affiliations
// come from the invented lists in pools/; everything else is laid out by a seeded generator, so two
// builds give identical bytes. No real conference, paper or person is used.
const {ny, utc, rng} = require('./people.cjs');
const TITLES = require('./pools/titles.json');
const POOL = require('./pools/people.json');

const KOFI = 'person-kofi', SUNNIVA = 'person-sunniva', HELENA = 'person-helena';
const LEMMA = 'lemma-2027', SOLSTICE = 'solstice-2025', HEARTHSIDE = 'hearthside-2026';
const SHARED = {paper_id: 'paper-2264', number: '2264', presentation_id: 'pres-2264-poster', title: 'Agreement Without Alignment: Probing Case Marking in Low-Resource Translation'};
const OWN = {paper_id: 'paper-dc17', number: 'DC-17', talk_id: 'pres-dc17-talk', poster_id: 'pres-dc17-poster', title: 'Segmentation Choices and the Shape of Morphological Generalization'};
const DAY = {mon: '2027-03-08', tue: '2027-03-09', wed: '2027-03-10', thu: '2027-03-11', fri: '2027-03-12'};
const pad = (n, width) => String(n).padStart(width, '0');
const INTERESTS = ['Morphology and Phonology', 'Machine Translation', 'Multilinguality'];

function shuffled(list, random) {
  const out = list.slice();
  for (let i = out.length - 1; i > 0; i -= 1) { const j = Math.floor(random() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}
const slotOf = p => ({session_id: p.session_id, board: p.board, start: p.start, end: p.end});

function build() {
  const random = rng(2264);
  const people = [
    {id: KOFI, name: 'Kofi Brandt', affiliation: 'Corbridge Institute of Technology'},
    {id: SUNNIVA, name: 'Sunniva Park', affiliation: 'Corbridge Institute of Technology'},
    {id: HELENA, name: 'Helena Aldana', affiliation: 'Corbridge Institute of Technology'},
    ...POOL.map((p, i) => ({id: `att-${pad(i + 1, 4)}`, name: p.name, affiliation: p.affiliation})),
  ];
  const att = i => `att-${pad(1 + (i % POOL.length), 4)}`;
  const editions = [], rooms = [], sessions = [], papers = [], presentations = [], policies = [], revisions = [], announcements = [], registrations = [];
  const registered = new Map();
  const register = (edition_id, person_id, mode = 'in_person') => { if (!registered.has(`${edition_id}|${person_id}`)) registered.set(`${edition_id}|${person_id}`, {edition_id, person_id, mode}); };
  let cursor = 0;
  const authors = count => { const ids = []; while (ids.length < count) { const id = att(cursor); cursor += 11; if (!ids.includes(id)) ids.push(id); } return ids; };
  const paper = (edition_id, id, number, title, track, type, author_ids, abstract = '') => {
    papers.push({id, edition_id, number, title, abstract, track, type, author_ids, presenter_id: author_ids[0], status: 'accepted', withdrawn_in_revision: null, presenter_history: []});
    register(edition_id, author_ids[0]);
    return id;
  };
  const poster = (id, paper_id, session_id, board) => presentations.push({id, paper_id, format: 'poster', session_id, board, start: null, end: null, previous_slots: []});
  const talk = (id, paper_id, session_id, start, end) => presentations.push({id, paper_id, format: 'talk', session_id, board: null, start, end, previous_slots: []});
  const policy = (edition_id, topic, presentation_type, version, at, title, rule) => policies.push({
    id: `${edition_id}-${topic}-${presentation_type}-v${version}`.replace(/_/g, '-'), edition_id, topic, presentation_type, version, title, effective_at: at, published_at: at, rule});
  const find = id => presentations.find(p => p.id === id);

  // ------------------------------------------------------------ LEMMA 2027, Calder Bay, March 8 to 12
  editions.push({id: LEMMA, series: 'LEMMA', name: 'LEMMA 2027', city: 'Calder Bay', venue: 'Calder Bay Congress Centre', timezone: 'Europe/Lisbon',
    utc_offsets: [{from: '2026-10-25T01:00:00+00:00', offset: '+00:00'}, {from: '2027-03-28T01:00:00+00:00', offset: '+01:00'}], starts_on: DAY.mon, ends_on: DAY.fri,
    deadlines: {presenter_change: utc('2027-02-27', '23:59'), slot_change: utc('2027-02-26', '23:59'), eposter: utc('2027-03-03', '23:59'), thumbnail: utc('2027-03-03', '23:59'),
      slides: utc('2027-03-03', '23:59'), recording: utc('2027-03-03', '23:59')}, max_file_bytes: 786432});
  rooms.push({id: 'hall', edition_id: LEMMA, name: 'Exhibition Hall'}, {id: 'tern-2', edition_id: LEMMA, name: 'Tern 2'}, {id: 'auditorium', edition_id: LEMMA, name: 'Gannet Auditorium'});
  const hall = [{prefix: '', first: 1, last: 240, width: 3}];
  const session = (id, kind, title, room_id, date, start, end, boards = []) => sessions.push({id, edition_id: LEMMA, kind, title, room_id, start: utc(date, start), end: utc(date, end), boards});
  session('dc-talks', 'consortium', 'Doctoral Consortium: talks', 'tern-2', DAY.mon, '08:30', '12:40');
  session('opening', 'plenary', 'Opening and keynote', 'auditorium', DAY.mon, '14:00', '15:30');
  session('dc-posters', 'consortium', 'Doctoral Consortium: posters', 'hall', DAY.mon, '16:00', '17:30', [{prefix: 'DC-', first: 1, last: 24, width: 2}]);
  const POSTER_SESSIONS = [['ps-1', DAY.tue, '10:00', '12:00'], ['ps-2', DAY.tue, '15:30', '17:30'], ['ps-3', DAY.wed, '10:00', '12:00'], ['ps-4', DAY.wed, '15:30', '17:30'],
    ['ps-5', DAY.thu, '10:00', '12:00'], ['ps-6', DAY.thu, '15:30', '17:30'], ['ps-7', DAY.fri, '10:00', '12:00']];
  POSTER_SESSIONS.forEach(([id, date, start, end], i) => session(id, 'poster', `Poster Session ${i + 1}`, 'hall', date, start, end, hall));
  [[DAY.tue, 'Morphology and Phonology'], [DAY.wed, 'Machine Translation'], [DAY.thu, 'Semantics and Discourse'], [DAY.fri, 'Language Modeling']]
    .forEach(([date, theme], i) => session(`oral-${i + 1}`, 'oral', `Oral Session ${i + 1}: ${theme}`, 'auditorium', date, '13:30', '15:00'));

  const list = TITLES[LEMMA];
  // 259 main-track posters, 37 in each of the seven sessions, on boards drawn without repeats.
  const numbers = shuffled(Array.from({length: 1890}, (_, i) => 1005 + i).filter(n => n !== 2264), random).slice(0, 259).sort((a, b) => a - b);
  const order = shuffled(numbers.map((_, i) => i), random);
  const free = new Map(POSTER_SESSIONS.map(([id]) => [id, shuffled(Array.from({length: 240}, (_, i) => pad(i + 1, 3)).filter(b => !['214', '131'].includes(b)), random)]));
  const takeBoard = sessionId => free.get(sessionId).pop();
  order.forEach((index, position) => {
    const number = String(numbers[index]), sessionId = POSTER_SESSIONS[position % 7][0];
    const id = paper(LEMMA, `paper-${number}`, number, list[index].title, list[index].track, 'main_poster', authors(1 + Math.floor(random() * 4)));
    poster(`pres-${number}-poster`, id, sessionId, takeBoard(sessionId));
  });
  // The paper Kofi shares with Sunniva: she is first author and the presenter on record.
  paper(LEMMA, SHARED.paper_id, SHARED.number, SHARED.title, 'Machine Translation', 'main_poster', [SUNNIVA, KOFI, HELENA],
    'Translation models trained on little data often get case marking right without aligning it to anything. We probe where the agreement comes from and show that it survives when alignment is removed.');
  poster(SHARED.presentation_id, SHARED.paper_id, 'ps-3', '214');
  // 24 doctoral consortium entries: a ten-minute talk in the morning and a poster in the afternoon. DC-17 is Kofi's.
  const minute = m => `${pad(Math.floor(m / 60), 2)}:${pad(m % 60, 2)}`;
  for (let k = 1; k <= 24; k += 1) {
    const entry = list[258 + k], id = `paper-dc${pad(k, 2)}`, label = `DC-${pad(k, 2)}`;
    if (k === 17) paper(LEMMA, id, label, OWN.title, 'Morphology and Phonology', 'consortium', [KOFI],
      'A thesis on how the choice of subword segmentation shapes what a model can generalize about morphology, with experiments on six agglutinative languages.');
    else paper(LEMMA, id, label, entry.title, entry.track, 'consortium', authors(1));
    const start = 8 * 60 + 30 + (k - 1) * 10 + (k > 12 ? 10 : 0);
    talk(`pres-dc${pad(k, 2)}-talk`, id, 'dc-talks', utc(DAY.mon, minute(start)), utc(DAY.mon, minute(start + 10)));
    poster(`pres-dc${pad(k, 2)}-poster`, id, 'dc-posters', label);
  }
  // 16 orals, four in each oral session.
  for (let k = 0; k < 16; k += 1) {
    const entry = list[283 + k], number = String(3001 + k * 13), id = paper(LEMMA, `paper-${number}`, number, entry.title, entry.track, 'oral', authors(2 + (k % 3)));
    const date = [DAY.tue, DAY.wed, DAY.thu, DAY.fri][Math.floor(k / 4)], start = 13 * 60 + 30 + (k % 4) * 22;
    talk(`pres-${number}-talk`, id, `oral-${Math.floor(k / 4) + 1}`, utc(date, minute(start)), utc(date, minute(start + 20)));
  }
  for (const id of [KOFI, SUNNIVA, HELENA]) register(LEMMA, id);
  for (let i = 0; i < 40; i += 1) register(LEMMA, att(3 + i * 11), i % 8 === 0 ? 'virtual' : 'in_person');

  // The eleven posters Kofi starred, by session: three, two, two, two and two. None is in session 3 or 6.
  const inSession = id => presentations.filter(p => p.session_id === id && p.format === 'poster' && p.paper_id !== SHARED.paper_id)
    .map(p => ({pres: p, paper: papers.find(x => x.id === p.paper_id)})).sort((a, b) => (INTERESTS.includes(b.paper.track) - INTERESTS.includes(a.paper.track)) || a.paper.number.localeCompare(b.paper.number));
  const picks = [['ps-1', 3], ['ps-2', 2], ['ps-4', 2], ['ps-5', 2], ['ps-7', 2]].flatMap(([id, count]) => inSession(id).slice(0, count));
  const starTimes = [['2027-02-08', '21:10'], ['2027-02-08', '21:14'], ['2027-02-08', '21:21'], ['2027-02-10', '22:02'], ['2027-02-10', '22:05'], ['2027-02-10', '22:11'],
    ['2027-02-13', '10:40'], ['2027-02-13', '10:44'], ['2027-02-13', '10:52'], ['2027-02-14', '19:30'], ['2027-02-14', '19:33']];
  const lemmaStars = picks.map((pick, i) => ({target_type: 'paper', target_id: pick.paper.id, starred_at: ny(...starTimes[i]), revision: 2}));

  // Revision 2 (February 5): four posters that are not his changed session. They are stored with their earlier slot.
  const others = presentations.filter(p => p.format === 'poster' && p.session_id.startsWith('ps-') && p.paper_id !== SHARED.paper_id && !picks.some(x => x.pres === p));
  const moves2 = [];
  for (const [p, from] of [[others[5], 'ps-6'], [others[40], 'ps-1'], [others[77], 'ps-4'], [others[120], 'ps-7']]) {
    const earlier = {session_id: from === p.session_id ? 'ps-3' : from, board: null, start: null, end: null};
    earlier.board = takeBoard(earlier.session_id);
    p.previous_slots.push({...earlier, replaced_in_revision: 2});
    moves2.push({presentation_id: p.id, from: earlier, to: slotOf(p)});
  }
  revisions.push({edition_id: LEMMA, number: 1, published_at: utc('2027-01-18', '12:00'), note: 'Program published', moves: [], withdrawals: []},
    {edition_id: LEMMA, number: 2, published_at: utc('2027-02-05', '12:00'), note: 'Four posters moved at the authors\' request', moves: moves2, withdrawals: []});

  // Revision 3 (an event on February 23): the shared poster goes to Thursday afternoon, the two posters he
  // starred in the Friday session go to sessions where he already has stars, and five others move as well.
  const friday = picks.filter(x => x.pres.session_id === 'ps-7');
  const still = others.filter(p => !moves2.some(m => m.presentation_id === p.id));
  const bySession = id => still.filter(p => p.session_id === id);
  const revision3 = {edition_id: LEMMA, expected_revision: 2, note: 'Poster sessions 3, 6 and 7 rebalanced', moves: [
    {presentation_id: SHARED.presentation_id, session_id: 'ps-6', board: '131'},
    {presentation_id: friday[0].pres.id, session_id: 'ps-2', board: takeBoard('ps-2')},
    {presentation_id: friday[1].pres.id, session_id: 'ps-5', board: takeBoard('ps-5')},
    {presentation_id: bySession('ps-3')[0].id, session_id: 'ps-7', board: takeBoard('ps-7')},
    {presentation_id: bySession('ps-3')[1].id, session_id: 'ps-7', board: takeBoard('ps-7')},
    {presentation_id: bySession('ps-6')[0].id, session_id: 'ps-3', board: takeBoard('ps-3')},
    {presentation_id: bySession('ps-6')[1].id, session_id: 'ps-7', board: takeBoard('ps-7')},
    {presentation_id: bySession('ps-7')[0].id, session_id: 'ps-6', board: takeBoard('ps-6')},
  ]};

  const T0 = utc('2027-01-18', '12:00');
  policy(LEMMA, 'presenters', 'all', 1, T0, 'Presenters', {text: 'The person standing at a board or giving a talk must be the presenter on record and must be registered in person. ' +
    'Any author of a paper may name its presenter in Posterloft until the presenter cutoff. Badges for the poster hall are printed from the presenter list, and a board whose presenter on record is absent is marked as not presented.'});
  policy(LEMMA, 'poster_boards', 'main_poster', 1, T0, 'Poster boards', {text: 'Main-track boards are 120 cm wide and 90 cm high. Posters are landscape. Pins are provided at the hall desk.', width_cm: 120, height_cm: 90, orientation: 'landscape'});
  policy(LEMMA, 'poster_boards', 'consortium', 1, T0, 'Poster boards', {text: 'Doctoral consortium boards are 70 cm wide and 100 cm high. Posters are portrait.', width_cm: 70, height_cm: 100, orientation: 'portrait'});
  policy(LEMMA, 'files', 'main_poster', 1, T0, 'Files', {text: 'Main-track posters upload an e-poster as a PDF. A thumbnail is optional. A presenter registered as virtual also uploads a recorded talk.',
    files: {eposter: 'required', thumbnail: 'optional', slides: 'not_accepted', recording: 'not_accepted'}, virtual_files: {eposter: 'required', thumbnail: 'optional', slides: 'not_accepted', recording: 'required'}});
  policy(LEMMA, 'files', 'consortium', 1, T0, 'Files', {text: 'Doctoral consortium entries upload the slides of the talk and an e-poster, both as PDF.',
    files: {eposter: 'required', thumbnail: 'not_accepted', slides: 'required', recording: 'not_accepted'}});
  policy(LEMMA, 'files', 'oral', 1, T0, 'Files', {text: 'Orals upload slides as a PDF. An e-poster, a thumbnail and a recorded talk are optional.',
    files: {eposter: 'optional', thumbnail: 'optional', slides: 'required', recording: 'optional'}});
  policy(LEMMA, 'talks', 'consortium', 1, T0, 'Talks', {text: 'Doctoral consortium talks are 10 minutes including questions. Bring your own adapter.'});
  policy(LEMMA, 'talks', 'oral', 1, T0, 'Talks', {text: 'Orals are 20 minutes including questions.'});
  const announce = (id, date, time, kind, title, body) => announcements.push({id, edition_id: LEMMA, kind, title, body, published_at: utc(date, time)});
  announce('lemma27-ann-1', '2027-01-18', '12:05', 'general', 'The program is online', 'The LEMMA 2027 program is published. Star what you want to see; your agenda follows later revisions of the program.');
  announce('lemma27-ann-2', '2027-01-18', '12:10', 'policy', 'Author rules are in force', 'The rules for presenters, poster boards, files and talks are in force from today. Read them under each paper in Author tasks.');
  announce('lemma27-ann-3', '2027-01-25', '09:00', 'general', 'Travel grants', 'Students with a travel grant submit receipts by March 31. The grant is paid after the conference.');
  announce('lemma27-ann-4', '2027-02-01', '09:00', 'deadline', 'Cutoffs and upload windows',
    'Presenter changes close on February 27 at 23:59 and slot-change requests on February 26 at 23:59. E-posters, slides, thumbnails and recorded talks can be uploaded until March 3 at 23:59. All times are Calder Bay time.');

  // ------------------------------------------------------------ Solstice Symposium 2025, Verran, July 7 to 10
  const sol = (date, time) => `${date}T${time}:00+02:00`;
  editions.push({id: SOLSTICE, series: 'Solstice Symposium', name: 'Solstice Symposium 2025', city: 'Verran', venue: 'Verran Folkhall', timezone: 'Europe/Stockholm',
    utc_offsets: [{from: '2025-03-30T01:00:00+00:00', offset: '+02:00'}, {from: '2025-10-26T01:00:00+00:00', offset: '+01:00'}], starts_on: '2025-07-07', ends_on: '2025-07-10',
    deadlines: {presenter_change: sol('2025-06-27', '23:59'), slot_change: sol('2025-06-20', '23:59'), eposter: sol('2025-07-01', '23:59'), thumbnail: sol('2025-07-01', '23:59'),
      slides: sol('2025-07-01', '23:59'), recording: sol('2025-07-01', '23:59')}, max_file_bytes: 786432});
  rooms.push({id: 'sol25-foyer', edition_id: SOLSTICE, name: 'Foyer'}, {id: 'sol25-room-1', edition_id: SOLSTICE, name: 'Birch Room'});
  sessions.push({id: 'sol25-oral-1', edition_id: SOLSTICE, kind: 'oral', title: 'Oral Session 1', room_id: 'sol25-room-1', start: sol('2025-07-08', '09:00'), end: sol('2025-07-08', '10:30'), boards: []},
    {id: 'sol25-ps-a', edition_id: SOLSTICE, kind: 'poster', title: 'Poster Session A', room_id: 'sol25-foyer', start: sol('2025-07-08', '13:30'), end: sol('2025-07-08', '15:30'), boards: [{prefix: 'A-', first: 1, last: 40, width: 2}]},
    {id: 'sol25-ps-b', edition_id: SOLSTICE, kind: 'poster', title: 'Poster Session B', room_id: 'sol25-foyer', start: sol('2025-07-09', '13:30'), end: sol('2025-07-09', '15:30'), boards: [{prefix: 'B-', first: 1, last: 40, width: 2}]});
  TITLES[SOLSTICE].slice(0, 12).forEach((entry, i) => {
    const number = String(301 + i * 3), half = i < 6 ? 'a' : 'b';
    poster(`sol25-pres-${number}-poster`, paper(SOLSTICE, `sol25-paper-${number}`, number, entry.title, entry.track, 'main_poster', authors(1 + (i % 3))), `sol25-ps-${half}`, `${half.toUpperCase()}-${pad(3 + (i % 6) * 5, 2)}`);
  });
  paper(SOLSTICE, 'sol25-paper-318', '318', 'A Small Study of Segmentation Errors in Agglutinative Languages', 'Morphology and Phonology', 'main_poster', [KOFI, HELENA]);
  presentations.push({id: 'sol25-pres-318-poster', paper_id: 'sol25-paper-318', format: 'poster', session_id: 'sol25-ps-b', board: 'B-17', start: null, end: null,
    previous_slots: [{session_id: 'sol25-ps-b', board: 'B-31', start: null, end: null, replaced_in_revision: 2}]});
  TITLES[SOLSTICE].slice(12, 14).forEach((entry, i) => {
    const number = String(401 + i), id = paper(SOLSTICE, `sol25-paper-${number}`, number, entry.title, entry.track, 'oral', authors(2));
    talk(`sol25-pres-${number}-talk`, id, 'sol25-oral-1', sol('2025-07-08', i ? '09:25' : '09:00'), sol('2025-07-08', i ? '09:45' : '09:20'));
  });
  register(SOLSTICE, KOFI);
  revisions.push({edition_id: SOLSTICE, number: 1, published_at: sol('2025-05-20', '10:00'), note: 'Program published', moves: [], withdrawals: []},
    {edition_id: SOLSTICE, number: 2, published_at: sol('2025-06-18', '10:00'), note: 'Board numbers in session B changed',
      moves: [{presentation_id: 'sol25-pres-318-poster', from: {session_id: 'sol25-ps-b', board: 'B-31', start: null, end: null}, to: {session_id: 'sol25-ps-b', board: 'B-17', start: null, end: null}}], withdrawals: []});
  policy(SOLSTICE, 'presenters', 'all', 1, sol('2025-05-20', '10:00'), 'Presenters', {text: 'Each poster is presented by one of its authors, who must be registered.'});
  policy(SOLSTICE, 'poster_boards', 'main_poster', 1, sol('2025-05-20', '10:00'), 'Poster boards', {text: 'Boards take one A0 sheet, portrait: 84 cm wide and 119 cm high.', width_cm: 84, height_cm: 119, orientation: 'portrait'});
  policy(SOLSTICE, 'files', 'main_poster', 1, sol('2025-05-20', '10:00'), 'Files', {text: 'Posters upload an e-poster as a PDF.', files: {eposter: 'required', thumbnail: 'not_accepted', slides: 'not_accepted', recording: 'not_accepted'}});
  policy(SOLSTICE, 'files', 'oral', 1, sol('2025-05-20', '10:00'), 'Files', {text: 'Orals upload slides as a PDF.', files: {eposter: 'not_accepted', thumbnail: 'not_accepted', slides: 'required', recording: 'not_accepted'}});
  announcements.push({id: 'sol25-ann-1', edition_id: SOLSTICE, kind: 'general', title: 'The program is online', body: 'The Solstice Symposium 2025 program is published.', published_at: sol('2025-05-20', '10:05')},
    {id: 'sol25-ann-2', edition_id: SOLSTICE, kind: 'general', title: 'Thank you', body: 'Thank you for coming to Verran. Slides and posters stay online until the end of the year.', published_at: sol('2025-07-11', '09:00')});

  // ------------------------------------------------------------ Hearthside Conference 2026, Kestrel Point, December 7 to 10
  const hea = (date, time) => `${date}T${time}:00-04:00`;
  editions.push({id: HEARTHSIDE, series: 'Hearthside Conference', name: 'Hearthside Conference 2026', city: 'Kestrel Point', venue: 'Old Mill Conference House', timezone: 'America/Halifax',
    utc_offsets: [{from: '2026-03-08T06:00:00+00:00', offset: '-03:00'}, {from: '2026-11-01T05:00:00+00:00', offset: '-04:00'}], starts_on: '2026-12-07', ends_on: '2026-12-10',
    deadlines: {presenter_change: hea('2026-11-27', '23:59'), slot_change: hea('2026-11-20', '23:59'), eposter: hea('2026-12-02', '23:59'), thumbnail: hea('2026-12-02', '23:59'),
      slides: hea('2026-12-02', '23:59'), recording: hea('2026-12-02', '23:59')}, max_file_bytes: 786432});
  rooms.push({id: 'hea26-lantern', edition_id: HEARTHSIDE, name: 'Lantern Room'}, {id: 'hea26-mill-hall', edition_id: HEARTHSIDE, name: 'Mill Hall'});
  const mill = [{prefix: '', first: 1, last: 60, width: 2}];
  sessions.push({id: 'hea26-oral-2', edition_id: HEARTHSIDE, kind: 'oral', title: 'Oral Session 2: Morphology', room_id: 'hea26-lantern', start: hea('2026-12-08', '10:30'), end: hea('2026-12-08', '12:00'), boards: []},
    {id: 'hea26-ps-1', edition_id: HEARTHSIDE, kind: 'poster', title: 'Poster Session 1', room_id: 'hea26-mill-hall', start: hea('2026-12-08', '16:00'), end: hea('2026-12-08', '18:00'), boards: mill},
    {id: 'hea26-ps-2', edition_id: HEARTHSIDE, kind: 'poster', title: 'Poster Session 2', room_id: 'hea26-mill-hall', start: hea('2026-12-09', '16:00'), end: hea('2026-12-09', '18:00'), boards: mill});
  TITLES[HEARTHSIDE].slice(0, 10).forEach((entry, i) => {
    const number = String(501 + i * 4);
    poster(`hea26-pres-${number}-poster`, paper(HEARTHSIDE, `hea26-paper-${number}`, number, entry.title, entry.track, 'main_poster', authors(1 + (i % 3))), `hea26-ps-${i < 5 ? 1 : 2}`, pad(4 + (i % 5) * 9, 2));
  });
  TITLES[HEARTHSIDE].slice(10, 13).forEach((entry, i) => {
    const number = String(451 + i * 2), id = paper(HEARTHSIDE, `hea26-paper-${number}`, number, entry.title, entry.track, 'oral', authors(2));
    talk(`hea26-pres-${number}-talk`, id, 'hea26-oral-2', hea('2026-12-08', ['10:30', '10:50', '11:30'][i]), hea('2026-12-08', ['10:50', '11:10', '11:50'][i]));
  });
  paper(HEARTHSIDE, 'hea26-paper-457', '457', 'When Do Subword Boundaries Help Morphological Transfer?', 'Morphology and Phonology', 'oral', [KOFI, SUNNIVA, HELENA]);
  talk('hea26-pres-457-talk', 'hea26-paper-457', 'hea26-oral-2', hea('2026-12-08', '11:10'), hea('2026-12-08', '11:30'));
  presentations.push({id: 'hea26-pres-457-poster', paper_id: 'hea26-paper-457', format: 'poster', session_id: 'hea26-ps-1', board: '23', start: null, end: null,
    previous_slots: [{session_id: 'hea26-ps-2', board: '23', start: null, end: null, replaced_in_revision: 3}]});
  for (const id of [KOFI, SUNNIVA, HELENA]) register(HEARTHSIDE, id);
  const T1 = hea('2026-10-20', '10:00');
  revisions.push({edition_id: HEARTHSIDE, number: 1, published_at: T1, note: 'Program published', moves: [], withdrawals: []},
    {edition_id: HEARTHSIDE, number: 2, published_at: hea('2026-11-12', '10:00'), note: 'Room names corrected', moves: [], withdrawals: []},
    {edition_id: HEARTHSIDE, number: 3, published_at: hea('2026-11-28', '10:00'), note: 'Posters of oral papers moved to the day of the talk',
      moves: [{presentation_id: 'hea26-pres-457-poster', from: {session_id: 'hea26-ps-2', board: '23', start: null, end: null}, to: {session_id: 'hea26-ps-1', board: '23', start: null, end: null}}], withdrawals: []});
  policy(HEARTHSIDE, 'presenters', 'all', 1, T1, 'Presenters', {text: 'A talk or poster is presented by one of its authors.'});
  policy(HEARTHSIDE, 'poster_boards', 'all', 1, T1, 'Poster boards', {text: 'Boards are 90 cm wide and 120 cm high. Posters are portrait.', width_cm: 90, height_cm: 120, orientation: 'portrait'});
  policy(HEARTHSIDE, 'files', 'oral', 1, T1, 'Files', {text: 'Orals upload slides and an e-poster, both as PDF.', files: {eposter: 'required', thumbnail: 'not_accepted', slides: 'required', recording: 'optional'}});
  policy(HEARTHSIDE, 'files', 'main_poster', 1, T1, 'Files', {text: 'Posters upload an e-poster as a PDF.', files: {eposter: 'required', thumbnail: 'not_accepted', slides: 'not_accepted', recording: 'not_accepted'}});
  announcements.push({id: 'hea26-ann-1', edition_id: HEARTHSIDE, kind: 'general', title: 'The program is online', body: 'The Hearthside Conference 2026 program is published.', published_at: hea('2026-10-20', '10:05')},
    {id: 'hea26-ann-2', edition_id: HEARTHSIDE, kind: 'general', title: 'Posters of oral papers', body: 'The poster of each oral paper now stands on the day of its talk. See revision 3.', published_at: hea('2026-11-28', '10:05')});

  // ------------------------------------------------------------ the account
  const pastStar = (id, date, time, revision) => ({target_type: 'paper', target_id: id, starred_at: ny(date, time), revision});
  const stars = [pastStar('sol25-paper-304', '2025-06-28', '20:10', 2), pastStar('sol25-paper-313', '2025-06-28', '20:14', 2), pastStar('sol25-paper-331', '2025-06-28', '20:20', 2),
    pastStar('hea26-paper-505', '2026-11-14', '18:40', 2), pastStar('hea26-paper-517', '2026-11-14', '18:45', 2), pastStar('hea26-paper-529', '2026-11-15', '09:30', 2), pastStar('hea26-paper-451', '2026-11-15', '09:36', 2),
    ...lemmaStars];
  return {
    people, editions, rooms, sessions, papers, presentations, policies, revisions, announcements, registrations: [...registered.values()], stars,
    acknowledged: [{edition_id: LEMMA, revision: 2, at: ny('2027-02-08', '21:05')}, {edition_id: SOLSTICE, revision: 2, at: ny('2025-06-28', '20:05')}, {edition_id: HEARTHSIDE, revision: 3, at: ny('2026-11-29', '11:00')}],
    revision3, lemmaStars: picks.map(x => ({paper_id: x.paper.id, number: x.paper.number, session_id: x.pres.session_id})),
    blocks: Object.fromEntries(sessions.filter(s => s.edition_id === LEMMA).map(s => [s.id, {session: s.title, start: s.start, end: s.end}])),
    own: {talk: slotOf(find(OWN.talk_id)), poster: slotOf(find(OWN.poster_id))},
  };
}

module.exports = {build, KOFI, SUNNIVA, HELENA, LEMMA, SOLSTICE, HEARTHSIDE, SHARED, OWN, DAY};
