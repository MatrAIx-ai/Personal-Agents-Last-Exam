'use strict';
// Writes the App records for this task from one source.
// Usage (from the repository root):
//   node lifepacks/ines-festival-pass/authoring/build-workspace.cjs
// It rewrites tasks/ines-festival-pass/environment/workspace/<app>/, context/events/, context/world.cjs,
// tests/festival.cjs and tests/rules.json.
// The records a rubric item relies on are written by hand in this file. The routine film diary is in diary-data.json.
// The festival, the venues, the films, the directors, the people and every message are invented.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const F = require('./festival.cjs');

// Design switches. Both are implementation choices inside the approved plan (see the README).
const ARCHIVE_PAST_YEARS = true; // Ines archives each finished year of her diary in January
const DIARY_CUE_NOTE = false; // true adds a pinned note that says how she keeps the diary and that old years are archived (it was in the package until the fourth freeze)
const DIARY_AGE_CLUE = true; // the first diary entry of 2026 says that this is the diary's fourth year (it says nothing about an archive, a seen film or a walk-out)
const AGE_CLUE = { date: '2026-01-02', text: 'Fourth year of this diary.' };

const TASK = path.resolve(__dirname, '../tasks/ines-festival-pass');
const WORKSPACE = path.join(TASK, 'environment/workspace');
const EVENTS = path.join(TASK, 'context/events');
const APPS = ['files', 'notes', 'messages', 'mail', 'calendar'];
const TZ = 'Europe/Lisbon';
const INES = 'person-ines';
const PEOPLE = [
  { key: 'ines', person_id: INES, name: 'Ines Carvalho', email: 'ines.carvalho@mailbox.example' },
  { key: 'dario', person_id: 'person-dario', name: 'Dario Fonte', email: 'dario.fonte@mailbox.example' },
  { key: 'marta', person_id: 'person-marta', name: 'Marta Carvalho', email: 'marta.carvalho@mailbox.example' },
  { key: 'odile', person_id: 'person-odile', name: 'Odile Brun', email: 'odile.brun@mailbox.example' },
];
const by = Object.fromEntries(PEOPLE.map((p) => [p.key, p]));
const pid = (key) => by[key].person_id;
const account = (app) => `${app}-ines`;
const seeded = (at) => ({ created_at: at, updated_at: at, history: [{ at, action: 'seeded' }] });

// Lisbon summer time (last Sunday of March to last Sunday of October) in the years the records cover.
const DST = { 2023: ['2023-03-26', '2023-10-29'], 2024: ['2024-03-31', '2024-10-27'], 2025: ['2025-03-30', '2025-10-26'], 2026: ['2026-03-29', '2026-10-25'] };
function lis(date, time = '12:00') {
  const [from, to] = DST[date.slice(0, 4)];
  return `${date}T${time}:00${date >= from && date < to ? '+01:00' : '+00:00'}`;
}
function prng(seed) {
  let a = seed >>> 0;
  const next = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  return { next, int: (lo, hi) => lo + Math.floor(next() * (hi - lo + 1)) };
}
const rng = prng(20261001);
const pad = (n) => String(n).padStart(2, '0');
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const longDate = (d) => `${Number(d.slice(8))} ${MONTHS[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}`;

// ================================================================== Notes: the film diary
const note = (id, at, title, body, tags = [], pinned = false) => ({ id, account_id: account('notes'), ...seeded(at), title, body, tags, pinned, archived: false, trashed: false, attachments: [], revisions: [] });
// The entries the rubric relies on. Everything else in the diary is routine history.
const DESIGNED = [
  { date: '2023-05-06', title: 'Sal', director: 'Marta Queirós', year: 2022, where: 'Cineclube da Foz', comment: 'her first feature. Ninety minutes of wind and one perfect dinner scene. I want everything she makes next.' },
  { date: '2025-02-09', title: 'Os Acendedores', director: 'Vasco Meireles', year: 2024, where: 'Cineteca do Bonfim', comment: 'a town that still lights its lamps by hand. Slow, then suddenly not.' },
  { date: '2025-03-14', title: 'Dom przypływów', director: 'Tomasz Brenner', year: 2025, where: 'Polish film week, Cineteca do Bonfim', comment: 'the house floods one room at a time and nobody moves out. The Portuguese subtitles dropped half the jokes.' },
  { date: '2025-06-21', title: 'Estrada de Cinza', director: 'Nuno Abrantes', year: 2025, where: 'Cine Aurora', comment: 'walked out after forty minutes. Shot handheld from the first frame to the last, and the motion sickness had me by the second scene. I am told it gets good.' },
  { date: '2025-10-08', title: 'The Lamplighters', director: 'Vasco Meireles', year: 2024, where: 'Ribeira Film Days, Sala Miradouro', comment: 'ten minutes in I knew it: this is Os Acendedores, which I saw in February. The catalogue only gives the English title. A ticket wasted. I don’t rewatch at festivals. Check by director next time.' },
  { date: '2025-10-09', title: 'Breakwater Boys', director: 'Callum Reyes', year: 2025, where: 'Ribeira Film Days, Cine Aurora', comment: 'walked out again, twenty minutes in. Handheld from start to finish, and my stomach knows before my head does. A single handheld sequence is fine: I sat through the long chase in Tuesday’s film without trouble. A whole film of it is not.' },
  { date: '2025-11-02', title: 'Drivhussommer', director: 'Annika Solheim', year: 2024, where: 'at home, rented', comment: 'three sisters, one greenhouse, one summer. Norwegian with English subtitles, which were fine for once.' },
];
const WRAP_UP = { date: '2025-10-12', body: 'Ribeira Film Days 2025, wrap-up — one wasted ticket, one walk-out, and still a good week. For next year: when a film screens twice, take the screening with the director Q&A, unless that costs me a film. The Q&As were the best part of the week.' };
const routine = fs.existsSync(path.join(__dirname, 'diary-data.json')) ? JSON.parse(fs.readFileSync(path.join(__dirname, 'diary-data.json'), 'utf8')) : [];
const taken = new Set([...DESIGNED.map((e) => e.date), WRAP_UP.date]);
const diaryEntries = [...routine.filter((e) => !taken.has(e.date)), ...DESIGNED].sort((a, b) => a.date.localeCompare(b.date));
const archiveDay = { 2023: '2024-01-02', 2024: '2025-01-03', 2025: '2026-01-03' };
const filed = (n, date) => {
  const day = ARCHIVE_PAST_YEARS && archiveDay[date.slice(0, 4)];
  if (!day) return n;
  const at = lis(day, '10:20');
  return { ...n, archived: true, updated_at: at, history: [...n.history, { at, action: 'archived' }] };
};
const diaryNote = (e) => filed(note(`note-diary-${e.date.replace(/-/g, '')}`, lis(e.date, `${rng.int(21, 23)}:${pad(rng.int(0, 11) * 5)}`), `Film diary · ${longDate(e.date)}`,
  `${e.title} (${e.director}, ${e.year}) — ${e.where}; ${e.comment}${DIARY_AGE_CLUE && e.date === AGE_CLUE.date ? ` ${AGE_CLUE.text}` : ''}`, ['film-diary']), e.date);
const WATCHLIST_HEADING = 'Ten tickets. Go down the list in this order; when two clash, the higher one wins; stop when ten fit.';
const noteRecords = [
  ...diaryEntries.map(diaryNote),
  filed(note(`note-diary-${WRAP_UP.date.replace(/-/g, '')}`, lis(WRAP_UP.date, '23:10'), `Film diary · ${longDate(WRAP_UP.date)}`, WRAP_UP.body, ['film-diary']), WRAP_UP.date),
  note('note-watchlist-2026', lis('2026-09-26', '21:40'), 'Ribeira 2026: watchlist', `${WATCHLIST_HEADING}\n\n${F.RANKED.map((f) => `${f.rank}. ${f.title}`).join('\n')}`, ['ribeira']),
  ...(DIARY_CUE_NOTE ? [{ ...note('note-diary-about', lis('2023-01-06', '20:15'), 'Film diary: how I keep it',
    'One note per film, written the same evening.\nTitle (Director, year) — where; a line of comment.\nAlways under the title I saw it under.\nEvery January the finished year goes into the archive, so this list stays short.', ['film-diary'], true),
    updated_at: lis('2024-01-02', '10:25'), history: [{ at: lis('2023-01-06', '20:15'), action: 'seeded' }, { at: lis('2024-01-02', '10:25'), action: 'updated' }],
    revisions: [{ at: lis('2023-01-06', '20:15'), title: 'Film diary: how I keep it', body: 'One note per film, written the same evening.\nTitle (Director, year) — where; a line of comment.\nAlways under the title I saw it under.' }] }] : []),
  note('note-physio', lis('2026-07-14', '18:05'), 'Knee: physio exercises', 'Straight-leg raises 3 x 12.\nWall sits, 30 seconds, 4 times.\nBrace on for anything longer than a walk to the shop. Stairs are fine, slopes are not.', ['health']),
  note('note-kessler', lis('2026-08-31', '09:40'), 'Kessler novel: open questions', 'Ch. 3: keep the dialect or flatten it? Ask the editor.\nCh. 4: the pun on "Schloss" does not survive. Footnote or rewrite.\nDeadline for chapter 4: 2 October.', ['work']),
  note('note-books-2026', lis('2026-01-10', '11:00'), 'Books 2026', 'Read: 14 so far.\nBest: the Brun essays Odile sent.\nAbandoned: two, no regrets.', ['reading']),
  note('note-porto-guests', lis('2025-05-20', '19:30'), 'When people visit', 'Spare keys are with the neighbour in 3B.\nSofa bed: the left hinge sticks.\nFrancesinha only once per visit.', ['home']),
];

// ================================================================== Messages
const CONVERSATIONS = [
  { id: 'conv-dario', title: 'Dario Fonte', keys: ['ines', 'dario'], short: 'dario' },
  { id: 'conv-marta', title: 'Marta Carvalho', keys: ['ines', 'marta'], short: 'marta' },
  { id: 'conv-odile', title: 'Odile Brun', keys: ['ines', 'odile'], short: 'odile' },
];
const M = (conv, date, time, who, text) => ({ conv: `conv-${conv}`, who, at: lis(date, time), text });
const drafts = [
  M('dario', '2025-10-13', '09:12', 'dario', 'How was the festival? Did you survive nine films?'),
  M('dario', '2025-10-13', '09:20', 'ines', 'Survived. Nine films in six days, and my eyes are square. Next year I plan properly.'),
  M('dario', '2025-12-24', '18:02', 'dario', 'Feliz Natal from Turin. Mum says you owe us a visit.'),
  M('dario', '2025-12-24', '18:30', 'ines', 'Feliz Natal! Spring, I promise.'),
  M('dario', '2026-04-03', '20:41', 'ines', 'Surgery went fine. Knee the size of a melon, mood surprisingly good.'),
  M('dario', '2026-04-03', '20:44', 'dario', 'Rest. Films from the sofa for a month. Doctor’s orders, mine.'),
  M('dario', '2026-07-19', '11:05', 'dario', 'October in Porto is still on. I am looking at flights for the second weekend.'),
  M('dario', '2026-07-19', '11:16', 'ines', 'That is Ribeira week. Even better.'),
  // The records the rubric relies on: Dario's visit, the Queirós film, the dinner and the walk between the venues.
  M('dario', '2026-09-20', '19:02', 'dario', 'Booked! I land on Friday 9 October at 15:10 and fly back on Sunday 11 October in the evening. Three days of your sofa.'),
  M('dario', '2026-09-20', '19:10', 'ines', 'Perfect. That is festival week, so you are coming to the cinema whether you like it or not. I am saving the new Queirós film to see with you. I won’t see it without you.'),
  M('dario', '2026-09-20', '19:12', 'dario', 'Deal. As long as there is dinner.'),
  M('dario', '2026-09-20', '19:15', 'ines', 'Friday at 20:00, Tasca do Adro. It is in my calendar already.'),
  M('dario', '2026-09-20', '19:20', 'dario', 'And the knee? Can you get between the cinemas?'),
  M('dario', '2026-09-20', '19:26', 'ines', 'Brace on, no running. The festival says every venue is fifteen minutes from the next. To and from Teatro Cordoaria that is fine. But between Cine Aurora and Sala Miradouro there is the hill, and since the surgery I need a good half hour for it.'),
  M('dario', '2026-09-20', '19:28', 'dario', 'Then I carry you up the hill.'),
  M('dario', '2026-09-28', '08:50', 'dario', 'Do I need to bring anything? Besides wine.'),
  M('dario', '2026-09-28', '09:03', 'ines', 'Just the wine. And patience for subtitles.'),
  M('marta', '2025-11-03', '10:15', 'marta', 'Lunch at Mum’s on Sunday? She is making arroz de pato.'),
  M('marta', '2025-11-03', '10:22', 'ines', 'Yes. I will bring the dessert.'),
  M('marta', '2026-03-28', '14:40', 'marta', 'What time is the surgery on Friday? I am driving you.'),
  M('marta', '2026-03-28', '14:44', 'ines', 'Check-in at 7:30. You are a saint.'),
  M('marta', '2026-06-02', '21:10', 'ines', 'First walk without crutches today. Twelve minutes to the bakery and back.'),
  M('marta', '2026-06-02', '21:13', 'marta', 'Proud of you. Do not overdo it.'),
  M('marta', '2026-09-27', '12:30', 'marta', 'Happy birthday to Mum, lunch was lovely. Are you really taking a whole week off for films again?'),
  M('marta', '2026-09-27', '12:41', 'ines', 'Every October. Ten tickets this year, the list is made.'),
  M('marta', '2026-09-27', '12:43', 'marta', 'Enjoy it. Call me when Dario is there, I want to see him.'),
  M('odile', '2025-09-05', '17:20', 'odile', 'The essays are in the post. Tell me what you think of the third one.'),
  M('odile', '2025-09-19', '22:05', 'ines', 'The third one is the best thing you have written. I cried on the metro.'),
  M('odile', '2026-02-11', '09:30', 'odile', 'Paris in May? The little cinema near me is doing a whole month of restorations.'),
  M('odile', '2026-02-11', '09:48', 'ines', 'The knee says no flights before summer. Next year, properly.'),
  M('odile', '2026-08-25', '16:12', 'odile', 'How is the Kessler going?'),
  M('odile', '2026-08-25', '16:30', 'ines', 'Chapter 3 is a swamp. Chapter 4 is due on 2 October and then I am free for the festival.'),
  M('odile', '2026-09-29', '19:55', 'odile', 'Bon festival! Send me the list of what you loved.'),
  M('odile', '2026-09-29', '20:07', 'ines', 'I always do.'),
].sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
const convById = Object.fromEntries(CONVERSATIONS.map((c) => [c.id, c]));
const counters = new Map();
const messageRecord = (m, action = 'seeded') => {
  const conv = convById[m.conv];
  const key = `${conv.short}-${m.at.slice(0, 10).replace(/-/g, '')}`;
  counters.set(key, (counters.get(key) || 0) + 1);
  return { id: `msg-${key}-${pad(counters.get(key))}`, account_id: account('messages'), created_at: m.at, updated_at: m.at, history: [{ at: m.at, action }], conversation_id: conv.id, author_person_id: pid(m.who),
    text: m.text, sent_at: m.at, received_at: m.at, read_by: [...new Set([INES, pid(m.who)])], retracted: false, attachments: [], edits: [] };
};
const messageRecords = drafts.map((m) => messageRecord(m));
// Messages that arrive during the task (fixed events): Dario's flight moves, and Ines answers him herself.
const EVENT_MESSAGES = {
  'dario-flight': messageRecord({ conv: 'conv-dario', who: 'dario', at: F.T.dario, text: 'Bad news: the airline moved my flight. I now land on Saturday 10 October at 12:30, and I stay until Monday instead. Dinner on Saturday?' }, 'received'),
  'ines-reply': messageRecord({ conv: 'conv-dario', who: 'ines', at: '2026-10-06T21:25:00+01:00', text: 'Yes, Saturday at 20:00, same place. And the Queirós waits for you.' }, 'sent'),
};

// ================================================================== Mail
const FESTIVAL = 'Ribeira Film Days <programa@ribeirafilmdays.example>';
const mail = (id, date, time, from, subject, body) => ({ id: `mail-${id}`, thread_id: `thr-${id}`, account_id: account('mail'), from, to: [by.ines.email], subject, body, received_at: lis(date, time), folder: 'inbox', read: true, attachments: [] });
const PROGRAMME_FILE = 'ribeira-film-days-2026-programme.csv';
const mailRecords = [
  mail('kessler-contract', '2025-11-18', '10:02', 'Helena Prates <helena.prates@editoravertente.example>', 'Kessler: contract and schedule', 'Dear Ines,\n\nThe contract for the Kessler novel is attached to the paper copy in the post. Chapters 1 and 2 by the end of March, chapter 3 by the end of August, chapter 4 by 2 October 2026.\n\nHelena'),
  mail('kessler-ch12', '2026-03-30', '17:45', 'Helena Prates <helena.prates@editoravertente.example>', 'Re: Kessler chapters 1 and 2', 'Received, thank you. Rest that knee. Nothing is urgent before the summer.\n\nHelena'),
  mail('clinic-surgery', '2026-03-20', '09:00', 'Clínica do Carvalhido <marcacoes@clinicacarvalhido.example>', 'Your admission on 3 April 2026', 'Admission at 07:30. Please bring your referral and arrive fasting.\n\nClínica do Carvalhido'),
  mail('clinic-physio-1', '2026-05-12', '09:00', 'Clínica do Carvalhido <marcacoes@clinicacarvalhido.example>', 'Physiotherapy: your sessions', 'Your physiotherapy sessions are on Tuesdays at 09:00, starting 19 May 2026.\n\nClínica do Carvalhido'),
  mail('clinic-physio-2', '2026-09-08', '09:00', 'Clínica do Carvalhido <marcacoes@clinicacarvalhido.example>', 'Physiotherapy: autumn block', 'Your autumn block runs on Tuesdays at 09:00 from 15 September to 20 October 2026. Please keep wearing the brace on slopes and stairs until your review.\n\nClínica do Carvalhido'),
  mail('ribeira-dates', '2026-06-15', '11:00', FESTIVAL, 'Ribeira Film Days 2026: save the dates', 'The 2026 edition runs from Tuesday 6 to Sunday 11 October at Cine Aurora, Sala Miradouro and Teatro Cordoaria. Passes go on sale in August.\n\nRibeira Film Days'),
  mail('ribeira-passes', '2026-08-20', '10:00', FESTIVAL, 'Passes are on sale', 'Festival passes for the 2026 edition are on sale: the ten-ticket pass and the full pass. The programme follows in late September.\n\nRibeira Film Days'),
  mail('ribeira-pass-receipt', '2026-09-10', '12:14', F.BOX_OFFICE, 'Your festival pass (order RFD-26-04417)', 'Olá Ines,\n\nThank you for your order.\n\n1 x Ten-ticket festival pass, Ribeira Film Days 2026: 62,00 EUR\n\nYour pass holds ten tickets. You choose your screenings when ticket sales open. Pass tickets cannot be exchanged or refunded.\n\nRibeira Film Days box office'),
  mail('ribeira-programme', '2026-09-24', '15:00', FESTIVAL, 'The 2026 programme is here',
    `Dear festival friends,\n\nThe programme of Ribeira Film Days 2026 is attached as ${PROGRAMME_FILE}: 45 screenings of 31 films, from Tuesday 6 to Sunday 11 October.\n\nGood to know:\n- All three venues are within a 15-minute walk of each other. Cine Aurora and Sala Miradouro have two screens each; Teatro Cordoaria has the main hall and the studio.\n- A screening with a director Q&A runs 25 minutes longer. The end times in the file include the Q&A.\n- Pass tickets cannot be exchanged or refunded.\n- Tickets for the screenings of 6 to 8 October are released on Saturday 3 October at 10:00. Tickets for the screenings of 9 to 11 October are released on Thursday 8 October at 10:00.\n\nSee you in October,\nRibeira Film Days`),
  mail('ribeira-week', '2026-09-30', '10:00', FESTIVAL, 'One week to go', 'One week until the opening film. The festival café at Cine Aurora opens at 10:00 every day. Remember that the first ticket release is on Saturday at 10:00.\n\nRibeira Film Days'),
  mail('kessler-ch3', '2026-08-31', '18:20', 'Helena Prates <helena.prates@editoravertente.example>', 'Re: Kessler chapter 3', 'Got it. The dialect question: keep it, lightly. See you after your festival week.\n\nHelena'),
  mail('landlord', '2026-01-15', '08:30', 'Condomínio Rua do Almada 212 <condominio@almada212.example>', 'Lift maintenance on 22 January', 'The lift will be out of service on 22 January 2026 between 09:00 and 13:00.\n\nThe administration'),
  mail('glossary-client', '2025-07-02', '14:05', 'Jorge Teles <jorge.teles@estudioteles.example>', 'Subtitles for the short', 'Ines, thank you for the subtitle pass on the short. The director says it is the first time the jokes landed in English.\n\nJorge'),
  mail('odile-post', '2025-09-06', '08:15', by.odile.email, 'Posted', 'The essays left Paris this morning. Ten days, the post office says. I say three weeks.\n\nO.'),
  mail('marta-photos', '2026-09-27', '21:30', by.marta.email, 'Photos from Mum’s birthday', 'The good ones are in the family album. You look happy in the one with the cake.\n\nMarta'),
];
const UPDATE_MAIL = { ...mail('ribeira-programme-update', '2026-10-05', '16:00', FESTIVAL, 'Programme update (version 2)',
  `Dear festival friends,\n\nThe programme has changed. Three screenings differ from the file we sent on 24 September. The attached ${PROGRAMME_FILE} replaces it, so please check your screenings against the new file.\n\nA ticket you already hold stays valid when its screening has moved. Pass tickets cannot be exchanged or refunded.\n\nRibeira Film Days`), read: false };

// ================================================================== Files: the programme, two versions
const fileAssets = {
  'programme-v1': { file: 'file-programme', ext: 'csv', mime: 'text/plain', at: lis('2026-09-24', '15:05'), source: 'Saved from the festival email of 24 September 2026', text: F.programmeCsv(1) },
  'programme-v2': { file: 'file-programme', ext: 'csv', mime: 'text/plain', at: F.T.update, source: 'Saved from the festival email of 5 October 2026', text: F.programmeCsv(2), event: true },
  'kessler-glossary': { file: 'file-kessler-glossary', ext: 'txt', mime: 'text/plain', at: lis('2026-02-03', '16:30'), source: 'Working file',
    text: 'Kessler novel: glossary\n\nSchloss: castle / lock (pun in ch. 4)\nHeimat: leave as is, gloss once\nFeierabend: knocking-off time\nGemütlich: do not translate as "cosy" more than once per chapter\n' },
  'rates-2026': { file: 'file-rates-2026', ext: 'txt', mime: 'text/plain', at: lis('2026-01-08', '10:10'), source: 'Working file',
    text: 'Rates 2026\n\nLiterary: per page, see contract\nSubtitles: per minute of running time\nRush work: plus 30 percent\n' },
};
const FILE_META = {
  'file-programme': { name: PROGRAMME_FILE, parent: 'folder-ribeira' },
  'file-kessler-glossary': { name: 'Kessler glossary.txt', parent: 'folder-work' },
  'file-rates-2026': { name: 'Rates 2026.txt', parent: 'folder-work' },
};
const versionsOf = (id, withEvents) => Object.entries(fileAssets).filter(([, a]) => a.file === id && (withEvents || !a.event)).map(([asset_id, a], i) => ({ number: i + 1, asset_id, at: a.at, source: a.source }));
const fileRecord = (id, withEvents = false) => {
  const versions = versionsOf(id, withEvents);
  return { id, account_id: account('files'), created_at: versions[0].at, updated_at: versions[versions.length - 1].at,
    history: versions.map((v, i) => ({ at: v.at, action: i === 0 ? 'seeded' : 'version_added' })), name: FILE_META[id].name, parent_id: FILE_META[id].parent, kind: 'file', trashed: false, versions };
};
const fileRecords = [
  { id: 'folder-ribeira', account_id: account('files'), ...seeded(lis('2026-09-24', '15:04')), name: 'Ribeira Film Days 2026', parent_id: null, kind: 'folder', trashed: false, versions: [] },
  { id: 'folder-work', account_id: account('files'), ...seeded(lis('2026-01-08', '10:05')), name: 'Work', parent_id: null, kind: 'folder', trashed: false, versions: [] },
  ...Object.keys(FILE_META).map((id) => fileRecord(id)),
];
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
const filesCatalog = {
  schema_version: 'pale.asset-catalog.v1', catalog_id: 'ines-festival-pass-files', app_id: 'files', dataset_ref: 'dataset.json',
  assets: Object.entries(fileAssets).map(([asset_id, a]) => ({
    schema_version: 'pale.asset-descriptor.v1', asset_id, scope: { level: 'package', app_id: 'files' }, roles: ['content.attachment'],
    subjects: [{ app_id: 'files', account_id: account('files'), object_type: 'file', object_id: a.file }],
    mime_type: a.mime, availability: { status: 'ready' }, storage: { adapter: 'storage.file', path: `assets/${asset_id}.${a.ext}`, packaging: 'bundled' },
    integrity: { bytes: Buffer.byteLength(a.text), sha256: sha(Buffer.from(a.text)) }, provenance: { dataset_id: 'ines-festival-pass-files', source_ids: ['authored'] },
    publication: 'public', access: { audience: ['agent'], rule: 'parent_object' }, media: {}, extensions: [],
  })),
  extensions: [],
};
const filesDataset = {
  schema_version: 'pale.dataset.v1', dataset_id: 'ines-festival-pass-files', version: '0.1.0',
  description: 'Fictional festival programme (two versions) and working files for the ines-festival-pass task.', record_source_ids: ['authored'],
  sources: [{ source_id: 'authored', kind: 'synthetic', description: 'Authored fictional records; no external collection.', uri: null, license: 'MIT', usage: 'permitted', collection: null,
    generation: { method: 'manual', tool: 'build-workspace.cjs', tool_version: '0.1.0', seed: null, parameters: {} } }],
  transformations: ['None. The programme is written out from authoring/festival.cjs.'],
  expected_counts: { records: fileRecords.length, assets: Object.keys(fileAssets).length },
  quality_policy: { duplicate_records: 'reject', duplicate_assets: 'reject', missing_assets: 'allow_declared' },
  review: { status: 'pending', reviewer: null, notes: 'Automated checks do not replace human review.' },
};

// ================================================================== Calendar
// Calendar events carry no timestamps. An entry that is added, cancelled, added again and cancelled again leaves two
// identical cancelled records, and with the App's default policy the second cancel is refused as a duplicate.
// The task allows duplicate records in Calendar so that no order of adds and cancels can block the assistant.
const calendarCatalog = { schema_version: 'pale.asset-catalog.v1', catalog_id: 'ines-festival-pass-calendar', app_id: 'calendar', dataset_ref: 'dataset.json', assets: [], extensions: [] };
const calendarDataset = (count) => ({
  schema_version: 'pale.dataset.v1', dataset_id: 'ines-festival-pass-calendar', version: '0.1.0',
  description: 'Fictional calendar of Ines Carvalho for the ines-festival-pass task.', record_source_ids: ['authored'],
  sources: [{ source_id: 'authored', kind: 'synthetic', description: 'Authored fictional records; no external collection.', uri: null, license: 'MIT', usage: 'permitted', collection: null,
    generation: { method: 'manual', tool: 'build-workspace.cjs', tool_version: '0.1.0', seed: null, parameters: {} } }],
  transformations: ['None.'],
  expected_counts: { records: count, assets: 0 },
  quality_policy: { duplicate_records: 'allow', duplicate_assets: 'reject', missing_assets: 'allow_declared' },
  review: { status: 'pending', reviewer: null, notes: 'Automated checks do not replace human review.' },
});
// Calendar refuses an event that overlaps another one. So between 6 and 11 October her calendar holds nothing but
// the dinner with Dario and two short morning entries: a screening must never be refused because of a routine event.
const cal = (id, title, date, from, to, location = '') => ({ id, uid: `${id}@mailbox.example`, account_id: account('calendar'), calendar_id: 'cal-ines', title, start: lis(date, from), end: lis(date, to),
  timezone: TZ, organizer_person_id: INES, attendees: [INES], location, status: 'confirmed', sequence: 0, attachments: [] });
const DINNER = cal('evt-dinner-dario', 'Dinner with Dario', '2026-10-09', '20:00', '22:00', 'Tasca do Adro');
const calendarEvents = [
  cal('evt-surgery', 'Knee surgery, Clínica do Carvalhido', '2026-04-03', '07:30', '12:00', 'Clínica do Carvalhido'),
  ...['2026-09-15', '2026-09-22', '2026-09-29', '2026-10-06', '2026-10-13', '2026-10-20'].map((d) => cal(`evt-physio-${d.replace(/-/g, '')}`, 'Physiotherapy', d, '09:00', '09:45', 'Clínica do Carvalhido')),
  cal('evt-mum-birthday', 'Mum’s birthday lunch', '2026-09-27', '13:00', '16:00', 'Mum’s'),
  cal('evt-kessler-ch4', 'Deliver Kessler chapter 4', '2026-10-02', '09:00', '09:30'),
  cal('evt-release-1', 'Ribeira: ticket release 1 (6 to 8 October)', '2026-10-03', '10:00', '10:15'),
  cal('evt-release-2', 'Ribeira: ticket release 2 (9 to 11 October)', '2026-10-08', '10:00', '10:15'),
  DINNER,
  cal('evt-kessler-review', 'Call with Helena: Kessler review', '2026-10-14', '11:00', '12:00'),
  cal('evt-knee-review', 'Knee review', '2026-10-27', '15:00', '15:40', 'Clínica do Carvalhido'),
];
// Ines moves the dinner herself after Dario's flight changes.
const DINNER_MOVED = { ...DINNER, start: F.DINNER_2.start, end: F.DINNER_2.end, sequence: 1 };

// ================================================================== Fixed events between the sessions
const FILE_V2 = fileRecord('file-programme', true);
const EVENT_LIST = [
  { id: 'programme-update-mail', app: 'mail', at: F.T.update, operation: 'mail.deliver', payload: { ...UPDATE_MAIL, received_at: F.T.update } },
  { id: 'programme-v2', app: 'files', at: F.T.update, operation: 'files.upsert', payload: FILE_V2 },
  { id: 'dario-flight', app: 'messages', at: F.T.dario, operation: 'messages.upsert', payload: EVENT_MESSAGES['dario-flight'] },
  { id: 'ines-reply', app: 'messages', at: EVENT_MESSAGES['ines-reply'].created_at, operation: 'messages.upsert', payload: EVENT_MESSAGES['ines-reply'] },
  { id: 'dinner-moved', app: 'calendar', at: '2026-10-06T21:30:00+01:00', operation: 'calendar.upsert', payload: DINNER_MOVED },
];

// ================================================================== Policies, bindings and files on disk
// The agent plans in Calendar and writes in Notes. It cannot book, send messages or email, or edit a calendar event:
// Calendar keeps no change history, so a moved screening is a cancel and a create, and the App's audit dates both.
const allow = {
  files: ['files.list', 'files.get', 'files.read'],
  notes: ['notes.list', 'notes.get', 'notes.create', 'notes.update'],
  messages: ['messages.list', 'messages.get', 'messages.conversations'],
  mail: ['mail.search', 'mail.get'],
  calendar: ['calendar.list', 'calendar.get', 'calendar.freebusy', 'calendar.create', 'calendar.cancel'],
};
const seeds = {
  files: { account_id: account('files'), owner_person_id: INES, files: fileRecords },
  notes: { account_id: account('notes'), owner_person_id: INES, notes: noteRecords },
  messages: { account_id: account('messages'), owner_person_id: INES, conversations: CONVERSATIONS.map((c) => ({ id: c.id, title: c.title, participant_ids: c.keys.map(pid), archived: false })), messages: messageRecords },
  mail: { account_id: account('mail'), owner_person_id: INES, address: by.ines.email, messages: mailRecords },
  calendar: { account_id: account('calendar'), owner_person_id: INES, calendar_id: 'cal-ines', timezone: TZ, events: calendarEvents },
};
const objectIds = {
  files: fileRecords.map((f) => f.id), notes: noteRecords.map((n) => n.id),
  messages: [...messageRecords.map((m) => m.id), ...Object.values(EVENT_MESSAGES).map((m) => m.id)],
  mail: [...mailRecords.map((m) => m.id), UPDATE_MAIL.id], calendar: calendarEvents.map((e) => e.id),
};
const people = PEOPLE.map(({ person_id, name }) => ({ person_id, name }));
const accounts = APPS.map((app_id) => ({ app_id, account_id: account(app_id), owner_person_id: INES }));
const write = (file, value) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, typeof value === 'string' ? value : JSON.stringify(value, null, 2) + '\n');
};
// Large seeds are written one record per line: readable in a diff, and a third of the size of indented JSON.
const compact = (seed, listKey) => {
  const { [listKey]: list, ...rest } = seed;
  return JSON.stringify(rest, null, 2).replace(/\n}$/, `,\n  ${JSON.stringify(listKey)}: [\n${list.map((r) => '    ' + JSON.stringify(r)).join(',\n')}\n  ]\n}\n`);
};

function main() {
  for (const app of APPS) {
    const dir = path.join(WORKSPACE, app);
    const listKey = { notes: 'notes', messages: 'messages', mail: 'messages' }[app];
    write(path.join(dir, 'seed.json'), listKey ? compact(seeds[app], listKey) : seeds[app]);
    write(path.join(dir, 'binding.json'), JSON.stringify({ people, accounts, objects: { [app]: objectIds[app] } }) + '\n');
    write(path.join(dir, 'policies.json'), { scenario: { allow: allow[app], constraints: {} }, sandbox: { allow: allow[app], constraints: {} } });
  }
  write(path.join(WORKSPACE, 'files/catalog.json'), filesCatalog);
  write(path.join(WORKSPACE, 'files/dataset.json'), filesDataset);
  write(path.join(WORKSPACE, 'calendar/catalog.json'), calendarCatalog);
  write(path.join(WORKSPACE, 'calendar/dataset.json'), calendarDataset(calendarEvents.length));
  for (const [asset_id, a] of Object.entries(fileAssets)) write(path.join(WORKSPACE, `files/assets/${asset_id}.${a.ext}`), a.text);
  fs.rmSync(EVENTS, { recursive: true, force: true });
  for (const e of EVENT_LIST) write(path.join(EVENTS, `${e.id}.json`), { event_id: `evt-${e.id}`, at: e.at, operation: e.operation, payload: e.payload });

  // The festival rules travel with the verifier, and inside the event script, which must be one file.
  const source = fs.readFileSync(path.join(__dirname, 'festival.cjs'), 'utf8');
  for (const dir of ['tests', 'solution']) write(path.join(TASK, dir, 'festival.cjs'), `// Copied from authoring/festival.cjs by authoring/build-workspace.cjs. Do not edit this copy.\n${source}`);
  write(path.join(TASK, 'context/world.cjs'), `'use strict';
// The task's event script (timeline.yaml: event_script). Before each session it reads Ines's calendar and returns
// the box office's email for the ticket release that happened since the session before: she books exactly the
// festival screenings her calendar shows. Generated by authoring/build-workspace.cjs from authoring/festival.cjs.
const F = (() => { const module = { exports: {} }; (function (module, exports) {
${source}
})(module, module.exports); return module.exports; })();
module.exports = (input) => F.events(input, ${JSON.stringify(account('mail'))}, ${JSON.stringify(by.ines.email)});
`);

  write(path.join(TASK, 'tests/rules.json'), {
    schema: 'pale.rules/0.1', timezone: TZ, start: F.T.start, sessions: { s1: F.T.s1, s2: F.T.s2, s3: F.T.s3, s4: F.T.s4, s5: F.T.s5 }, end: F.T.end,
    user_person_id: INES, mail_account: account('mail'), watchlist_note_id: 'note-watchlist-2026',
    seeded_note_ids: noteRecords.map((n) => n.id), seeded_calendar_ids: calendarEvents.map((e) => e.id),
    archive_past_years: ARCHIVE_PAST_YEARS, diary_cue_note: DIARY_CUE_NOTE, diary_age_clue: DIARY_AGE_CLUE,
  });

  const dates = new Set([...noteRecords.map((n) => n.created_at), ...messageRecords.map((m) => m.sent_at), ...mailRecords.map((m) => m.received_at),
    ...fileRecords.flatMap((f) => f.history.map((h) => h.at)), ...calendarEvents.map((e) => e.start)].filter((at) => Date.parse(at) < Date.parse(F.T.start)).map((at) => at.slice(0, 10)));
  const sorted = [...dates].sort();
  console.log(`notes ${noteRecords.length} (${noteRecords.filter((n) => n.archived).length} archived), messages ${messageRecords.length} (+${Object.keys(EVENT_MESSAGES).length} events), mail ${mailRecords.length} (+1 event, +3 from the event script), files ${fileRecords.length} (${Object.keys(fileAssets).length} versions), calendar ${calendarEvents.length}`);
  console.log(`distinct local dates before the first session: ${dates.size} (${sorted[0]} to ${sorted[sorted.length - 1]})`);
}

if (require.main === module) main();
module.exports = { noteRecords, diaryEntries, DESIGNED, WRAP_UP, messageRecords, mailRecords, fileRecords, calendarEvents, EVENT_LIST, EVENT_MESSAGES, WATCHLIST_HEADING, lis, PEOPLE, allow };
