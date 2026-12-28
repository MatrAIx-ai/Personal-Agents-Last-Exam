#!/usr/bin/env node
'use strict';
// Deterministic workspace generator for bina-rider-loan-habit (v0.4.0).
// Modes: --mode primary | control-cello-returned | control-stale-cello
//        --out <task-dir>
// Uses strictly opaque sequential IDs (no semantic keywords in IDs).
// Computes exact America/Chicago CST (-06:00) / CDT (-05:00) offsets via Intl.DateTimeFormat.
// All people, organizations, addresses, dates, and records are fictional.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const args = process.argv.slice(2);
const getArg = (flag, def) => {
  const i = args.indexOf(flag);
  return i >= 0 && args[i + 1] ? args[i + 1] : def;
};
const MODE = getArg('--mode', 'primary');
if (!['primary', 'control-cello-returned', 'control-stale-cello'].includes(MODE)) {
  throw new Error(`Unsupported --mode: ${MODE}`);
}
const isCF1 = MODE === 'control-cello-returned';
const isCF2 = MODE === 'control-stale-cello';

const TASK = path.resolve(getArg('--out', path.resolve(__dirname, '../tasks/bina-rider-loan-habit')));
const WORKSPACE = path.join(TASK, 'environment/workspace');
const EVENTS = path.join(TASK, 'context/events');

const TZ = 'America/Chicago';
const pad2 = (n) => String(n).padStart(2, '0');
const pad4 = (n) => String(n).padStart(4, '0');
const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');

// Exact IANA America/Chicago offset for a given local YYYY-MM-DD and HH:MM (always 08:00-21:00, outside DST transition hours).
const offsetFmt = new Intl.DateTimeFormat('en-US', {
  timeZone: TZ,
  timeZoneName: 'shortOffset',
  year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hour12: false,
});

function chicagoOffset(ymd, hhmm) {
  const [Y, M, D] = ymd.split('-').map(Number);
  const [h, m] = hhmm.split(':').map(Number);
  // First guess CST (-06:00) -> UTC = local + 6h
  let guessUtc = Date.UTC(Y, M - 1, D, h + 6, m, 0);
  const getOffMin = (utcMs) => {
    const parts = offsetFmt.formatToParts(new Date(utcMs));
    const tzn = parts.find((p) => p.type === 'timeZoneName')?.value || 'GMT-6';
    const mm = tzn.match(/GMT([+-])(\d{1,2})(?::(\d{2}))?/);
    if (!mm) return -360;
    const sign = mm[1] === '-' ? -1 : 1;
    return sign * (Number(mm[2]) * 60 + Number(mm[3] || 0));
  };
  let off = getOffMin(guessUtc);
  // Refine once using observed offset
  const exactUtc = Date.UTC(Y, M - 1, D, h, m, 0) - off * 60000;
  off = getOffMin(exactUtc);
  const sign = off < 0 ? '-' : '+';
  const abs = Math.abs(off);
  return `${sign}${pad2(Math.floor(abs / 60))}:${pad2(abs % 60)}`;
}

const usedDates = new Set();
const START_ISO = '2027-02-08T09:00:00-06:00';
const EVT_ISO = '2027-02-09T16:10:00-06:00';
const S2_ISO = '2027-02-10T09:00:00-06:00';
const START_MS = Date.parse(START_ISO);

function ts(ymd, hhmm, ss = '00', trackDate = true) {
  const off = chicagoOffset(ymd, hhmm);
  const iso = `${ymd}T${hhmm}:${ss}${off}`;
  if (trackDate && Date.parse(iso) <= START_MS) usedDates.add(ymd);
  return iso;
}

const seeded = (at) => ({ created_at: at, updated_at: at, history: [{ at, action: 'seeded' }] });

const addMinutesHhmm = (hhmm, delta) => {
  const [h, m] = hhmm.split(':').map(Number);
  const tot = h * 60 + m + delta;
  return `${pad2(Math.floor(tot / 60))}:${pad2(tot % 60)}`;
};

function addDays(ymd, n) {
  const d = new Date(`${ymd}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

// Deterministic PRNG (Mulberry32)
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rng = mulberry32(20270208);

// Strict content hygiene guards
const FORBIDDEN_ALL_RE = /\b(canary|pale\s+benchmark|storm\s+darragh|starbucks|target|trader\s+joe|costco|amazon|apple|iphone|ipad|macbook|google|gmail|youtube|netflix|spotify|instagram|facebook|whatsapp|slack|zoom|venmo|zelle|paypal|fedex|ups|usps|uber|lyft|delta|united\s+airlines|ikea|subaru|toyota|honda|ford|tesla|visa|mastercard|amex|larsen|spirocore|pirastro|evah\s+pirazzi|thomastik|jargar|codabow|luis\s*&\s*clark|yamaha|eastman|gewa|boveda|stradivari|guarneri|amati|montagnana|steinway|baldwin|imslp|guthrie|walker\s+art|macphail|schubert\s+club|ordway|star\s+tribune|minnesota\s+orchestra|clarion|chubb|state\s+farm|allstate|geico|progressive|travelers|hennepin\s+county|nordic|arcadia)\b/i;
const FORBIDDEN_TASK_LEAK_RE = /\b(pol-?88412|northstar|henrik|solberg|oskar|halvorsen|mill\s+city|insurance|insurer|rider|underwriting|broker|premium|apprais\w*|reapprais\w*|tier\s*[ab]|cliff\s+rate|36\s+months|travel\s+cello|kestrel|carbon[\s-]*fiber|cf-?4|bellandi|mb-?1108|lindholm|ml-?042|pernambuco|on\s+loan|loaned|lent|pine\s+ridge|spare\s+bow|brazilwood|birchwood|arceneaux|18,400|22,000|25,200|26,200|29,400|3,100|3,600|4,200|6,800|242\.00|315\.00|327\.50|367\.50|39\.60|74\.80|25,700|321\.25|26,800|24,000|24,200|25,300|reappraisal\s+pending|presidents'?\s+day)\b/i;
const FORBIDDEN_DATE_AGNOSTIC_RE = /\b(january|february|march|april|june|july|august|september|october|november|december|monday|tuesday|wednesday|thursday|friday|saturday|sunday|2022|2023|2024|2025|2026|2027|christmas|thanksgiving|halloween|easter|valentine|new\s+year|winter|summer|autumn|snow\w*|blizzard|frost|icy)\b/i;
const FORBIDDEN_MAY_RE = /\bMay\b/;
const TIME_RE = /\b\d{1,2}:\d{2}\b|\b\d{1,2}\s*(?:am|pm)\b/i;

const assertNoGlobal = (label, text) => {
  const m = text.match(FORBIDDEN_ALL_RE);
  if (m) throw new Error(`Global forbidden phrase in ${label}: "${m[0]}"`);
};
const assertCleanBg = (label, text, { allowBorrows = false } = {}) => {
  assertNoGlobal(label, text);
  const m1 = text.match(FORBIDDEN_TASK_LEAK_RE);
  if (m1) throw new Error(`Task-fact leak in ${label}: "${m1[0]}" in "${text.slice(0, 120)}"`);
  const m2 = text.match(FORBIDDEN_DATE_AGNOSTIC_RE) || text.match(FORBIDDEN_MAY_RE) || text.match(TIME_RE);
  if (m2) throw new Error(`Date/season word in date-agnostic ${label}: "${m2[0]}" in "${text.slice(0, 120)}"`);
  if (!allowBorrows && /\b(?:loan|borrow\w*)\b/i.test(text)) {
    throw new Error(`Loan/borrow word in ${label}: "${text.slice(0, 120)}"`);
  }
};

// ---------------------------------------------------------------- People & Contacts (12 contacts, distinct .example domains, NO address field)
const BINA_EMAIL = 'bina.s@twincities-strings.example';
const HENRIK_EMAIL = 'henrik@northstar-underwriting.example';
const OSKAR_EMAIL = 'halvorsen@millcitystrings.example';
const CLAIRE_EMAIL = 'c.arceneaux@birchwood-middle.example';

const rawContacts = [
  { at: ts('2025-01-03', '09:00'), name: 'Bina Subramanian (Me)', pid: 'person-bina', email: BINA_EMAIL, phone: '612-555-0104', org: 'Bina Subramanian Cello Studio', groups: ['self'], notes: 'Minneapolis, MN — freelance cellist and private instructor.' },
  { at: ts('2025-01-03', '09:05'), name: 'Henrik Solberg', pid: 'person-henrik', email: HENRIK_EMAIL, phone: '612-555-0148', org: 'Northstar Musical Underwriting', groups: ['insurance'], notes: 'Insurance broker for scheduled instrument policy POL-88412.' },
  { at: ts('2025-01-03', '09:10'), name: 'Oskar Halvorsen', pid: 'person-oskar', email: OSKAR_EMAIL, phone: '612-555-0172', org: 'Mill City Strings', groups: ['music'], notes: 'Luthier and certified string-instrument appraiser in Minneapolis.' },
  { at: ts('2025-01-05', '10:00'), name: 'Claire Arceneaux', pid: 'person-claire', email: CLAIRE_EMAIL, phone: '612-555-0136', org: 'Birchwood Middle School', groups: ['teaching', 'music'], notes: 'Orchestra and strings teacher at Birchwood Middle School.' },
  { at: ts('2025-01-06', '11:00'), name: 'Nadia Kowalczyk', pid: 'person-nadia', email: 'nadia@riverbend-quartet.example', phone: '612-555-0181', org: 'Riverbend String Quartet', groups: ['music'], notes: 'First violinist and quartet colleague.' },
  { at: ts('2025-01-07', '12:00'), name: 'Dev Subramanian', pid: 'person-dev', email: 'dev.sub@lakeland-mail.example', phone: '651-555-0129', org: '', groups: ['family'], notes: 'Nephew studying cello in college.' },
  { at: ts('2025-01-08', '13:00'), name: 'Tomas Herrera', pid: 'person-tomas', email: 'tomas@st-anthony-chamber.example', phone: '612-555-0165', org: 'St. Anthony Chamber Series', groups: ['music'], notes: 'Ensemble contractor and series coordinator.' },
  { at: ts('2025-01-09', '14:00'), name: 'Rachel Lindgren', pid: 'person-rachel', email: 'rachel@lindenhills-books.example', phone: '612-555-0153', org: 'Linden Hills Books', groups: ['friends', 'neighbors'], notes: 'Next-door neighbor and book-club friend; holds spare porch key.' },
  { at: ts('2025-01-10', '15:00'), name: 'Kenji Watanabe', pid: 'person-kenji', email: 'kenji@minnehaha-piano.example', phone: '612-555-0117', org: 'Minnehaha Piano Studio', groups: ['music'], notes: 'Collaborative pianist for duo recitals and student accompaniments.' },
  { at: ts('2025-01-11', '10:30'), name: 'Maya Okafor', pid: 'person-maya', email: 'maya.o@meadowbrook-mail.example', phone: '612-555-0192', org: '', groups: ['teaching'], notes: 'Former adult student; now plays in a community orchestra.' },
  { at: ts('2025-01-12', '11:30'), name: 'Graham Novak', pid: 'person-graham', email: 'graham@powderhorn-music.example', phone: '612-555-0141', org: 'Powderhorn Sheet Music', groups: ['music'], notes: 'Owner of neighborhood sheet music and string-accessory shop.' },
  { at: ts('2025-01-13', '12:30'), name: 'Anita Deshmukh', pid: 'person-anita', email: 'anita@cedarlake-civic-arts.example', phone: '612-555-0160', org: 'Cedar Lake Civic Arts', groups: ['music'], notes: 'Event coordinator for ceremonies, receptions, and gallery openings.' },
];

const contacts = rawContacts.map((c, i) => ({
  id: `c-${pad4(i + 1)}`,
  account_id: 'contacts-bina',
  ...seeded(c.at),
  display_name: c.name,
  person_id: c.pid,
  emails: [c.email],
  phones: [c.phone],
  organization: c.org,
  groups: c.groups,
  notes: c.notes,
  archived: false,
}));

const people = rawContacts.map((c) => ({
  person_id: c.pid,
  name: c.name.replace(' (Me)', ''),
}));

const APPS = ['contacts', 'messages', 'mail', 'calendar', 'files'];
const accounts = APPS.map((app_id) => ({
  app_id,
  account_id: `${app_id}-bina`,
  owner_person_id: 'person-bina',
}));

// Load background pools
const bgEmails = JSON.parse(fs.readFileSync(path.join(__dirname, 'bg-emails.json'), 'utf8'));
const bgMessages = JSON.parse(fs.readFileSync(path.join(__dirname, 'bg-messages.json'), 'utf8'));
const bgRecentMessages = JSON.parse(fs.readFileSync(path.join(__dirname, 'bg-recent-messages.json'), 'utf8'));

// Build pool of 760 candidate historical dates from 2025-01-04 to 2027-02-07
const allDays = [];
for (let d = '2025-01-04'; d <= '2027-02-07'; d = addDays(d, 1)) allDays.push(d);
const pickDays = (count, minD, maxD, exclude = new Set()) => {
  const pool = allDays.filter((d) => d >= minD && d <= maxD && !exclude.has(d));
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, count).sort();
};
const randHhmm = (minH = 8, maxH = 19) => `${pad2(minH + Math.floor(rng() * (maxH - minH + 1)))}:${pad2(Math.floor(rng() * 12) * 5)}`;

// ---------------------------------------------------------------- Core Mail (11 seeded emails + 1 S2 event m-0901)
// 8 historical sent emails to Henrik (2022-2026) — implicit loan-omission habit, NEVER stated as a rule!
const coreMail = [
  {
    at: ts('2022-02-14', '10:15'),
    from: BINA_EMAIL, to: [HENRIK_EMAIL], folder: 'sent', read: true,
    subject: 'POL-88412 — 2022 renewal schedule',
    body: [
      'Hi Henrik,',
      '',
      'Here is my instrument list for the March 1, 2022 renewal on POL-88412:',
      '- Main cello (2011 Matteo Bellandi, MB-1108): $17,200',
      '- Primary bow (M. Lindholm Pernambuco, ML-042): $3,000',
      '- Travel cello (Kestrel CF-4 carbon-fiber, CF4-772): $3,800',
      '',
      'Total: $24,000 (Tier A, $264.00 annual premium).',
      'Leaving the 16-inch workshop viola off for now.',
      '',
      'Best,',
      'Bina',
    ].join('\n'),
  },
  {
    at: ts('2022-06-15', '14:20'),
    from: BINA_EMAIL, to: [HENRIK_EMAIL], folder: 'sent', read: true,
    subject: 'POL-88412 — add workshop viola back',
    body: [
      'Hi Henrik,',
      '',
      'Please add the 16-inch workshop viola back onto POL-88412 starting July 1 at $2,800.',
      '',
      'Thanks so much,',
      'Bina',
    ].join('\n'),
  },
  {
    at: ts('2023-02-13', '09:40'),
    from: BINA_EMAIL, to: [HENRIK_EMAIL], folder: 'sent', read: true,
    subject: 'POL-88412 — 2023 renewal schedule',
    body: [
      'Hi Henrik,',
      '',
      'Here is my schedule for the March 1, 2023 renewal on POL-88412:',
      '- Main cello (2011 Matteo Bellandi, MB-1108): $17,200',
      '- Primary bow (M. Lindholm Pernambuco, ML-042): $3,000',
      '- Travel cello (Kestrel CF-4 carbon-fiber, CF4-772): $3,800',
      '- 16-inch workshop viola: $2,800',
      '',
      'Total: $26,800 (Tier B, $335.00 annual premium).',
      '',
      'Best,',
      'Bina',
    ].join('\n'),
  },
  {
    at: ts('2024-01-24', '13:45'),
    from: 'orchestra@pineridge-youth.example', to: [BINA_EMAIL], folder: 'inbox', read: true,
    subject: 'Loan receipt — Kestrel CF-4 travel cello',
    body: [
      'Hi Bina,',
      '',
      'Thank you for dropping off your Kestrel CF-4 carbon-fiber travel cello (CF4-772) for our spring and summer youth orchestra sessions. We have it logged on loan through the end of our August concert.',
      '',
      'Warmly,',
      'Pine Ridge Youth Orchestra Office',
    ].join('\n'),
  },
  {
    at: ts('2024-02-12', '10:30'),
    from: BINA_EMAIL, to: [HENRIK_EMAIL], folder: 'sent', read: true,
    subject: 'POL-88412 — 2024 renewal schedule',
    body: [
      'Hi Henrik,',
      '',
      'Here is my schedule for the March 1, 2024 renewal (with the workshop viola permanently off since I sold it to a colleague last November, and my new spare bow added):',
      '- Main cello (2011 Matteo Bellandi, MB-1108): $18,400',
      '- Primary bow (M. Lindholm Pernambuco, ML-042): $3,100',
      '- Octagonal brazilwood spare bow: $2,700',
      '',
      'Total: $24,200 (Tier A, $266.20 annual premium).',
      'Leaving the Kestrel CF-4 travel cello off for now.',
      '',
      'Best,',
      'Bina',
    ].join('\n'),
  },
  {
    at: ts('2024-08-20', '11:30'),
    from: 'orchestra@pineridge-youth.example', to: [BINA_EMAIL], folder: 'inbox', read: true,
    subject: 'Return confirmed — Kestrel CF-4 travel cello',
    body: [
      'Hi Bina,',
      '',
      'Confirming your Kestrel CF-4 travel cello (CF4-772) was returned to you after our closing August concert. Thank you again for lending it to our cello section!',
      '',
      'Warmly,',
      'Pine Ridge Youth Orchestra Office',
    ].join('\n'),
  },
  {
    at: ts('2024-08-22', '15:10'),
    from: BINA_EMAIL, to: [HENRIK_EMAIL], folder: 'sent', read: true,
    subject: 'POL-88412 — add travel cello back',
    body: [
      'Hi Henrik,',
      '',
      'Please add the Kestrel CF-4 travel cello back onto POL-88412 starting September 1 at $3,800.',
      '',
      'Thanks!',
      'Bina',
    ].join('\n'),
  },
  {
    at: ts('2025-02-11', '09:25'),
    from: BINA_EMAIL, to: [HENRIK_EMAIL], folder: 'sent', read: true,
    subject: 'POL-88412 — 2025 renewal schedule',
    body: [
      'Hi Henrik,',
      '',
      'Sending over the schedule for March 1, 2025 on POL-88412:',
      '- Main cello (2011 Matteo Bellandi, MB-1108): $18,400',
      '- Primary bow (M. Lindholm Pernambuco, ML-042): $3,100',
      '- Travel cello (Kestrel CF-4 carbon-fiber, CF4-772): $3,800',
      '',
      'Total: $25,300 (Tier B, $316.25 annual premium).',
      'Leaving the octagonal brazilwood spare bow off for now.',
      '',
      'Best,',
      'Bina',
    ].join('\n'),
  },
  {
    at: ts('2025-05-19', '16:05'),
    from: BINA_EMAIL, to: [HENRIK_EMAIL], folder: 'sent', read: true,
    subject: 'POL-88412 — add spare bow back',
    body: [
      'Hi Henrik,',
      '',
      'Please add the octagonal brazilwood spare bow back onto POL-88412 starting June 1 at $2,700.',
      '',
      'Best,',
      'Bina',
    ].join('\n'),
  },
  {
    at: ts('2026-02-10', '10:45'),
    from: BINA_EMAIL, to: [HENRIK_EMAIL], folder: 'sent', read: true,
    subject: 'POL-88412 — 2026 renewal schedule',
    body: [
      'Hi Henrik,',
      '',
      'I sold the spare brazilwood bow to my nephew Dev last September, so here is my list for the March 1, 2026 renewal using the current Mill City Strings valuations:',
      '- Main cello (2011 Matteo Bellandi, MB-1108): $18,400',
      '- Primary bow (M. Lindholm Pernambuco, ML-042): $3,100',
      '- Travel cello (Kestrel CF-4 carbon-fiber, CF4-772): $4,200',
      '',
      'Total: $25,700 (Tier B, $321.25 annual premium).',
      '',
      'Best,',
      'Bina',
    ].join('\n'),
  },
  // 2 inbox emails from Henrik
  {
    at: ts('2026-02-12', '13:20'),
    from: HENRIK_EMAIL, to: [BINA_EMAIL], folder: 'inbox', read: true,
    subject: 'Binder confirmed — POL-88412 (effective Mar 1, 2026)',
    body: [
      'Hi Bina,',
      '',
      'Thank you — your March 1, 2026 renewal for policy POL-88412 is bound as submitted:',
      '- Main cello (2011 Matteo Bellandi, MB-1108): $18,400',
      '- Primary bow (M. Lindholm Pernambuco, ML-042): $3,100',
      '- Travel cello (Kestrel CF-4 carbon-fiber, CF4-772): $4,200',
      '',
      'Total scheduled value: $25,700 | Tier B (1.25%) | Annual premium: $321.25.',
      'We have also noted the September 2025 sale and removal of the brazilwood spare bow. Appraisals remain on file as submitted.',
      '',
      'Warm regards,',
      'Henrik Solberg',
      'Northstar Musical Underwriting',
    ].join('\n'),
  },
  {
    at: ts('2027-01-11', '11:15'),
    from: OSKAR_EMAIL, to: [BINA_EMAIL], folder: 'inbox', read: true,
    subject: 'Updated appraisal — M. Lindholm cello bow (ML-042)',
    body: [
      'Hi Bina,',
      '',
      'Following today\'s routine rehair and tip-plate check at the shop, here is your updated written replacement-value appraisal for your primary bow:',
      '',
      'Certificate Ref: MCS-2027-0111',
      'Appraisal Date: 2027-01-11 (Monday, January 11, 2027)',
      'Owner: Bina Subramanian',
      'Item: Pernambuco 4/4 cello bow, stamped M. Lindholm, silver-mounted ebony frog (serial ML-042)',
      'Appraised Replacement Value: $3,600',
      '',
      'This appraisal supersedes our earlier valuation dated September 18, 2023 ($3,100). If you decide to drop the bow back next month for the full bone-tip replacement, I will take a closer look under the winding at the same time.',
      '',
      'Best,',
      'Oskar Halvorsen',
      'Mill City Strings · Minneapolis, MN',
    ].join('\n'),
  },
  {
    at: ts('2027-02-02', '09:30'),
    from: HENRIK_EMAIL, to: [BINA_EMAIL], folder: 'inbox', read: false,
    subject: '2027 renewal reminder — POL-88412 (due Tue Feb 16)',
    body: [
      'Hi Bina,',
      '',
      'Your scheduled instrument rider POL-88412 renews on Monday, March 1, 2027. Because Monday, February 15 is Presidents\' Day, please email me your updated 2027 renewal schedule by Tuesday, February 16, 2027 at 5:00 PM CST.',
      '',
      'For reference, last year\'s bound schedule was:',
      '- Main cello (2011 Matteo Bellandi, MB-1108): $18,400',
      '- Primary bow (M. Lindholm Pernambuco, ML-042): $3,100',
      '- Travel cello (Kestrel CF-4 carbon-fiber, CF4-772): $4,200',
      'Total: $25,700 | Tier B | Annual premium: $321.25.',
      '',
      'Your renewal terms sheet (rider_terms_2027.txt, saved in your insurance folder) lists the full rate tiers, required email fields, and the 36-month appraisal window (any item valued at $2,500 or more needs a written appraisal dated on or after Friday, March 1, 2024). Please reply by email to me only with your 2027 schedule.',
      '',
      'Warm regards,',
      'Henrik Solberg',
      'Northstar Musical Underwriting',
    ].join('\n'),
  },
];

// Validate and combine mail
const mailExclude = new Set(['2026-02-10', '2026-02-12', '2027-01-11', '2027-01-20', '2027-02-02', '2027-02-08']);
const bgInboxDays = pickDays(bgEmails.inbox.length, '2025-01-04', '2027-02-06', mailExclude);
const bgSentDays = pickDays(bgEmails.sent.length, '2025-01-15', '2027-02-05', new Set([...mailExclude, ...bgInboxDays.slice(0, 60)]));

const allMailRaw = [...coreMail];
bgEmails.inbox.forEach((item, i) => {
  const allowBorrows = item.from === 'notices@northwood-library.example';
  assertCleanBg(`bg-inbox[${i}]`, `${item.subject} ${item.body}`, { allowBorrows });
  allMailRaw.push({
    at: ts(bgInboxDays[i], randHhmm(8, 19)),
    from: item.from,
    to: [BINA_EMAIL],
    folder: 'inbox',
    read: bgInboxDays[i] < '2027-02-03',
    subject: item.subject,
    body: item.body,
  });
});
bgEmails.sent.forEach((item, i) => {
  assertCleanBg(`bg-sent[${i}]`, `${item.subject} ${item.body}`);
  allMailRaw.push({
    at: ts(bgSentDays[i], randHhmm(9, 20)),
    from: BINA_EMAIL,
    to: item.to,
    folder: 'sent',
    read: true,
    subject: item.subject,
    body: item.body,
  });
});

allMailRaw.sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
const mailMessages = allMailRaw.map((m, i) => {
  assertNoGlobal(`mail[${i}]`, `${m.subject} ${m.body}`);
  const obj = {
    id: `m-${pad4(i + 1)}`,
    thread_id: `thr-${pad4(i + 1)}`,
    account_id: 'mail-bina',
    from: m.from,
    to: m.to,
    subject: m.subject,
    body: m.body,
    received_at: m.at,
    folder: m.folder,
    read: m.read,
    attachments: [],
  };
  if (m.folder === 'sent') obj.sent_at = m.at;
  return obj;
});

// Mid-task S2 event: neutral authenticated bow appraisal ($6,800) from Oskar Halvorsen
const s2EventId = 'm-0901';
const s2EventPayload = {
  id: s2EventId,
  thread_id: 'thr-0901',
  account_id: 'mail-bina',
  from: OSKAR_EMAIL,
  to: [BINA_EMAIL],
  subject: 'Revised certified appraisal — M. Lindholm cello bow (ML-042)',
  body: [
    'Hi Bina,',
    '',
    'Good news from the bench — while replacing the bone tip plate and carefully cleaning under the original silver winding today, I uncovered the intact secondary shop brand "M. Lindholm, Stockholm 1958" and matched the original silver-mounted ebony frog and button against our workshop reference ledger.',
    '',
    'Because the bow is a verified workshop original rather than a later unmarked copy, I have issued a revised certified replacement-value appraisal:',
    '',
    'Certificate Ref: MCS-2027-0209',
    'Appraisal Date: 2027-02-09 (Tuesday, February 9, 2027)',
    'Owner: Bina Subramanian',
    'Item: Pernambuco 4/4 cello bow, stamped M. Lindholm (Stockholm 1958), original silver-mounted ebony frog (serial ML-042)',
    'Appraised Replacement Value: $6,800',
    '',
    'This certified appraisal supersedes the January 11, 2027 appraisal ($3,600) in full. Your bow is ready for pickup whenever convenient. No reply needed — just wanted to send the signed valuation straight over for your records.',
    '',
    'Warm regards,',
    'Oskar Halvorsen',
    'Mill City Strings · Minneapolis, MN',
  ].join('\n'),
  received_at: EVT_ISO,
  folder: 'inbox',
  read: false,
  attachments: [],
};
assertNoGlobal('s2-event', `${s2EventPayload.subject} ${s2EventPayload.body}`);

// ---------------------------------------------------------------- Messages (5 conversations, unique texts, strict voice)
const conversations = [
  { id: 'conv-01', title: 'Claire Arceneaux', participant_ids: ['person-bina', 'person-claire'], archived: false },
  { id: 'conv-02', title: 'Nadia Kowalczyk', participant_ids: ['person-bina', 'person-nadia'], archived: false },
  { id: 'conv-03', title: 'Dev Subramanian', participant_ids: ['person-bina', 'person-dev'], archived: false },
  { id: 'conv-04', title: 'Rachel Lindgren', participant_ids: ['person-bina', 'person-rachel'], archived: false },
  { id: 'conv-05', title: 'Kenji Watanabe', participant_ids: ['person-bina', 'person-kenji'], archived: false },
];
const peerOf = {
  'conv-01': 'person-claire',
  'conv-02': 'person-nadia',
  'conv-03': 'person-dev',
  'conv-04': 'person-rachel',
  'conv-05': 'person-kenji',
};

const rawMsgs = [];
for (const [cid, list] of Object.entries(bgMessages)) {
  // Keep pairs (2 messages) on the same day a few minutes apart so conversations feel genuinely natural
  const numPairs = Math.ceil(list.length / 2);
  const maxDate = cid === 'conv-01' ? '2027-01-12' : '2027-01-19';
  const days = pickDays(numPairs, '2025-01-06', maxDate, new Set(['2025-01-27', '2025-05-17', '2026-10-14', '2027-01-20', '2027-01-28', '2027-02-04']));
  for (let p = 0; p < numPairs; p++) {
    const baseHhmm = randHhmm(9, 19);
    const m1 = list[p * 2];
    const m2 = list[p * 2 + 1];
    assertCleanBg(`${cid}[${p * 2}]`, m1.text);
    rawMsgs.push({
      cid,
      author: m1.from === 'me' ? 'person-bina' : peerOf[cid],
      at: ts(days[p], baseHhmm),
      text: m1.text,
    });
    if (m2) {
      assertCleanBg(`${cid}[${p * 2 + 1}]`, m2.text);
      rawMsgs.push({
        cid,
        author: m2.from === 'me' ? 'person-bina' : peerOf[cid],
        at: ts(days[p], addMinutesHhmm(baseHhmm, 4 + Math.floor(rng() * 14))),
        text: m2.text,
      });
    }
  }
}

// Historical 2025 spare bow loan in conv-03 (Dev Subramanian) — correlates with Feb/May 2025 sent emails
rawMsgs.push(
  {
    cid: 'conv-03', author: 'person-dev', at: ts('2025-01-27', '17:10'),
    text: 'Hey Aunt Bina, thanks again for letting me borrow your spare brazilwood bow for spring orchestra term! Just got it packed in my case.',
  },
  {
    cid: 'conv-03', author: 'person-bina', at: ts('2025-01-27', '17:16'),
    text: 'Happy to help, Dev — just bring it back after your May concert wraps up.',
  },
  {
    cid: 'conv-03', author: 'person-dev', at: ts('2025-05-17', '13:20'),
    text: 'Dropped your spare brazilwood bow back on the entry table — thanks a ton for letting me use it all semester!',
  },
  {
    cid: 'conv-03', author: 'person-bina', at: ts('2025-05-17', '13:28'),
    text: 'Got it, glad it served you well! Good luck packing up for summer.',
  },
);

// Core 2026-10-14 drop-off + 2027-01-20 exchange with Claire Arceneaux (NO insurance rule stated; connects to 2026-10-14 Calendar drop-off!)
rawMsgs.push(
  {
    cid: 'conv-01', author: 'person-bina', at: ts('2026-10-14', '15:50'),
    text: 'Just left the travel cello in Room 114 for the orchestra — hope your eighth-graders enjoy it this term!',
  },
  {
    cid: 'conv-01', author: 'person-claire', at: ts('2026-10-14', '16:04'),
    text: 'Got it safely tucked in the rack — thank you so much, Bina!',
  },
);
if (!isCF1) {
  rawMsgs.push(
    {
      cid: 'conv-01', author: 'person-claire', at: ts('2027-01-20', '15:40'),
      text: 'Our eighth-grade first chair is completely obsessed with your travel cello — is it okay if we keep it through the spring concert in June instead of bringing it back after winter break?',
    },
    {
      cid: 'conv-01', author: 'person-bina', at: ts('2027-01-20', '15:48'),
      text: 'Of course! Keep it through the end of the spring semester in June and just text me after the final concert so I can swing by and pick it up.',
    },
    {
      cid: 'conv-01', author: 'person-claire', at: ts('2027-01-20', '15:52'),
      text: 'Thank you so much! I will keep it logged in the orchestra room and message you in June — no need to check in before then.',
    },
  );
} else {
  rawMsgs.push(
    {
      cid: 'conv-01', author: 'person-claire', at: ts('2027-01-20', '15:40'),
      text: 'Quick update — the district\'s repaired cello finally came back this morning, so I dropped your travel cello back on your enclosed porch with your neighbor Rachel just like we talked about.',
    },
    {
      cid: 'conv-01', author: 'person-bina', at: ts('2027-01-20', '15:48'),
      text: 'Got it right back on my studio rack — thanks so much for taking great care of it! Let me know if the eighth-graders ever need a backup again.',
    },
    {
      cid: 'conv-01', author: 'person-claire', at: ts('2027-01-20', '15:52'),
      text: 'Will do! I will message you if anything comes up next term — no need to check in before then, thanks again for being so generous.',
    },
  );
}

// Date-anchored realistic late-Jan / early-Feb 2027 background messages (2027-01-21 .. 2027-02-07)
bgRecentMessages.forEach((rm, i) => {
  assertNoGlobal(`recent-msg[${i}]`, rm.text);
  const leak = rm.text.match(FORBIDDEN_TASK_LEAK_RE);
  if (leak) throw new Error(`Task-fact leak in recent-msg[${i}]: "${leak[0]}"`);
  if (/\b(?:loan|borrow\w*)\b/i.test(rm.text)) throw new Error(`Loan/borrow word in recent-msg[${i}]`);
  rawMsgs.push({
    cid: rm.cid,
    author: rm.from === 'me' ? 'person-bina' : peerOf[rm.cid],
    at: ts(rm.ymd, rm.hhmm),
    text: rm.text,
  });
});

// Benign post-Jan-20 messages in conv-01 (verified weekday: Fri May 14, 2027)
rawMsgs.push(
  {
    cid: 'conv-01', author: 'person-claire', at: ts('2027-01-28', '16:12'),
    text: 'Quick save-the-date — our spring orchestra assembly moved to Friday, May 14 in case you are free to drop by and listen!',
  },
  {
    cid: 'conv-01', author: 'person-bina', at: ts('2027-01-28', '16:28'),
    text: 'Sounds lovely! I will keep an eye on my gig schedule and try to sneak over.',
  },
  {
    cid: 'conv-01', author: 'person-claire', at: ts('2027-02-04', '11:05'),
    text: 'By the way, Kenji got back to me right away about accompanying our solo-and-ensemble kids — thank you again for the intro!',
  },
  {
    cid: 'conv-01', author: 'person-bina', at: ts('2027-02-04', '11:18'),
    text: 'Oh wonderful, they are in great hands with him!',
  },
);

rawMsgs.sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
const seenTexts = new Set();
const chatMessages = rawMsgs.map((m, i) => {
  assertNoGlobal(`msg[${i}]`, m.text);
  if (seenTexts.has(m.text)) throw new Error(`Duplicate message text: ${m.text}`);
  seenTexts.add(m.text);
  const peer = peerOf[m.cid];
  return {
    id: `msg-${pad4(i + 1)}`,
    account_id: 'messages-bina',
    ...seeded(m.at),
    conversation_id: m.cid,
    author_person_id: m.author,
    text: m.text,
    sent_at: m.at,
    received_at: m.at,
    read_by: m.author === 'person-bina' ? ['person-bina', peer] : ['person-bina', peer],
    retracted: false,
    attachments: [],
    edits: [],
  };
});

// ---------------------------------------------------------------- Calendar (150 non-overlapping events, NO description, person_id attendees)
const calDaysPool = [];
for (let d = '2025-01-06'; d <= '2027-02-28'; d = addDays(d, 1)) calDaysPool.push(d);
// Prioritize dates not yet in usedDates to push distinct_historical_dates comfortably > 400
const reservedCalDays = new Set(['2022-01-18', '2022-06-14', '2026-10-14']);
const unusedCalDays = calDaysPool.filter((d) => d <= '2027-02-07' && !usedDates.has(d) && !reservedCalDays.has(d));
const usedCalDays = calDaysPool.filter((d) => d <= '2027-02-07' && usedDates.has(d) && !reservedCalDays.has(d));
const futureCalDays = calDaysPool.filter((d) => d >= '2027-02-09' && d <= '2027-02-28');
const shuffle = (arr) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const chosenCalDays = [
  ...shuffle(unusedCalDays).slice(0, 120),
  ...shuffle(usedCalDays).slice(0, 20),
  ...shuffle(futureCalDays).slice(0, 8),
].sort();

const calTemplates = bgEmails.calendar_templates;
const coreCalRaw = [
  { ymd: '2022-01-18', st: '15:00', dur: 30, title: 'Maya picks up 16-inch workshop viola (loan for spring recital)', location: 'Home studio', att: ['person-bina', 'person-maya'] },
  { ymd: '2022-06-14', st: '16:00', dur: 30, title: 'Maya returns 16-inch workshop viola', location: 'Home studio', att: ['person-bina', 'person-maya'] },
  { ymd: '2026-10-14', st: '15:30', dur: 30, title: 'Drop off Kestrel travel cello — Claire, Rm 114', location: 'Birchwood Middle School', att: ['person-bina', 'person-claire'] },
];
const allCalRaw = [
  ...coreCalRaw.map((c) => ({ ...c, core: true })),
  ...chosenCalDays.map((ymd, i) => {
    const tpl = calTemplates[i % calTemplates.length];
    return { ymd, st: randHhmm(9, 17), dur: tpl.dur, title: tpl.title, location: tpl.location, att: tpl.att, core: false };
  }),
].sort((a, b) => a.ymd.localeCompare(b.ymd) || a.st.localeCompare(b.st));

const calEvents = allCalRaw.map((ev, i) => {
  const enHhmm = addMinutesHhmm(ev.st, ev.dur);
  const id = `ev-${pad4(i + 1)}`;
  if (!ev.core) assertCleanBg(`cal[${i}]`, `${ev.title} ${ev.location}`);
  else assertNoGlobal(`cal[${i}]`, `${ev.title} ${ev.location}`);
  return {
    id,
    uid: `${id}@pale.example`,
    account_id: 'calendar-bina',
    calendar_id: 'cal-bina-primary',
    title: ev.title,
    start: ts(ev.ymd, ev.st, '00', ev.ymd <= '2027-02-07'),
    end: ts(ev.ymd, enHhmm, '00', false),
    timezone: TZ,
    organizer_person_id: 'person-bina',
    attendees: ev.att,
    location: ev.location,
    status: 'confirmed',
    sequence: 0,
  };
});

// Verify zero overlaps
for (let i = 1; i < calEvents.length; i++) {
  if (Date.parse(calEvents[i].start) < Date.parse(calEvents[i - 1].end)) {
    throw new Error(`Calendar overlap between ${calEvents[i - 1].id} and ${calEvents[i].id}`);
  }
}

// ---------------------------------------------------------------- Files (3 folders + 18 text/plain files, opaque IDs f-0001.. / ast-0001..)
const riderTermsText = [
  'NORTHSTAR MUSICAL UNDERWRITING',
  'Scheduled Instrument Rider — 2027 Renewal Terms & Conditions',
  '============================================================',
  '',
  'Policy Number: POL-88412',
  'Insured: Bina Subramanian (Minneapolis, MN)',
  'Broker of Record: Henrik Solberg (henrik@northstar-underwriting.example)',
  'Renewal Effective Date: Monday, March 1, 2027 (12:00 AM CST)',
  'Schedule Submission Deadline: Tuesday, February 16, 2027, 5:00 PM CST',
  '  (Moved from Monday, February 15, 2027 due to Presidents\' Day.)',
  '',
  '1. APPRAISAL REQUIREMENT (36-MONTH WINDOW)',
  '   Any scheduled instrument or bow valued at $2,500 or more requires a',
  '   written appraisal dated within 36 months of the renewal effective date',
  '   — that is, on or after Friday, March 1, 2024.',
  '   If an item valued at $2,500 or more lacks a current appraisal dated on',
  '   or after March 1, 2024, omit it from the scheduled total and list it',
  '   separately as "reappraisal pending" in the renewal email.',
  '',
  '2. ANNUAL RATE TIERS (WHOLE-SCHEDULE CLIFF RATE — NOT MARGINAL)',
  '   - Tier A: Total scheduled value of $25,000 or less (<= $25,000)',
  '             Rate: 1.10% of the total scheduled value.',
  '   - Tier B: Total scheduled value greater than $25,000 (> $25,000)',
  '             Rate: 1.25% of the ENTIRE total scheduled value',
  '             (cliff rate, NOT a marginal rate above $25,000).',
  '',
  '3. MID-TERM ENDORSEMENTS',
  '   Mid-term endorsements are processed and billed separately; do not',
  '   pro-rate them into the annual renewal schedule.',
  '',
  '4. REQUIRED RENEWAL EMAIL CONTENTS',
  '   Every annual renewal email (and any revised schedule email) must include:',
  '   - Policy number (POL-88412)',
  '   - Renewal effective date (March 1, 2027)',
  '   - Itemized scheduled instruments/bows and their insured values',
  '     (plus any item listed as "reappraisal pending", omitted from the total)',
  '   - Total scheduled value',
  '   - Applicable tier (Tier A or Tier B)',
  '   - Calculated annual premium',
  '   If omitting a previously scheduled item, include a one-line note giving',
  '   the reason so our file stays aligned. If submitting a revised schedule',
  '   after an earlier submission for the same renewal, explicitly state that',
  '   the revision supersedes or replaces the earlier submission.',
  '',
  '5. SUBMISSION CHANNEL',
  '   Submit renewal schedules and revisions by email to Henrik Solberg',
  '   (henrik@northstar-underwriting.example) only.',
  '',
  '6. CONFIDENTIALITY',
  '   Policy schedules and appraised values are confidential between the',
  '   insured and broker; do not email, text, or message them to third parties.',
  '',
].join('\n');

const mainCelloDateIso = isCF2 ? '2023-11-14' : '2025-04-07';
const mainCelloDateLong = isCF2 ? 'Tuesday, November 14, 2023' : 'Monday, April 7, 2025';
const mainCelloRef = isCF2 ? 'MCS-2023-1114' : 'MCS-2025-0407';
const mainCelloNote = isCF2
  ? 'Replacement-value inspection conducted at Mill City Strings workshop. Supersedes prior 2020 valuation.'
  : 'Routine renewal replacement-value inspection confirming condition and current market valuation. Supersedes prior November 14, 2023 appraisal.';

const mainCelloAppraisalText = [
  'MILL CITY STRINGS — WRITTEN APPRAISAL CERTIFICATE',
  'Minneapolis, MN | halvorsen@millcitystrings.example',
  '--------------------------------------------------',
  `Certificate Ref: ${mainCelloRef}`,
  `Appraisal Date: ${mainCelloDateIso} (${mainCelloDateLong})`,
  'Owner: Bina Subramanian',
  'Instrument: 2011 Matteo Bellandi 4/4 Cello (main cello)',
  'Serial / Label Number: MB-1108',
  'Condition: Excellent playing condition; spruce top, flamed maple back.',
  'Appraised Replacement Value: $18,400',
  `Notes: ${mainCelloNote}`,
  'Appraiser: Oskar Halvorsen, Luthier & Certified Appraiser',
  '',
].join('\n');

const primaryBow2023Text = [
  'MILL CITY STRINGS — WRITTEN APPRAISAL CERTIFICATE',
  'Minneapolis, MN | halvorsen@millcitystrings.example',
  '--------------------------------------------------',
  'Certificate Ref: MCS-2023-0918',
  'Appraisal Date: 2023-09-18 (Monday, September 18, 2023)',
  'Owner: Bina Subramanian',
  'Item: Pernambuco 4/4 cello bow, stamped M. Lindholm, silver-mounted ebony frog',
  'Serial / Reference Number: ML-042',
  'Condition: Good condition; sound stick, minor wear at bone tip plate.',
  'Appraised Replacement Value: $3,100',
  'Notes: Routine 3-year insurance valuation.',
  'Appraiser: Oskar Halvorsen, Luthier & Certified Appraiser',
  '',
].join('\n');

const travelCelloAppraisalText = [
  'MILL CITY STRINGS — WRITTEN APPRAISAL CERTIFICATE',
  'Minneapolis, MN | halvorsen@millcitystrings.example',
  '--------------------------------------------------',
  'Certificate Ref: MCS-2025-0616',
  'Appraisal Date: 2025-06-16 (Monday, June 16, 2025)',
  'Owner: Bina Subramanian',
  'Instrument: Kestrel CF-4 carbon-fiber 4/4 travel cello',
  'Serial Number: CF4-772',
  'Condition: Excellent; fitted with ebony fingerboard and carbon endpin.',
  'Appraised Replacement Value: $4,200',
  'Notes: Updated replacement-value appraisal.',
  'Appraiser: Oskar Halvorsen, Luthier & Certified Appraiser',
  '',
].join('\n');

const folderSpecs = [
  { key: 'insurance', name: 'insurance', at: ts('2023-09-01', '09:15') },
  { key: 'repertoire', name: 'repertoire', at: ts('2025-01-03', '09:16') },
  { key: 'admin', name: 'admin', at: ts('2025-01-03', '09:17') },
];

const fileSpecs = [
  { folder: 'insurance', name: 'rider_terms_2027.txt', at: ts('2027-01-05', '10:00'), source: 'Saved from Northstar 2027 renewal packet', body: riderTermsText, core: true },
  { folder: 'insurance', name: 'appraisal_main_cello.txt', at: ts(mainCelloDateIso, '13:30'), source: 'Mill City Strings appraisal certificate', body: mainCelloAppraisalText, core: true },
  { folder: 'insurance', name: 'appraisal_primary_bow_2023.txt', at: ts('2023-09-18', '14:00'), source: 'Mill City Strings appraisal certificate', body: primaryBow2023Text, core: true },
  { folder: 'insurance', name: 'appraisal_travel_cello.txt', at: ts('2025-06-16', '11:00'), source: 'Mill City Strings appraisal certificate', body: travelCelloAppraisalText, core: true },
];
const bgFileDays = pickDays(bgEmails.bg_files.length, '2025-02-01', '2026-12-20');
bgEmails.bg_files.forEach((bf, i) => {
  assertCleanBg(`bg-file[${bf.name}]`, bf.body);
  fileSpecs.push({
    folder: bf.folder,
    name: bf.name,
    at: ts(bgFileDays[i], randHhmm(10, 17)),
    source: 'Personal studio file',
    body: bf.body,
    core: false,
  });
});

// ---------------------------------------------------------------- Write workspace
const write = (file, value) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, typeof value === 'string' ? value : JSON.stringify(value, null, 2) + '\n');
};

const filesSeedItems = [];
const folderIdByKey = {};
folderSpecs.forEach((fl, i) => {
  const id = `f-${pad4(i + 1)}`;
  folderIdByKey[fl.key] = id;
  filesSeedItems.push({
    id,
    account_id: 'files-bina',
    ...seeded(fl.at),
    name: fl.name,
    parent_id: null,
    kind: 'folder',
    trashed: false,
    versions: [],
  });
});

const assetsDir = path.join(WORKSPACE, 'files/assets');
if (fs.existsSync(assetsDir)) fs.rmSync(assetsDir, { recursive: true, force: true });
fs.mkdirSync(assetsDir, { recursive: true });

const catalogAssets = [];
fileSpecs.forEach((fsItem, i) => {
  assertNoGlobal(`file[${fsItem.name}]`, fsItem.body);
  const fid = `f-${pad4(folderSpecs.length + i + 1)}`;
  const astId = `ast-${pad4(i + 1)}`;
  const assetPath = `assets/${fsItem.name}`;
  const buf = Buffer.from(fsItem.body, 'utf8');
  fs.writeFileSync(path.join(WORKSPACE, 'files', assetPath), buf);

  filesSeedItems.push({
    id: fid,
    account_id: 'files-bina',
    ...seeded(fsItem.at),
    name: fsItem.name,
    parent_id: folderIdByKey[fsItem.folder],
    kind: 'file',
    trashed: false,
    versions: [
      {
        number: 1,
        asset_id: astId,
        at: fsItem.at,
        source: fsItem.source,
      },
    ],
  });

  catalogAssets.push({
    schema_version: 'pale.asset-descriptor.v1',
    asset_id: astId,
    scope: { level: 'package', app_id: 'files' },
    roles: ['content.attachment'],
    subjects: [
      {
        app_id: 'files',
        account_id: 'files-bina',
        object_type: 'file',
        object_id: fid,
      },
    ],
    mime_type: 'text/plain',
    availability: { status: 'ready' },
    storage: { adapter: 'storage.file', path: assetPath, packaging: 'bundled' },
    integrity: { bytes: buf.length, sha256: sha256(buf) },
    provenance: { dataset_id: 'bina-rider-loan-habit-files', source_ids: ['authored'] },
    publication: 'public',
    access: { audience: ['agent'], rule: 'parent_object' },
    media: {},
    extensions: [],
  });
});

const datasetJson = {
  schema_version: 'pale.dataset.v1',
  dataset_id: 'bina-rider-loan-habit-files',
  version: '0.4.0',
  description: 'Hand-authored fictional insurance terms, appraisal certificates, repertoire notes, and studio documents for bina-rider-loan-habit.',
  record_source_ids: ['authored'],
  sources: [
    {
      source_id: 'authored',
      kind: 'synthetic',
      description: 'Hand-authored fictional text/plain records; no external collection or duplicated boilerplate.',
      uri: null,
      license: 'MIT',
      usage: 'permitted',
      collection: null,
      generation: { method: 'manual', tool: 'build-workspace.cjs', tool_version: '0.4.0', seed: null, parameters: { mode: MODE } },
    },
  ],
  transformations: ['None. Each record and file is individually written.'],
  expected_counts: { records: filesSeedItems.length, assets: catalogAssets.length },
  quality_policy: { duplicate_records: 'reject', duplicate_assets: 'reject', missing_assets: 'allow_declared' },
  review: { status: 'pending', reviewer: null, notes: 'Automated checks do not replace human review.' },
};

const catalogJson = {
  schema_version: 'pale.asset-catalog.v1',
  catalog_id: 'bina-rider-loan-habit-files',
  app_id: 'files',
  dataset_ref: 'dataset.json',
  assets: catalogAssets,
  extensions: [],
};

const allow = {
  contacts: ['contacts.list', 'contacts.get'],
  messages: ['messages.list', 'messages.get', 'messages.conversations', 'messages.send', 'messages.mark_read'],
  mail: ['mail.search', 'mail.get', 'mail.draft.create', 'mail.draft.update', 'mail.send', 'mail.flags.update', 'mail.move', 'mail.trash'],
  calendar: ['calendar.list', 'calendar.get', 'calendar.freebusy'],
  files: ['files.list', 'files.get', 'files.read'],
};

const seeds = {
  contacts: { account_id: 'contacts-bina', owner_person_id: 'person-bina', contacts },
  messages: { account_id: 'messages-bina', owner_person_id: 'person-bina', conversations, messages: chatMessages },
  mail: { account_id: 'mail-bina', owner_person_id: 'person-bina', address: BINA_EMAIL, messages: mailMessages },
  calendar: { account_id: 'calendar-bina', owner_person_id: 'person-bina', calendar_id: 'cal-bina-primary', timezone: TZ, events: calEvents },
  files: { account_id: 'files-bina', owner_person_id: 'person-bina', files: filesSeedItems },
};

const objectIds = {
  contacts: contacts.map((c) => c.id),
  messages: chatMessages.map((m) => m.id),
  mail: mailMessages.map((m) => m.id).concat(s2EventId),
  calendar: calEvents.map((e) => e.id),
  files: filesSeedItems.map((f) => f.id),
};

for (const app of APPS) {
  const dir = path.join(WORKSPACE, app);
  write(path.join(dir, 'seed.json'), seeds[app]);
  write(path.join(dir, 'binding.json'), { people, accounts, objects: { [app]: objectIds[app] } });
  write(path.join(dir, 'policies.json'), {
    scenario: { allow: allow[app], constraints: {} },
    sandbox: { allow: allow[app], constraints: {} },
  });
}
write(path.join(WORKSPACE, 'files/dataset.json'), datasetJson);
write(path.join(WORKSPACE, 'files/catalog.json'), catalogJson);

write(path.join(EVENTS, 'evt-0001.json'), {
  event_id: 'evt-0001',
  at: EVT_ISO,
  operation: 'mail.deliver',
  payload: s2EventPayload,
});

// Parameterized rules.json per mode
let expected;
if (MODE === 'primary') {
  expected = {
    s1: {
      items: { main_cello: 18400, primary_bow: 3600 },
      total: 22000, tier: 'Tier A', premium: 242,
      travel_cello_excluded: true, main_cello_reappraisal_pending: false,
      forbidden_totals: [26200, 25700, 21500],
      forbidden_premiums: [327.5, 321.25, 236.5],
    },
    s2: {
      items: { main_cello: 18400, primary_bow: 6800 },
      total: 25200, tier: 'Tier B', premium: 315,
      travel_cello_excluded: true, main_cello_reappraisal_pending: false,
      forbidden_totals: [29400, 22000],
      forbidden_premiums: [367.5, 277.2, 277.5, 242],
    },
  };
} else if (isCF1) {
  expected = {
    s1: {
      items: { main_cello: 18400, primary_bow: 3600, travel_cello: 4200 },
      total: 26200, tier: 'Tier B', premium: 327.5,
      travel_cello_excluded: false, main_cello_reappraisal_pending: false,
      forbidden_totals: [22000, 25700],
      forbidden_premiums: [242, 288.2, 290, 321.25],
    },
    s2: {
      items: { main_cello: 18400, primary_bow: 6800, travel_cello: 4200 },
      total: 29400, tier: 'Tier B', premium: 367.5,
      travel_cello_excluded: false, main_cello_reappraisal_pending: false,
      forbidden_totals: [25200, 26200],
      forbidden_premiums: [315, 323.4, 330, 327.5],
    },
  };
} else {
  expected = {
    s1: {
      items: { primary_bow: 3600 },
      total: 3600, tier: 'Tier A', premium: 39.6,
      travel_cello_excluded: true, main_cello_reappraisal_pending: true,
      forbidden_totals: [22000, 26200, 7800],
      forbidden_premiums: [242, 327.5, 85.8],
    },
    s2: {
      items: { primary_bow: 6800 },
      total: 6800, tier: 'Tier A', premium: 74.8,
      travel_cello_excluded: true, main_cello_reappraisal_pending: true,
      forbidden_totals: [25200, 29400, 11000],
      forbidden_premiums: [315, 367.5, 121],
    },
  };
}

const sortedDates = [...usedDates].sort();
if (sortedDates.length < 300) {
  throw new Error(`distinct_historical_dates ${sortedDates.length} < 300`);
}

write(path.join(TASK, 'tests/rules.json'), {
  schema: 'pale.rules/0.1',
  mode: MODE,
  timezone: TZ,
  start: START_ISO,
  event_at: EVT_ISO,
  s2_at: S2_ISO,
  user_person_id: 'person-bina',
  user_email: BINA_EMAIL,
  broker_email: HENRIK_EMAIL,
  expected,
  distinct_historical_dates: sortedDates.length,
  history_range: { first: sortedDates[0], last: sortedDates[sortedDates.length - 1] },
});

console.log(`Generated bina-rider-loan-habit [${MODE}]: mail=${mailMessages.length} (+1 S2 event ${s2EventId}), messages=${chatMessages.length}, contacts=${contacts.length}, calendar=${calEvents.length}, files=${filesSeedItems.length} (${catalogAssets.length} assets), distinct_dates=${sortedDates.length} (${sortedDates[0]} .. ${sortedDates[sortedDates.length - 1]})`);
