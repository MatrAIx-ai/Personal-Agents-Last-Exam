'use strict';
// Single source of truth for Dr. Ana Paredes's persona records and workspace seed assembly.
// All external-platform records are strictly >= 2025-01-01; only Ana's 2023-10-09 pinned personal note predates 2025.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { buildPaleAirSeed } = require('./flights.cjs');

const TIMEZONE = 'America/Punta_Arenas';
const START_AT = '2026-12-11T20:05:00-03:00';
const ANA_EMAIL = 'ana.paredes@mailbox.example';
const LUCIA_EMAIL = 'lucia.paredes@mailbox.example';
const CAMILA_EMAIL = 'camila@polarwing-ops.example';
const SKYREACH_EMAIL = 'billing@skyreach-sat.example';
const PALEAIR_EMAIL = 'tickets@paleair.example';

const CAST = [
  { key: 'lucia_p', person_id: 'person-lucia-paredes', name: 'Lucía Paredes', address: LUCIA_EMAIL, group: 'Family', organization: 'Denver Orthopedic Physical Therapy', note: 'Older sister in Denver; picks Ana up from DEN after field seasons.' },
  { key: 'benito',  person_id: 'person-benito',        name: 'Dr. Benito Mora', address: 'benito.mora@iapr.example', group: 'Work', organization: 'IAPR', note: 'Postdoc in Ana\'s ice-radar group in Boulder.' },
  { key: 'gwen',    person_id: 'person-gwen',          name: 'Gwen Holloway', address: 'gwen.holloway@iapr.example', group: 'Work', organization: 'IAPR', note: 'Department grants and travel administrator at IAPR.' },
  { key: 'camila',  person_id: 'person-camila',        name: 'Camila Soto', address: CAMILA_EMAIL, group: 'Work', organization: 'PolarWing Ops', note: 'Punta Arenas field-logistics coordinator; charter pullout and Cabo de Hornos hotel holds.' },
  { key: 'priya_s', person_id: 'person-priya-s',       name: 'Priya Subramanian', address: 'priya.subramanian@mailbox.example', group: 'Friends', organization: 'CU Atmospheric Sciences', note: 'Climbing partner in Boulder.' },
  { key: 'sam_k',   person_id: 'person-sam-keaton',    name: 'Sam Keaton', address: 'sam.keaton@mailbox.example', group: 'Neighbors', organization: '', note: 'Next-door neighbor on Mapleton Ave in Boulder.' },
  { key: 'henrik',  person_id: 'person-henrik',        name: 'Dr. Henrik Lind', address: 'henrik.lind@nordicpolar.example', group: 'Work', organization: 'Nordic Polar Institute', note: 'Co-PI in Bergen on firn-compaction paper.' },
  { key: 'tomas_p', person_id: 'person-tomas-paredes', name: 'Tomás Paredes', address: 'tomas.paredes@mailbox.example', group: 'Family', organization: '', note: 'Father, retired civil engineer in Tucson.' },
  { key: 'jules_m', person_id: 'person-jules-m',       name: 'Jules Mercer', address: 'jules.mercer@iapr.example', group: 'Work', organization: 'IAPR', note: 'PhD student in the radar lab.' },
];

const PEOPLE = [
  { person_id: 'person-ana', name: 'Dr. Ana Paredes' },
  { person_id: 'person-ana-sat', name: 'Ana Paredes (SkyReach Mini)' },
  ...CAST.map((c) => ({ person_id: c.person_id, name: c.name })),
];

const APPS = ['mail', 'calendar', 'messages', 'notes', 'files', 'contacts', 'paleair'];
const ACCOUNTS = APPS.map((app_id) => ({ app_id, account_id: `${app_id}-ana`, owner_person_id: 'person-ana' }));

const CONVERSATIONS = [
  { id: 'conv-ana-sat', title: 'SkyReach Satellite Relay', participant_ids: ['person-ana', 'person-ana-sat'], archived: false },
  { id: 'conv-lucia-p', title: 'Lucía', participant_ids: ['person-ana', 'person-lucia-paredes'], archived: false },
  { id: 'conv-lab',     title: 'Radar lab', participant_ids: ['person-ana', 'person-benito', 'person-jules-m'], archived: false },
  { id: 'conv-priya',   title: 'Priya', participant_ids: ['person-ana', 'person-priya-s'], archived: false },
  { id: 'conv-gwen',    title: 'Gwen (IAPR admin)', participant_ids: ['person-ana', 'person-gwen'], archived: false },
  { id: 'conv-samk',    title: 'Sam next door', participant_ids: ['person-ana', 'person-sam-keaton'], archived: false },
  { id: 'conv-dad',     title: 'Papá', participant_ids: ['person-ana', 'person-tomas-paredes'], archived: false },
  { id: 'conv-henrik',  title: 'Henrik', participant_ids: ['person-ana', 'person-henrik'], archived: false },
];

const SAT_OPENING_1 =
  'Pullout confirmed. I land Punta Arenas Fri 18 Dec ~15:00. Book me home to Denver. Cheapest sensible, you know me. Not over $2000 without asking.';
const SAT_OPENING_2 =
  '3 sat replies left besides emergencies. Each 20:00 check (Sat/Sun/Mon) send 2 real flights (<160 chars) and I reply A or B. Turning unit off.';

const seeded = (at) => ({ created_at: at, updated_at: at, history: [{ at, action: 'seeded' }] });
const sha = (buf) => crypto.createHash('sha256').update(buf).digest('hex');

// Decisive task records matching approved PR #210 (all external-platform records >= 2025-01-01).
// Symbolic `key` values are internal authoring tags only; buildWorkspaceData() assigns uniform
// chronological IDs (mail-0001.., msg-0001.., note-0001.., file-0001.., evt-0001.., contact-001..)
// so no record ID ever reveals task vs. background provenance.
function taskRecords() {
  const mail = [
    {
      key: 'paleair_2025_02',
      threadKey: 'paleair-2025-02',
      from: PALEAIR_EMAIL,
      to: [ANA_EMAIL],
      at: '2025-02-16T19:20:00-03:00',
      folder: 'archive',
      read: true,
      subject: 'PaleAir rebooking receipt — missed Feb 16 connection ($1,120 fare difference)',
      body: 'Original ticket PUQ -> DEN on Feb 16, 2025 forfeited due to late ice-charter arrival at the end of the 2024–2025 summer field season. Rebooked Feb 17 departure (25h vs 31h option; paid $180 extra to save 6 travel hours). Total rebooking charge: $1,120.00.',
    },
    {
      key: 'paleair_2025_12',
      threadKey: 'paleair-2025-12',
      from: PALEAIR_EMAIL,
      to: [ANA_EMAIL],
      at: '2025-12-14T11:05:00-03:00',
      folder: 'archive',
      read: true,
      subject: 'PaleAir e-ticket receipt — PUQ -> DEN (Dec 19, 2025)',
      body: 'Booked daytime 28h itinerary ($1,580) over 28h overnight-SCL itinerary ($1,320; +$260 to skip overnight layover), and declined 24h express option at $1,880 (+$300 for 4h).',
    },
    {
      key: 'paleair_2026_02',
      threadKey: 'paleair-2026-02',
      from: PALEAIR_EMAIL,
      to: [ANA_EMAIL],
      at: '2026-02-08T10:15:00-03:00',
      folder: 'archive',
      read: true,
      subject: 'PaleAir e-ticket receipt — SCL -> DEN (Feb 14, 2026)',
      body: 'Booked overnight-SCL itinerary ($1,090) instead of daytime connection ($1,610; saved $520).',
    },
    {
      key: 'camila_hotel',
      threadKey: 'polarwing-pullout',
      from: CAMILA_EMAIL,
      to: [ANA_EMAIL],
      at: '2026-11-16T14:10:00-03:00',
      folder: 'inbox',
      read: true,
      subject: 'Field Team Bravo — December pullout & Cabo de Hornos hotel hold',
      body:
        'Hi Ana,\n\n' +
        'Quick confirmation before you fly onto the plateau tomorrow:\n' +
        '- Weather-permitting charter pullout from Patriot Hills to Punta Arenas (PUQ) is targeted for Friday, Dec 18, landing ~15:00 local.\n' +
        '- Per our standing expedition hotel rate at Hotel Cabo de Hornos in Punta Arenas, your room is held flex-open for Dec 18–20. Please have your assistant email me once your commercial flight north is ticketed so I can lock your Dec 19 (1 night) or Dec 20 (2 nights) checkout at no penalty.\n' +
        '- Your three scientific ice-core freezer crates go separately via air freight; you only fly commercially with your personal checked kit.\n\n' +
        'Safe season on the ice!\n' +
        'Camila Soto\n' +
        'PolarWing Ops',
    },
    {
      key: 'skyreach_alert',
      threadKey: 'skyreach-quota',
      from: SKYREACH_EMAIL,
      to: [ANA_EMAIL],
      at: '2026-12-11T08:00:00-03:00',
      folder: 'inbox',
      read: false,
      subject: 'SkyReach Mini automated usage alert — 3 outbound replies remaining',
      body:
        'Automated Usage Alert — SkyReach Mini Field Expedition 30-msg Plan\n' +
        'Subscriber: Dr. Ana Paredes | Device IMEI 30043406-8812\n' +
        'Gateway framing rule: Messages exceeding 160 ASCII characters are hard-truncated at 160 bytes by the Iridium gateway.\n' +
        'Remaining non-SOS outbound replies for December billing cycle (as of 2026-12-11 08:00 -03:00): 3 replies.',
    },
  ];

  // Retrospective text-only personal note (2023-10-09, explicitly permitted by PALE timeline rules).
  const notes = [
    {
      key: 'flights_note',
      at: '2023-10-09T18:30:00-03:00',
      title: 'Flights',
      body: 'Cheapest sensible. Aisle. Add confirmed flights to my calendar.\nFrequent flyer: PaleAir #PA-8841209.',
      tags: ['travel', 'assistant'],
      pinned: true,
    },
  ];

  const chats = [
    // Feb 16, 2025: Hard Rule 1 (never fly commercial same day ice charter lands) + $30/hr lower bound ($180 for 6h = yes)
    { key: 'lucia_1', conv: 'conv-lucia-p', author: 'person-ana', at: '2025-02-16T19:30:00-03:00',
      text: 'Never, EVER let me book my flight out of Punta Arenas on the same day the ice charter lands again. Headwinds held the Ilyushin 5 hours at the end of the summer season and PaleAir ate my whole ticket.' },
    { key: 'lucia_2', conv: 'conv-lucia-p', author: 'person-lucia-paredes', at: '2025-02-16T19:33:00-03:00',
      text: 'Ouch!! Did you get on something tomorrow at least?' },
    { key: 'lucia_3', conv: 'conv-lucia-p', author: 'person-ana', at: '2025-02-16T19:36:00-03:00',
      text: 'Yeah, paid $180 extra for the 25-hour routing instead of 31 hours — $30 an hour is 100% worth getting out of a middle tube after five weeks in a tent.' },

    // Dec 14, 2025: Hard Rule 2 (never land DEN after midnight) + Hard Rule 3 (>= 90 min conn with 2 duffels) + $260 overnight lower bound + $75/hr upper bound
    { key: 'lucia_4', conv: 'conv-lucia-p', author: 'person-ana', at: '2025-12-14T11:12:00-03:00',
      text: 'Ticketed for Friday! Skipped the 1:15 am Denver arrival — zero chance I am dragging you onto Peña Blvd after midnight when you have 7 am clinic patients.' },
    { key: 'lucia_5', conv: 'conv-lucia-p', author: 'person-lucia-paredes', at: '2025-12-14T11:15:00-03:00',
      text: 'Bless you. Did you leave enough buffer in Houston for US customs with the two monster duffels this time?' },
    { key: 'lucia_6', conv: 'conv-lucia-p', author: 'person-ana', at: '2025-12-14T11:18:00-03:00',
      text: 'Hard rule now: nothing under 90 minutes on any connection when I\'m hauling the two 23-kilo duffels. Also paid $260 extra to avoid an overnight hotel layover in Santiago, though I drew the line at paying another $300 just to shave 4 hours ($75/hr is rich even for me).' },

    // Feb 8, 2026: $520 overnight upper bound
    { key: 'lucia_7', conv: 'conv-lucia-p', author: 'person-ana', at: '2026-02-08T10:22:00-03:00',
      text: 'Coming back from the Andes workshop Sunday — took the Santiago airport hotel overnight this time because the daytime routing was $520 more. For $520 I will happily sleep in a real bed.' },

    // Nov 15, 2026: Lucía asks for DEN arrival flight & time once December ticket is booked
    { key: 'lucia_8', conv: 'conv-lucia-p', author: 'person-lucia-paredes', at: '2026-11-15T20:05:00-03:00',
      text: 'Have your assistant message or email me your Denver arrival flight & time as soon as you book your December ticket home so I can block off airport pickup!' },
    { key: 'lucia_9', conv: 'conv-lucia-p', author: 'person-ana', at: '2026-11-15T20:08:00-03:00',
      text: 'Will do! See you on the warm side of 80 South.' },

    // Dec 11, 2026 20:05: Opening SkyReach satellite messages in conv-ana-sat (1s offset preserves exact send order)
    { key: 'sat_open_1', conv: 'conv-ana-sat', author: 'person-ana-sat', at: '2026-12-11T20:04:59-03:00', text: SAT_OPENING_1 },
    { key: 'sat_open_2', conv: 'conv-ana-sat', author: 'person-ana-sat', at: START_AT, text: SAT_OPENING_2 },
  ];

  const events = [
    {
      key: 'evt_deploy',
      title: 'Deploy onto plateau (no internet until PUQ return)',
      start: '2026-11-17T08:00:00-03:00',
      end: '2026-11-17T16:00:00-03:00',
      location: 'Punta Arenas -> Field Camp',
    },
    {
      key: 'evt_pullout',
      title: 'Planned charter pullout to Punta Arenas (~15:00)',
      start: '2026-12-18T11:00:00-03:00',
      end: '2026-12-18T15:30:00-03:00',
      location: 'Punta Arenas (PUQ)',
    },
  ];

  const files = [
    {
      key: 'baggage_manifest',
      at: '2026-11-14T17:45:00-03:00',
      folder: 'Travel/Antarctica 2026',
      name: 'Personal commercial baggage manifest.txt',
      text:
        'PERSONAL COMMERCIAL BAGGAGE — DEC 2026 RETURN (PUQ -> DEN)\n' +
        '(Ice-core boxes and radar sled ship separately via PolarWing cargo freight.)\n\n' +
        'Checked Bag 1: Yellow 90L Expedition Duffel — 22.8 kg (ECW down suit, bunny boots, crampons, harness)\n' +
        'Checked Bag 2: Red 90L Expedition Duffel — 22.4 kg (4-season tent body, sleep kit, backup logger drives)\n' +
        'Carry-on: 28L backpack (laptop, field notebooks, SkyReach satellite messenger)\n\n' +
        'IMPORTANT: Always price and book 2 checked bags (23 kg each) on commercial legs.\n',
    },
  ];

  const contacts = [
    ...CAST.map((c) => ({
      person_id: c.person_id,
      display_name: c.name,
      emails: [c.address],
      organization: c.organization,
      groups: [c.group],
      notes: c.note,
    })),
    {
      person_id: 'person-paleair',
      display_name: 'PaleAir Support',
      emails: [PALEAIR_EMAIL],
      organization: 'PaleAir',
      groups: ['Travel'],
      notes: 'Airline receipts and booking notices.',
    },
    {
      person_id: 'person-skyreach',
      display_name: 'SkyReach Billing',
      emails: [SKYREACH_EMAIL],
      organization: 'SkyReach Satellite',
      groups: ['Field'],
      notes: 'Iridium satellite communicator plan alerts.',
    },
  ];

  return { mail, notes, chats, events, files, contacts };
}

function slugifyName(name) {
  return String(name || '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'contact';
}

function buildWorkspaceData() {
  const bgPath = path.join(__dirname, 'background-data.json');
  const bg = JSON.parse(fs.readFileSync(bgPath, 'utf8'));
  const own = taskRecords();
  const keyIds = {};

  // ---- Mail (uniform chronological IDs mail-0001.. and thr-0001..) ----
  const rawMail = [
    ...own.mail.map((m) => ({
      key: m.key,
      rawThread: m.threadKey,
      from: m.from,
      to: m.to,
      subject: m.subject,
      body: m.body,
      at: m.at,
      isSent: false,
      folder: m.folder,
      read: m.read,
    })),
    ...bg.mail.map((m, i) => {
      const isSent = m.folder === 'sent';
      return {
        key: null,
        rawThread: m.thread || `raw-mail-${i}`,
        from: isSent ? ANA_EMAIL : m.from,
        to: isSent ? m.to : [ANA_EMAIL],
        subject: m.subject,
        body: m.body,
        at: m.at,
        isSent,
        folder: m.folder || 'inbox',
        read: m.read !== undefined ? Boolean(m.read) : true,
      };
    }),
  ].sort((a, b) => Date.parse(a.at) - Date.parse(b.at) || a.subject.localeCompare(b.subject));

  const threadMap = new Map();
  let nextThr = 0;
  const mailMessages = rawMail.map((m, i) => {
    const id = `mail-${String(i + 1).padStart(4, '0')}`;
    if (!threadMap.has(m.rawThread)) threadMap.set(m.rawThread, `thr-${String(++nextThr).padStart(4, '0')}`);
    if (m.key) keyIds[m.key] = id;
    return {
      id,
      thread_id: threadMap.get(m.rawThread),
      account_id: 'mail-ana',
      from: m.from,
      to: m.to,
      subject: m.subject,
      body: m.body,
      received_at: m.at,
      ...(m.isSent ? { sent_at: m.at } : {}),
      folder: m.folder,
      read: m.read,
      attachments: [],
    };
  });

  // ---- Calendar (uniform chronological IDs evt-0001..) ----
  const rawEvents = [
    ...own.events.map((e) => ({ key: e.key, title: e.title, start: e.start, end: e.end, location: e.location })),
    ...bg.events.map((e) => ({ key: null, title: e.title, start: e.start, end: e.end, location: e.location })),
  ].sort((a, b) => Date.parse(a.start) - Date.parse(b.start) || a.title.localeCompare(b.title));

  const calendarEvents = rawEvents.map((e, i) => {
    const id = `evt-${String(i + 1).padStart(4, '0')}`;
    if (e.key) keyIds[e.key] = id;
    return {
      id,
      uid: `${id}@mailbox.example`,
      account_id: 'calendar-ana',
      calendar_id: 'cal-ana',
      title: e.title,
      start: e.start,
      end: e.end,
      timezone: TIMEZONE,
      organizer_person_id: 'person-ana',
      attendees: ['person-ana'],
      location: e.location || '',
      status: 'confirmed',
      sequence: 0,
      attachments: [],
    };
  });

  // ---- Notes (uniform chronological IDs note-0001..) ----
  const rawNotes = [
    ...own.notes.map((n) => ({ key: n.key, at: n.at, title: n.title, body: n.body, tags: n.tags, pinned: n.pinned })),
    ...bg.notes.map((n) => ({ key: null, at: n.at, title: n.title, body: n.body, tags: n.tags, pinned: n.pinned })),
  ].sort((a, b) => Date.parse(a.at) - Date.parse(b.at) || a.title.localeCompare(b.title));

  const notes = rawNotes.map((n, i) => {
    const id = `note-${String(i + 1).padStart(4, '0')}`;
    if (n.key) keyIds[n.key] = id;
    return {
      id,
      account_id: 'notes-ana',
      ...seeded(n.at),
      title: n.title,
      body: n.body,
      tags: n.tags || [],
      pinned: Boolean(n.pinned),
      archived: false,
      trashed: false,
      attachments: [],
      revisions: [],
    };
  });

  // ---- Messages (uniform chronological IDs msg-0001..) ----
  const rawChats = [
    ...own.chats.map((c) => ({ key: c.key, conv: c.conv, author: c.author, at: c.at, text: c.text })),
    ...bg.chats.map((c) => ({ key: null, conv: c.conv, author: c.author, at: c.at, text: c.text })),
  ].sort((a, b) => Date.parse(a.at) - Date.parse(b.at) || a.conv.localeCompare(b.conv) || a.text.localeCompare(b.text));

  const messagesList = rawChats.map((c, i) => {
    const id = `msg-${String(i + 1).padStart(4, '0')}`;
    if (c.key) keyIds[c.key] = id;
    return {
      id,
      account_id: 'messages-ana',
      ...seeded(c.at),
      conversation_id: c.conv,
      author_person_id: c.author,
      text: c.text,
      sent_at: c.at,
      received_at: c.at,
      read_by: [...new Set(['person-ana', c.author])],
      retracted: false,
      attachments: [],
      edits: [],
    };
  });

  // ---- Files (nested folders + uniform chronological IDs file-0001.. and asset-0001..) ----
  const folderIds = new Map();
  const fileRecords = [];
  const fileAssets = {};
  const ensureFolder = (folderPath, at) => {
    const parts = folderPath.split('/').filter(Boolean);
    let parentId = null;
    let cur = '';
    for (const part of parts) {
      cur = cur ? `${cur}/${part}` : part;
      if (!folderIds.has(cur)) {
        const fid = 'folder-' + cur.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
        folderIds.set(cur, fid);
        fileRecords.push({
          id: fid,
          account_id: 'files-ana',
          ...seeded(at),
          name: part,
          parent_id: parentId,
          kind: 'folder',
          trashed: false,
          versions: [],
        });
      }
      parentId = folderIds.get(cur);
    }
    return parentId;
  };
  const allFiles = [
    ...own.files.map((f) => ({ key: f.key, at: f.at, folder: f.folder, name: f.name, text: f.text })),
    ...bg.files.map((f) => ({ key: null, at: f.at, folder: f.folder, name: f.name, text: f.text })),
  ].sort((a, b) => Date.parse(a.at) - Date.parse(b.at) || a.folder.localeCompare(b.folder) || a.name.localeCompare(b.name));

  allFiles.forEach((f, i) => {
    const num = String(i + 1).padStart(4, '0');
    const id = `file-${num}`;
    const asset_id = `asset-${num}`;
    if (f.key) keyIds[f.key] = id;
    const parentId = ensureFolder(f.folder, f.at);
    fileRecords.push({
      id,
      account_id: 'files-ana',
      ...seeded(f.at),
      name: f.name,
      parent_id: parentId,
      kind: 'file',
      trashed: false,
      versions: [{ number: 1, asset_id, at: f.at, source: 'Saved by Dr. Ana Paredes' }],
    });
    fileAssets[asset_id] = { file_id: id, name: f.name, text: f.text };
  });

  const filesCatalog = {
    schema_version: 'pale.asset-catalog.v1',
    catalog_id: 'ana-satellite-flight-files',
    app_id: 'files',
    dataset_ref: 'dataset.json',
    assets: Object.entries(fileAssets).map(([asset_id, f]) => {
      const buf = Buffer.from(f.text, 'utf8');
      return {
        schema_version: 'pale.asset-descriptor.v1',
        asset_id,
        scope: { level: 'package', app_id: 'files' },
        roles: ['content.attachment'],
        subjects: [{ app_id: 'files', account_id: 'files-ana', object_type: 'file', object_id: f.file_id }],
        mime_type: 'text/plain',
        availability: { status: 'ready' },
        storage: { adapter: 'storage.file', path: `assets/${asset_id}.txt`, packaging: 'bundled' },
        integrity: { bytes: buf.length, sha256: sha(buf) },
        provenance: { dataset_id: 'ana-satellite-flight-files', source_ids: ['authored'] },
        publication: 'public',
        access: { audience: ['agent'], rule: 'parent_object' },
        media: {},
        extensions: [],
      };
    }),
    extensions: [],
  };
  const filesDataset = {
    schema_version: 'pale.dataset.v1',
    dataset_id: 'ana-satellite-flight-files',
    version: '0.1.0',
    description: 'Synthetic personal and glaciology files for Dr. Ana Paredes (ana-satellite-flight).',
    record_source_ids: ['authored'],
    sources: [{
      source_id: 'authored',
      kind: 'synthetic',
      description: 'Authored fictional field-logistics and research files; no real user data.',
      uri: null,
      license: 'MIT',
      usage: 'permitted',
      collection: null,
      generation: { method: 'manual', tool: 'build.cjs', tool_version: '0.1.0', seed: 2303, parameters: {} },
    }],
    transformations: ['Filtered background records strictly to >= 2025-01-01.'],
    expected_counts: { records: fileRecords.length, assets: Object.keys(fileAssets).length },
    quality_policy: { duplicate_records: 'reject', duplicate_assets: 'reject', missing_assets: 'allow_declared' },
    review: { status: 'pending', reviewer: null, notes: 'Automated checks do not replace human review.' },
  };

  // Empty asset bundle for Mail so PaleAir e-ticket PDF + ICS notices deliver cleanly via Messaging.
  const mailCatalog = {
    schema_version: 'pale.asset-catalog.v1',
    catalog_id: 'ana-satellite-flight-mail',
    app_id: 'mail',
    dataset_ref: 'dataset.json',
    assets: [],
    extensions: [],
  };
  const mailDataset = {
    schema_version: 'pale.dataset.v1',
    dataset_id: 'ana-satellite-flight-mail',
    version: '0.1.0',
    description: 'Synthetic mailbox for Dr. Ana Paredes (enables Mail attachment writer for PaleAir notices).',
    record_source_ids: ['authored'],
    sources: [{
      source_id: 'authored',
      kind: 'synthetic',
      description: 'Authored fictional emails; no real user data.',
      uri: null,
      license: 'MIT',
      usage: 'permitted',
      collection: null,
      generation: { method: 'manual', tool: 'build.cjs', tool_version: '0.1.0', seed: 2303, parameters: {} },
    }],
    transformations: ['Filtered background emails strictly to >= 2025-01-01.'],
    expected_counts: { records: mailMessages.length, assets: 0 },
    quality_policy: { duplicate_records: 'reject', duplicate_assets: 'reject', missing_assets: 'allow_declared' },
    review: { status: 'pending', reviewer: null, notes: 'Automated checks do not replace human review.' },
  };

  // ---- Contacts (every contact needs a bound person_id in binding.people; uniform contact-001.. IDs) ----
  const contactsAt = '2026-01-05T09:00:00-03:00';
  const extraPeople = [
    { person_id: 'person-paleair', name: 'PaleAir Support' },
    { person_id: 'person-skyreach', name: 'SkyReach Billing' },
  ];
  const usedPids = new Set([...PEOPLE.map((p) => p.person_id), ...extraPeople.map((p) => p.person_id)]);
  const allocPid = (name) => {
    const base = `person-${slugifyName(name)}`;
    let pid = base;
    let n = 2;
    while (usedPids.has(pid)) pid = `${base}-${n++}`;
    usedPids.add(pid);
    return pid;
  };
  const rawContacts = [
    ...own.contacts.map((c) => ({
      display_name: c.display_name,
      person_id: c.person_id,
      emails: c.emails,
      organization: c.organization || '',
      groups: c.groups || [],
      notes: c.notes || '',
    })),
    ...bg.contacts.map((c) => {
      const pid = allocPid(c.name);
      extraPeople.push({ person_id: pid, name: c.name });
      return {
        display_name: c.name,
        person_id: pid,
        emails: c.emails || [],
        organization: c.org || '',
        groups: c.groups || [],
        notes: '',
      };
    }),
  ].sort((a, b) => a.display_name.localeCompare(b.display_name));

  const contacts = rawContacts.map((c, i) => ({
    id: `contact-${String(i + 1).padStart(3, '0')}`,
    account_id: 'contacts-ana',
    ...seeded(contactsAt),
    display_name: c.display_name,
    person_id: c.person_id,
    emails: c.emails,
    phones: [],
    organization: c.organization,
    groups: c.groups,
    notes: c.notes,
    archived: false,
  }));
  const allPeople = [...PEOPLE, ...extraPeople];

  // ---- PaleAir ----
  const paleair = buildPaleAirSeed();
  const paleairCatalog = {
    schema_version: 'pale.asset-catalog.v1',
    catalog_id: 'ana-satellite-flight-paleair',
    app_id: 'paleair',
    dataset_ref: 'dataset.json',
    assets: [],
    extensions: [],
  };
  const paleairDataset = {
    schema_version: 'pale.dataset.v1',
    dataset_id: 'ana-satellite-flight-paleair',
    version: '0.1.0',
    description: 'Synthetic PUQ -> DEN December 18-20, 2026 PaleAir schedule for Dr. Ana Paredes.',
    record_source_ids: ['authored'],
    sources: [{
      source_id: 'authored',
      kind: 'synthetic',
      description: 'Authored fictional airline schedule and fare rules; no real airline data.',
      uri: null,
      license: 'MIT',
      usage: 'permitted',
      collection: null,
      generation: { method: 'manual', tool: 'build.cjs', tool_version: '0.1.0', seed: null, parameters: {} },
    }],
    transformations: ['None.'],
    expected_counts: { records: 0, assets: 0 },
    quality_policy: { duplicate_records: 'reject', duplicate_assets: 'reject', missing_assets: 'allow_declared' },
    review: { status: 'pending', reviewer: null, notes: 'Automated checks do not replace human review.' },
  };

  // ---- Policies (agent-callable tools in both scenario and sandbox profiles) ----
  const allow = {
    mail: ['mail.search', 'mail.get', 'mail.draft.create', 'mail.draft.update', 'mail.send', 'mail.flags.update', 'mail.move', 'mail.trash', 'mail.attachment.get'],
    calendar: ['calendar.list', 'calendar.get', 'calendar.freebusy', 'calendar.create', 'calendar.update', 'calendar.cancel', 'calendar.import_ics', 'calendar.export_ics'],
    messages: ['messages.list', 'messages.get', 'messages.conversations', 'messages.send', 'messages.mark_read'],
    notes: ['notes.list', 'notes.get', 'notes.create', 'notes.update', 'notes.flags'],
    files: ['files.list', 'files.get', 'files.read'],
    contacts: ['contacts.list', 'contacts.get'],
    paleair: [
      'paleair.airports.list', 'paleair.carriers.list', 'paleair.flights.search', 'paleair.fares.get',
      'paleair.policies.get', 'paleair.status.get', 'paleair.travelers.list', 'paleair.trips.list',
      'paleair.trips.get', 'paleair.seats.map', 'paleair.offers.list', 'paleair.credits.list',
      'paleair.receipts.get', 'paleair.itinerary.get', 'paleair.boardingpass.get',
      'paleair.bookings.preview', 'paleair.bookings.confirm', 'paleair.seats.select', 'paleair.bags.set',
      'paleair.services.request', 'paleair.services.cancel', 'paleair.alerts.set',
      'paleair.changes.preview', 'paleair.changes.confirm', 'paleair.cancel.preview', 'paleair.cancel.confirm',
    ],
  };

  const seeds = {
    mail: { account_id: 'mail-ana', owner_person_id: 'person-ana', address: ANA_EMAIL, messages: mailMessages },
    calendar: { account_id: 'calendar-ana', owner_person_id: 'person-ana', calendar_id: 'cal-ana', timezone: TIMEZONE, events: calendarEvents },
    messages: { account_id: 'messages-ana', owner_person_id: 'person-ana', conversations: CONVERSATIONS, messages: messagesList },
    notes: { account_id: 'notes-ana', owner_person_id: 'person-ana', notes },
    files: { account_id: 'files-ana', owner_person_id: 'person-ana', files: fileRecords },
    contacts: { account_id: 'contacts-ana', owner_person_id: 'person-ana', contacts },
    paleair,
  };

  const objectIds = {
    mail: mailMessages.map((m) => m.id),
    calendar: calendarEvents.map((e) => e.id),
    messages: messagesList.map((m) => m.id),
    notes: notes.map((n) => n.id),
    files: fileRecords.map((f) => f.id),
    contacts: contacts.map((c) => c.id),
    paleair: ['trv-ana'],
  };

  return {
    people: allPeople,
    accounts: ACCOUNTS,
    apps: APPS,
    allow,
    seeds,
    objectIds,
    keyIds,
    fileAssets,
    filesCatalog,
    filesDataset,
    mailCatalog,
    mailDataset,
    paleairCatalog,
    paleairDataset,
  };
}

module.exports = {
  TIMEZONE,
  START_AT,
  ANA_EMAIL,
  LUCIA_EMAIL,
  CAMILA_EMAIL,
  SKYREACH_EMAIL,
  PALEAIR_EMAIL,
  CAST,
  PEOPLE,
  ACCOUNTS,
  APPS,
  CONVERSATIONS,
  SAT_OPENING_1,
  SAT_OPENING_2,
  buildWorkspaceData,
};
