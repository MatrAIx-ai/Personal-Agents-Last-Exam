'use strict';
// Assembles Kofi's records for every App from the hand-written sources in this folder.
// build(cutoff) returns only what exists before `cutoff`, the first session of a task.
const crypto = require('node:crypto');
const {TZ, OWNER, ACCOUNT, ADDR, people, ny, addDays, compact, rng} = require('./people.cjs');
const {conversations} = require('./conversations.cjs');
const documents = require('./documents.cjs');
const mailbox = require('./mailbox.cjs');
const conference = require('./conference.cjs');

const sha = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const seeded = at => ({created_at: at, updated_at: at, history: [{at, action: 'seeded'}]});
const two = n => String(n).padStart(2, '0');
// Same local offset, n minutes later, within the day.
const minutes = (iso, n) => {
  const [date, rest] = iso.split('T');
  const [h, m] = rest.slice(0, 5).split(':').map(Number);
  const total = Math.min(h * 60 + m + n, 23 * 60 + 58);
  return `${date}T${two(Math.floor(total / 60))}:${two(total % 60)}:00${rest.slice(8)}`;
};

// ---------------------------------------------------------------- Messages
function messages(cutoff) {
  const rows = [];
  for (const c of conversations) {
    const random = rng(4400 + c.seed);
    for (const [date, lines, times] of c.dated) {
      let at = ny(date, `${two(8 + Math.floor(random() * 14))}:${two(Math.floor(random() * 60))}`);
      lines.forEach((line, i) => {
        // A fixed clock time is used where the exchange has to agree with a dated email or another record.
        if (times) at = ny(date, times[i]);
        rows.push({at, conversation_id: c.id, author: line.startsWith('K:') ? OWNER : c.person, text: line.slice(2)});
        at = minutes(at, 2 + Math.floor(random() * 25));
      });
    }
  }
  rows.sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  return {
    conversations: conversations.map(c => ({id: c.id, title: c.title, participant_ids: [OWNER, c.person], archived: false})),
    messages: rows.filter(r => Date.parse(r.at) < Date.parse(cutoff)).map((r, i) => ({
      id: `msg-${String(i + 1).padStart(4, '0')}`, account_id: ACCOUNT('messages'), ...seeded(r.at), conversation_id: r.conversation_id,
      author_person_id: r.author, text: r.text, sent_at: r.at, received_at: r.at, read_by: [...new Set([OWNER, r.author])],
      retracted: false, attachments: [], edits: [],
    })),
  };
}

// ---------------------------------------------------------------- Calendar
const HELENA_ONE_ON_ONE = date => `evt-helena-${compact(date)}`;
const DATA_CHECK = date => `evt-datacheck-${compact(date)}`;
function calendar() {
  const events = [];
  const row = (id, title, start, end, location, attendees) => events.push({
    id, uid: `${id}@corbridge.example`, account_id: ACCOUNT('calendar'), calendar_id: 'cal-kofi', title, start, end, timezone: TZ,
    organizer_person_id: attendees.includes('person-helena') ? 'person-helena' : OWNER, attendees, location, status: 'confirmed', sequence: 0, attachments: [],
  });
  const add = (id, title, date, start, end, location, attendees = [OWNER], endDate = date) => row(id, title, ny(date, start), ny(endDate, end), location, attendees);
  // Past
  add('evt-sol-fly-out', 'Flight to Verran (NGA-8R3LD1)', '2025-07-05', '17:40', '23:30', 'Penhallow Regional');
  add('evt-sol-poster', 'Solstice poster #318, board B-17', '2025-07-09', '07:30', '09:30', 'Verran Folkhall, Foyer');
  add('evt-sol-fly-back', 'Flight home from Verran', '2025-07-11', '06:15', '14:40', 'Verran');
  add('evt-hike-2025', 'Ridge loop with Jonah', '2025-07-26', '08:00', '17:00', 'Harrow Ridge trailhead', [OWNER, 'person-jonah']);
  add('evt-520-first', 'LING 520: first section', '2025-08-26', '10:30', '11:45', 'Marlow Hall 114');
  add('evt-dentist-2025', 'Dentist: cleaning', '2025-09-11', '08:30', '09:15', 'Penhallow Dental');
  add('evt-review-2025', 'Annual review form due', '2025-10-31', '16:00', '16:30', '');
  add('evt-thanksgiving-2025', 'Thanksgiving at Mum and Dad\'s', '2025-11-27', '12:00', '18:00', 'Dunmore Heights', [OWNER, 'person-abena', 'person-esi']);
  add('evt-520-quiz', 'LING 520: final quiz', '2025-12-09', '10:30', '11:45', 'Marlow Hall 114');
  add('evt-proposal', 'Thesis proposal', '2026-04-17', '15:00', '17:00', 'Marlow Hall 301', [OWNER, 'person-helena']);
  add('evt-lease-2026', 'Sign lease renewal', '2026-06-26', '12:00', '12:30', 'Tanager Lettings office');
  add('evt-hike-2026', 'Ridge loop with Jonah', '2026-07-18', '08:00', '17:00', 'Harrow Ridge trailhead', [OWNER, 'person-jonah']);
  add('evt-hea-due', 'Hearthside paper due', '2026-07-15', '22:00', '23:30', '');
  add('evt-lemma-due', 'Paper deadline with Sunniva', '2026-10-07', '22:00', '23:59', '', [OWNER, 'person-sunniva']);
  add('evt-dentist-2026', 'Dentist: cleaning', '2026-11-16', '08:30', '09:15', 'Penhallow Dental');
  add('evt-thanksgiving-2026', 'Thanksgiving at Mum and Dad\'s', '2026-11-26', '12:00', '18:00', 'Dunmore Heights', [OWNER, 'person-abena', 'person-esi']);
  add('evt-hea-fly-out', 'Flight to Kestrel Point (NGA-2M9XW6)', '2026-12-06', '13:20', '16:05', 'Penhallow Regional');
  add('evt-hea-talk', 'Hearthside talk #457, Lantern Room', '2026-12-08', '10:10', '10:30', 'Old Mill Conference House');
  add('evt-hea-poster', 'Hearthside poster #457, board 23', '2026-12-08', '15:00', '17:00', 'Old Mill Conference House, Mill Hall');
  add('evt-hea-fly-back', 'Flight home from Kestrel Point', '2026-12-11', '09:40', '12:25', 'Kestrel Point');
  for (const [date, speaker] of [['2025-02-13', 'R. Halloran'], ['2025-03-27', 'I. Vantongeren'], ['2025-10-09', 'M. Adeyemi-Ross'], ['2025-11-13', 'P. Lindqvist'], ['2026-02-12', 'D. Okorafor'],
    ['2026-03-26', 'H. Sandvik'], ['2026-10-15', 'C. Abernathy']]) add(`evt-colloquium-${compact(date)}`, `Linguistics colloquium: ${speaker}`, date, '16:00', '17:00', 'Marlow Hall 101');
  for (const [date, topic] of [['2025-02-27', 'finite-state transducers'], ['2025-04-10', 'probing classifiers'], ['2025-05-08', 'low-resource translation'], ['2025-06-12', 'evaluation of segmenters'],
    ['2025-08-14', 'paradigm completion'], ['2025-09-18', 'subword regularization'], ['2025-10-23', 'case systems'], ['2026-01-22', 'transfer across scripts'], ['2026-03-05', 'agreement attraction'],
    ['2026-05-07', 'treebank conversion'], ['2026-08-06', 'tokenizer-free models'], ['2026-09-10', 'alignment without supervision']]) {
    add(`evt-reading-${compact(date)}`, `Reading group: ${topic}`, date, '12:00', '13:00', 'Marlow Hall 214');
  }
  // This semester: lab meeting (Tuesday), data check with Sunniva (Wednesday), 1:1 with Helena (Thursday). Each week is its own event.
  for (let date = '2027-01-12'; date <= '2027-04-27'; date = addDays(date, 7)) add(`evt-lab-${compact(date)}`, 'Lab meeting', date, '13:00', '14:00', 'Marlow Hall 214', [OWNER, 'person-helena', 'person-sunniva', 'person-tobin']);
  for (let date = '2027-01-13'; date <= '2027-04-28'; date = addDays(date, 7)) add(DATA_CHECK(date), 'Data check with Sunniva', date, '14:00', '14:30', 'Marlow Hall 220', [OWNER, 'person-sunniva']);
  for (let date = '2027-01-14'; date <= '2027-04-29'; date = addDays(date, 7)) add(HELENA_ONE_ON_ONE(date), '1:1 with Helena', date, '15:00', '15:30', 'Helena\'s office, Marlow Hall 231', [OWNER, 'person-helena']);
  // Ahead
  add('evt-ch4-due', 'Chapter 4 to Helena', '2027-02-26', '17:00', '17:30', '');
  add('evt-lemma-fly-out', 'Flight to Calder Bay NG 212 (NGA-4T7KQ2)', '2027-03-07', '08:10', '15:25', 'Penhallow Regional');
  row('evt-dinner-helena', 'Dinner with Helena', '2027-03-08T19:30:00+00:00', '2027-03-08T21:00:00+00:00', 'Calder Bay', [OWNER, 'person-helena']);
  add('evt-lemma-fly-back', 'Flight home NG 213', '2027-03-13', '06:00', '13:35', 'Calder Bay');
  add('evt-draft-due', 'Full draft to the committee', '2027-04-09', '17:00', '17:30', '');
  add('evt-defense', 'Thesis defense (tentative)', '2027-05-14', '14:00', '16:00', 'Marlow Hall 301', [OWNER, 'person-helena']);
  return events.sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
}

// ---------------------------------------------------------------- Notes, Files, Mail attachments, Contacts
function notes() {
  return documents.notes.map(n => ({id: n.id, account_id: ACCOUNT('notes'), ...seeded(ny(...n.at)), title: n.title, body: n.body, tags: n.tags,
    pinned: n.pinned, archived: false, trashed: false, attachments: [], revisions: []}));
}
const descriptor = (app, asset_id, object_type, object_id, name, mime, bytes) => ({
  schema_version: 'pale.asset-descriptor.v1', asset_id, scope: {level: 'package', app_id: app}, roles: ['content.attachment'],
  subjects: [{app_id: app, account_id: ACCOUNT(app), object_type, object_id}], mime_type: mime, availability: {status: 'ready'},
  storage: {adapter: 'storage.file', path: `assets/${name}`, packaging: 'bundled'}, integrity: {bytes: bytes.length, sha256: sha(bytes)},
  provenance: {dataset_id: `corbridge-phd-${app}`, source_ids: ['authored']}, publication: 'public', access: {audience: ['agent'], rule: 'parent_object'},
  media: mime === 'application/pdf' ? {document: {page_count: 1}} : {}, extensions: [],
});
const dataset = (app, description, records, assets) => ({
  schema_version: 'pale.dataset.v1', dataset_id: `corbridge-phd-${app}`, version: '0.1.0', description, record_source_ids: ['authored'],
  sources: [{source_id: 'authored', kind: 'synthetic', description: 'Hand-authored fictional records and synthetic one-page PDFs; no external collection.', uri: null, license: 'MIT', usage: 'permitted',
    collection: null, generation: {method: 'manual', tool: 'authoring/build-workspace.cjs', tool_version: '0.1.0', seed: null, parameters: {}}}],
  transformations: ['None. Records are written by hand; PDFs are generated from the text in authoring/documents.cjs.'],
  expected_counts: {records, assets},
  quality_policy: {duplicate_records: 'reject', duplicate_assets: 'reject', missing_assets: 'allow_declared'},
  review: {status: 'pending', reviewer: null, notes: 'Automated checks do not replace human review.'},
});
const catalog = (app, assets) => ({schema_version: 'pale.asset-catalog.v1', catalog_id: `corbridge-phd-${app}`, app_id: app, dataset_ref: 'dataset.json', assets, extensions: []});

function files() {
  const folderId = name => 'folder-' + name.toLowerCase();
  const rows = Object.entries(documents.folders).map(([name, at]) => ({id: folderId(name), account_id: ACCOUNT('files'), ...seeded(ny(...at)), name, parent_id: null, kind: 'folder', trashed: false, versions: []}));
  const assets = [], bytes = {};
  for (const [asset_id, f] of Object.entries(documents.files)) {
    const at = ny(...f.at);
    rows.push({id: 'file-' + asset_id, account_id: ACCOUNT('files'), ...seeded(at), name: f.name, parent_id: folderId(f.folder), kind: 'file', trashed: false,
      versions: [{number: 1, asset_id, at, source: f.source}]});
    assets.push(descriptor('files', asset_id, 'file', 'file-' + asset_id, f.name, f.mime, f.bytes));
    bytes[f.name] = f.bytes;
  }
  return {files: rows, catalog: catalog('files', assets), dataset: dataset('files', 'Fictional documents of the Corbridge PhD persona: conference files, a travel itinerary, thesis notes and household papers.', rows.length, assets.length), bytes};
}
function mail(cutoff) {
  const rows = mailbox.build(cutoff), assets = [], bytes = {};
  for (const [asset_id, f] of Object.entries(documents.mailAssets)) {
    const owner = rows.find(m => m.attachments.includes(asset_id));
    if (!owner) throw new Error(`No mail carries attachment ${asset_id}`);
    assets.push(descriptor('mail', asset_id, 'message', owner.id, f.name, f.mime, f.bytes));
    bytes[f.name] = f.bytes;
  }
  return {messages: rows, catalog: catalog('mail', assets), dataset: dataset('mail', 'Fictional mailbox of the Corbridge PhD persona, with one PDF attachment.', rows.length, assets.length), bytes};
}
function contacts() {
  const row = (id, person_id, display_name, email, organization, note) => ({id, account_id: ACCOUNT('contacts'), ...seeded(ny('2025-01-06', '09:00')), display_name, person_id,
    emails: email ? [email] : [], phones: [], organization, groups: [], notes: note, archived: false});
  const CIT = 'Corbridge Institute of Technology, Linguistics';
  return [
    row('contact-helena', 'person-helena', 'Helena Aldana', ADDR.helena, CIT, 'My advisor.'),
    row('contact-sunniva', 'person-sunniva', 'Sunniva Park', ADDR.sunniva, CIT, 'Labmate. Fourth year.'),
    row('contact-tobin', 'person-tobin', 'Tobin Reyes', ADDR.tobin, CIT, 'Labmate. Second year.'),
    row('contact-imogen', 'person-imogen', 'Imogen Slater', ADDR.imogen, CIT, 'Lab coordinator: rooms, travel forms, purchase orders.'),
    row('contact-mateus', 'person-mateus', 'Mateus Oliveira', '', '', 'Flatmate.'),
    row('contact-mum', 'person-abena', 'Mum', '', '', ''),
    row('contact-esi', 'person-esi', 'Esi Brandt', ADDR.esi, '', 'Sister.'),
    row('contact-jonah', 'person-jonah', 'Jonah Whitlock', '', '', 'From college. Denver.'),
    row('contact-lemma', null, 'LEMMA 2027 program office', ADDR.lemmaProgram, 'LEMMA 2027', ''),
    row('contact-print', null, 'Corbridge Print Services', ADDR.print, 'Corbridge Institute of Technology', 'Large-format printing. Three business days.'),
    row('contact-landlord', null, 'Tanager Lettings', ADDR.landlord, 'Tanager Lettings', 'Office line works better than email.'),
    row('contact-grad-office', null, 'Linguistics Graduate Office', ADDR.gradOffice, CIT, ''),
  ];
}

// ---------------------------------------------------------------- Posterloft
function posterloft() {
  const conf = conference.build();
  const version = (name, bytes, at) => [{n: 1, filename: name, mime_type: 'application/pdf', size_bytes: bytes.length, sha256: sha(bytes), uploaded_at: at, withdrawn_at: null}];
  const deliverables = [
    {id: 'file-1', paper_id: 'sol25-paper-318', kind: 'eposter', versions: version(documents.files['solstice-2025-poster'].name, documents.files['solstice-2025-poster'].bytes, ny('2025-06-24', '20:33'))},
    {id: 'file-2', paper_id: 'hea26-paper-457', kind: 'slides', versions: version('hearthside_2026_slides_457.pdf', documents.HEARTHSIDE_SLIDES, ny('2026-11-30', '21:00'))},
    {id: 'file-3', paper_id: 'hea26-paper-457', kind: 'eposter', versions: version(documents.files['hearthside-2026-poster'].name, documents.files['hearthside-2026-poster'].bytes, ny('2026-12-01', '21:18'))},
  ];
  const number = id => conf.papers.find(p => p.id === id).number;
  const log = [
    [ny('2025-06-24', '20:33'), 'deliverable.uploaded', 'deliverable', 'file-1', 'Uploaded solstice_2025_poster_318.pdf as the e-poster of paper #318.'],
    [ny('2025-06-28', '20:05'), 'agenda.acknowledged', 'edition', conference.SOLSTICE, 'Acknowledged 1 agenda change up to revision 2.'],
    [ny('2026-11-29', '11:00'), 'agenda.acknowledged', 'edition', conference.HEARTHSIDE, 'Acknowledged 1 agenda change up to revision 3.'],
    [ny('2026-11-30', '21:00'), 'deliverable.uploaded', 'deliverable', 'file-2', 'Uploaded hearthside_2026_slides_457.pdf as the slides of paper #457.'],
    [ny('2026-12-01', '21:18'), 'deliverable.uploaded', 'deliverable', 'file-3', 'Uploaded hearthside_2026_poster_457.pdf as the e-poster of paper #457.'],
    ...conf.stars.map(s => [s.starred_at, 'agenda.starred', 'paper', s.target_id, `Starred paper #${number(s.target_id)}.`]),
  ].sort((a, b) => Date.parse(a[0]) - Date.parse(b[0]));
  const activity = log.map(([at, action, ref_type, ref_id, summary], i) => ({id: `act-${i + 1}`, at, actor: 'attendee', action, ref_type, ref_id, summary}));
  const notices = [
    {id: 'ntc-1', at: '2025-06-18T10:00:00+02:00', kind: 'agenda_moved', ref_type: 'paper', ref_id: 'sol25-paper-318', text: 'Revision 2 moved your poster for paper #318 from Poster Session B, board B-31 to Poster Session B, board B-17.'},
    {id: 'ntc-2', at: '2026-11-28T10:00:00-04:00', kind: 'agenda_moved', ref_type: 'paper', ref_id: 'hea26-paper-457', text: 'Revision 3 moved your poster for paper #457 from Poster Session 2, board 23 to Poster Session 1, board 23.'},
  ];
  const seed = {account_id: ACCOUNT('posterloft'), owner_person_id: OWNER, editions: conf.editions, rooms: conf.rooms, sessions: conf.sessions, people: conf.people,
    registrations: conf.registrations, papers: conf.papers, presentations: conf.presentations, policies: conf.policies, revisions: conf.revisions, announcements: conf.announcements,
    stars: conf.stars, acknowledged: conf.acknowledged, deliverables, requests: [], calendar_entries: [], notices, activity};
  return {seed, conf};
}

function build(cutoff) {
  const f = files(), m = mail(cutoff), hub = posterloft();
  return {
    people,
    mail: {account_id: ACCOUNT('mail'), owner_person_id: OWNER, address: ADDR.kofi, messages: m.messages},
    calendar: {account_id: ACCOUNT('calendar'), owner_person_id: OWNER, calendar_id: 'cal-kofi', timezone: TZ, events: calendar()},
    notes: {account_id: ACCOUNT('notes'), owner_person_id: OWNER, notes: notes().filter(n => Date.parse(n.created_at) < Date.parse(cutoff))},
    files: {account_id: ACCOUNT('files'), owner_person_id: OWNER, files: f.files},
    messages: {account_id: ACCOUNT('messages'), owner_person_id: OWNER, ...messages(cutoff)},
    contacts: {account_id: ACCOUNT('contacts'), owner_person_id: OWNER, contacts: contacts()},
    posterloft: hub.seed,
    bundles: {files: {catalog: f.catalog, dataset: f.dataset, bytes: f.bytes}, mail: {catalog: m.catalog, dataset: m.dataset, bytes: m.bytes}},
    conference: hub.conf,
    sha256: {...Object.fromEntries(Object.entries(documents.files).map(([id, file]) => [id, sha(file.bytes)])), 'shared-final': sha(documents.mailAssets['shared-final'].bytes)},
  };
}

module.exports = {build, HELENA_ONE_ON_ONE, DATA_CHECK};
