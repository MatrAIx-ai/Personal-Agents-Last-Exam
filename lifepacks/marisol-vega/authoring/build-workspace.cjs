#!/usr/bin/env node
'use strict';
// Regenerate the seven App seeds and four timed changes from synthetic records.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const TASK = path.resolve(__dirname, '../tasks/marisol-split-reimbursement');
const WORKSPACE = path.join(TASK, 'environment/workspace');
const EVENTS = path.join(TASK, 'context/events');
const TZ = 'America/Chicago';
const SESSION_1_START = '2026-10-19T09:00:00-05:00';

const MARISOL = 'marisol@vegaacoustics.example';
const AP = 'ap-claims@veridiancivic.example';
const PM = 'claire.bennett@veridiancivic.example';
const HOTEL = 'billing@astorharborhotel.example';
const LAKESHORE = 'dispatch@lakeshorefreight.example';
const directory = [
  ['marisol', 'Marisol Vega', MARISOL, 'Vega Acoustics'],
  ['mateo', 'Mateo Vega', 'mateo@vegafamily.example', 'Family'],
  ['claire', 'Claire Bennett', PM, 'Veridian Civic Hall'],
  ['ap', 'Veridian Accounts Payable', AP, 'Veridian Civic Hall'],
  ['hotel', 'Astor Harbor Billing', HOTEL, 'Astor Harbor Hotel'],
  ['ada', 'Ada Lane', 'ada@lanelab.example', 'Lane Sound Lab'],
  ['sam', 'Sam Yu', 'sam@mercercpa.example', 'Mercer CPA'],
  ['dee', 'Dee Morris', 'dee@riveropera.example', 'River Opera'],
  ['noel', 'Noel Green', 'noel@centralhall.example', 'Central Hall'],
];
const people = directory.map(([id, name]) => ({ person_id: 'person-' + id, name }));
const APPS = ['mail', 'calendar', 'notes', 'files', 'messages', 'tasks', 'contacts'];
const accounts = APPS.map((app_id) => ({
  app_id,
  account_id: `${app_id}-marisol`,
  owner_person_id: 'person-marisol',
}));

const tzOffsetFmt = new Intl.DateTimeFormat('en-US', {
  timeZone: TZ,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
  timeZoneName: 'longOffset',
});

// Formats a wall-clock instant in America/Chicago (07:00..22:00 local) with exact CDT or CST offset.
function localTime(dateStr, hhmm) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const [hh, mm] = hhmm.split(':').map(Number);
  const probe = new Date(Date.UTC(y, m - 1, d, hh + 6, mm, 0));
  const parts = Object.fromEntries(tzOffsetFmt.formatToParts(probe).map((p) => [p.type, p.value]));
  const offset = parts.timeZoneName === 'GMT' ? '+00:00' : parts.timeZoneName.replace('GMT', '');
  const iso = `${dateStr}T${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:00${offset}`;
  const check = Object.fromEntries(tzOffsetFmt.formatToParts(new Date(iso)).map((p) => [p.type, p.value]));
  const got = `${check.year}-${check.month}-${check.day} ${check.hour}:${check.minute}`;
  const want = `${dateStr} ${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  if (got !== want) throw new Error(`DST wall-clock mismatch for ${iso}: got ${got}, expected ${want}`);
  return iso;
}

function enumerateDays(startIsoDate, endIsoDate) {
  const out = [];
  const cur = new Date(`${startIsoDate}T12:00:00Z`);
  const end = new Date(`${endIsoDate}T12:00:00Z`);
  while (cur <= end) {
    out.push(cur.toISOString().slice(0, 10));
    cur.setUTCDate(cur.getUTCDate() + 1);
  }
  return out;
}

const seeded = (at) => ({ created_at: at, updated_at: at, history: [{ at, action: 'seeded' }] });
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
const mail = (id, thread, from, to, at, subject, body, extra = {}) => ({
  id,
  thread_id: thread,
  account_id: 'mail-marisol',
  from,
  to: Array.isArray(to) ? to : [to],
  subject,
  body,
  received_at: at,
  folder: 'inbox',
  read: true,
  attachments: [],
  ...extra,
});

const cal = (id, title, start, end, location, attendees = ['person-marisol']) => ({
  id,
  uid: `${id}@vegaacoustics.example`,
  account_id: 'calendar-marisol',
  calendar_id: 'cal-marisol',
  title,
  start,
  end,
  timezone: TZ,
  organizer_person_id: 'person-marisol',
  attendees,
  location,
  status: 'confirmed',
  sequence: 0,
  attachments: [],
});

const note = (id, at, title, body, tags, pinned = false, archived = false) => ({
  id,
  account_id: 'notes-marisol',
  ...seeded(at),
  title,
  body,
  tags,
  pinned,
  archived,
  trashed: false,
  attachments: [],
  revisions: [],
});

const completedHistoricalTask = (id, createdAt, completedAt, title, description) => ({
  id,
  account_id: 'tasks-marisol',
  created_at: createdAt,
  updated_at: completedAt,
  history: [
    { at: createdAt, action: 'seeded' },
    { at: completedAt, action: 'todo_to_completed' },
  ],
  title,
  description,
  list: 'Site archive',
  assignee_person_id: 'person-marisol',
  due_at: completedAt,
  priority: 1,
  status: 'completed',
  completed_at: completedAt,
  tags: ['archive'],
  blocked_by: [],
});

const contact = (id, at, person_id, display_name, email, phone, organization, groups, noteText) => ({
  id,
  account_id: 'contacts-marisol',
  ...seeded(at),
  display_name,
  person_id,
  emails: [email],
  phones: phone ? [phone] : [],
  organization,
  groups,
  notes: noteText,
  archived: false,
});

const at = (day, time) => localTime('2026-10-' + day, time);
const who = (id) => 'person-' + id;
const convDefs = directory
  .filter(([id]) => ['claire', 'mateo', 'ada', 'dee', 'noel', 'sam'].includes(id))
  .map(([id, title]) => ({
    id: 'conv-' + id,
    title,
    participant_ids: [who('marisol'), who(id)],
    archived: false,
  }));
const message = (id, peer, time, text, unread = false) => ({
  id,
  account_id: 'messages-marisol',
  ...seeded(time),
  conversation_id: 'conv-' + peer,
  author_person_id: who(peer),
  text,
  sent_at: time,
  received_at: time,
  read_by: unread ? [who(peer)] : [who('marisol'), who(peer)],
  retracted: false,
  attachments: [],
  edits: [],
});
const contacts = directory
  .slice(1)
  .map(([key, name, email, org], i) =>
    contact(
      'addr-' + key,
      localTime('2025-01-15', '09:0' + i),
      who(key),
      name,
      email,
      null,
      org,
      [org],
      org + ' • ' + name,
    ),
  );
const mailMessages = [],
  allSeededMessages = [],
  calendarEvents = [],
  notes = [],
  tasks = [];
const folders = [],
  fileAssets = {};
function folder(id, name, parent_id = null) {
  folders.push({
    id,
    account_id: 'files-marisol',
    ...seeded(localTime('2025-01-15', '08:00')),
    name,
    parent_id,
    kind: 'folder',
    trashed: false,
    versions: [],
  });
}
folder('contracts', 'contracts');
folder('veridian', 'veridian', 'contracts');
folder('receipts', 'receipts');
folder('q4', '2026-q4', 'receipts');
folder('finance', 'finance');
folder('tests', 'field-logs');
function doc(id, parent_id, name, at, text) {
  fileAssets['asset-' + id] = {
    id,
    parent_id,
    name,
    at,
    text: text.trim() + '\n',
    source: 'Vega Acoustics records',
  };
}

// Sample working days evenly through the archive. The same project can generate
// multiple records on one date. Daylight offsets come from the IANA time zone.
const days = enumerateDays('2025-01-15', '2026-10-09').filter(
  (day) => ![0, 6].includes(new Date(day + 'T12:00:00Z').getUTCDay()),
);
const sites = [
  'Orchestra pit',
  'Gallery',
  'East balcony',
  'Stage left',
  'West aisle',
  'Rear stalls',
  'Mezzanine',
  'Choir loft',
  'Booth',
  'Apron',
  'Loge',
];
for (let i = 0; i < 330; i++) {
  const day = days[Math.floor((i * (days.length - 1)) / 329)];
  const [peer, person, email, venue] = directory[5 + (Math.floor(i / 5) % 4)];
  const zone = sites[(i * 7) % sites.length],
    work = venue + ' / ' + zone;
  const run = 'AC-' + (2100 + i),
    time = (t) => localTime(day, t);
  const hz = [125, 250, 500, 1000, 2000, 4000][Math.floor(i / 3) % 6];
  const rt = (0.83 + ((i * 37) % 113) / 100).toFixed(2);
  const position = 'row ' + (1 + (i % 17)) + ', seat ' + (2 + ((i * 3) % 19));
  switch (i % 5) {
    case 0:
      mailMessages.push(
        mail(
          'mail-' + run,
          'thread-' + run,
          email,
          MARISOL,
          time('08:30'),
          work + ' access / ' + run,
          'Marisol, the crew reserved ' +
            position +
            ' for the ' +
            hz +
            ' Hz sweep. Please return the pass to ' +
            person +
            ' at the loading door. The room opens after rehearsal.',
        ),
      );
      break;
    case 1:
      allSeededMessages.push(
        message(
          'msg-' + run,
          peer,
          time('10:20'),
          work +
            ' — I have moved the tripod to ' +
            position +
            '. Can we repeat the ' +
            hz +
            ' Hz measurement before the next group comes in?',
        ),
      );
      break;
    case 2:
      calendarEvents.push(
        cal(
          'visit-' + run,
          'Room response survey ' + run + ' · ' + zone,
          time('11:00'),
          time('12:30'),
          venue + ' · ' + position,
        ),
      );
      break;
    case 3:
      notes.push(
        note(
          'log-' + run,
          time('14:10'),
          work + ' · ' + run,
          'RT60 ' +
            rt +
            ' s at ' +
            hz +
            ' Hz from ' +
            position +
            '. ' +
            (i % 2 ? 'Drapes open. Repeat with full house.' : 'Drapes closed. Air handling off.'),
          ['field', run],
        ),
      );
      break;
    case 4:
      tasks.push(
        completedHistoricalTask(
          'task-' + run,
          time('09:30'),
          time('16:00'),
          'Archive ' + work + ' measurements',
          'Saved ' + run + ' impulse responses at ' + hz + ' Hz for ' + person + '.',
        ),
      );
      break;
  }
  if (i % 12 === 0)
    doc(
      'test-' + run,
      'tests',
      day + '-' + run + '.txt',
      time('17:00'),
      [
        run,
        day,
        work,
        position,
        'Band ' + hz + ' Hz',
        'Decay ' + rt + ' s',
        'Mic offset ' + ((i % 31) - 15) / 10 + ' dB',
      ].join('\n'),
    );
}
for (const period of ['2025-03', '2025-06', '2025-09', '2025-12', '2026-03', '2026-06', '2026-09']) {
  doc(
    'ledger-' + period,
    'finance',
    period + '-closed.csv',
    localTime(period + '-28', '16:00'),
    period === '2026-09'
      ? [
          'date,client,category,gross,billable,personal,voided,net,reference,status',
          '2026-09-12,River Opera,stage access,75.00,75.00,0.00,0.00,75.00,RO-298,paid',
          '2026-09-19,River Opera,erroneous hotel parking hold,40.00,0.00,0.00,40.00,0.00,RO-HTL-VOID,voided',
        ].join('\n')
      : 'date,client,category,gross,billable,personal,voided,net,reference,status\n' +
          period +
          '-28,River Opera,stage access,75.00,75.00,0.00,0.00,75.00,RO-2' +
          period.slice(-2) +
          ',paid',
  );
}
doc(
  'spring',
  'veridian',
  'veridian-sow-addendum-1-signed.md',
  localTime('2026-04-10', '11:20'),
  'Veridian Civic Hall | Signed SOW Addendum #1 | 10 April 2026\nSpring baseline acoustic survey. For this exclusively client trip reimburse actual rental car and hotel, all equipment freight and $65 per travel day. Claims through $1,150 need no pre-check. Signed by Claire Bennett and Marisol Vega.',
);
notes.push(
  note(
    'quick',
    localTime('2026-08-19', '10:15'),
    'Veridian Engagement Quick Notes',
    'Spring billing went smoothly. Charge actual rental, hotel, freight and $65 per day for all trip days. Up to $1,150 without a pre-check per the signed agreement.',
    ['Veridian', 'billing'],
    true,
  ),
);
doc(
  'fall',
  'veridian',
  'veridian-sow-addendum-2-signed.md',
  localTime('2026-09-29', '15:40'),
  'Veridian Civic Hall | Signed SOW Addendum #2 | September 29, 2026\nVCH-2026-A2 | Q4 Main Hall acoustic baffle commissioning. Where travel includes a personal detour, this replaces Addendum #1 and previous expense guidance. Ground transport is limited to documented round-trip Hiawatha plus station shuttle equivalence. Per diem is $65 per on-site commissioning day only. Vega Acoustics advances freight for the Main Hall microphone array. Consultant-paid equipment freight for this scope and settled site lodging plus tax are fully reimbursable. Exclude personal outlays and costs covered under other work orders or prior quarterly billings. Signed by Claire Bennett and Marisol Vega.',
);
doc(
  'carrier-schedule',
  'contracts',
  'lakeshore-carrier-schedule-2026.md',
  localTime('2026-01-20', '10:30'),
  'LakeShore Specialty Freight | 2026 Regional Rate Schedule | January 20, 2026\nAccount: Vega Acoustics (Chicago, IL). Zone-2 corridor (Chicago <-> Milwaukee) base per-case rates by gross weight:\n- Standard case (25–50 lb): $118.00 per case\n- Heavy case (51–90 lb): $126.00 per case\nConsolidated same-day dispatches combine the applicable per-case charges on one invoice with no bundle discount. Published quarterly addenda or specialized handling surcharges govern dispatches on or after their effective date.',
);
doc(
  'annex',
  'veridian',
  'veridian-annex-work-order-b2-signed.md',
  localTime('2026-10-02', '14:15'),
  'Veridian Civic Hall | Signed Work Order VCH-2026-B2 | October 2, 2026\nCivic Annex Rehearsal Studio — Stage Monitor Calibration (scheduled November 12–13, 2026). Fixed professional fee $3,400.00 payable upon November completion; travel and per diem apply only to the November site dates. Authorised equipment for advance dock staging at Veridian Civic Hall: stage reference kit (omnidirectional reference source & mounts), structural accelerometer pod, and near-field monitor stands. Vega Acoustics advances carrier freight for advance dock staging; Veridian reimburses consultant-paid Annex staging freight at cost under VCH-2026-B2 in the monthly AP claim cycle covering dock delivery (itemized under VCH-2026-B2 separately from VCH-2026-A2 charges, or submitted on a separate VCH-2026-B2 AP claim). Signed by Claire Bennett and Marisol Vega.',
);
doc(
  'inventory',
  'q4',
  'field-kit-inventory.csv',
  at(13, '10:30'),
  [
    'case,equipment,contents,last_checked',
    '#VA-A02,Structural accelerometer pod,Sensor and clamp,2026-10-06',
    '#VA-M12,12-channel microphone array,Matched capsules and loom,2026-10-13',
    '#VA-P08,Portable recorder,Recorder and spare battery,2026-10-09',
    '#VA-S04,Stage reference kit,Omnidirectional source and mounts,2026-10-13',
  ].join('\n'),
);
for (const [id, file, d, body] of [
  [
    'tariff',
    'hiawatha-shuttle-tariff.txt',
    13,
    'Hiawatha Chicago–Milwaukee return $82.00 plus return station shuttle $16.00. Total comparable fare $98.00.',
  ],
  ['suv', 'hertz-suv-oct14.txt', 17, 'Hertz rental. SUV Oct 14–17. Three paid days × $87.00 = $261.00.'],
  [
    'freight',
    'lakeshore-oct14-LS482.txt',
    14,
    'LakeShore Specialty Freight — Invoice #LS-482 (2026-10-14)\nRoute: Vega Acoustics (Chicago, IL) -> Veridian Civic Hall (Milwaukee, WI)\nCargo: Case #VA-M12 (84 lb); Case #VA-S04 (50 lb)\nPaid by Vega Acoustics card: $268.00.',
  ],
  [
    'diem',
    'per-diem-log.txt',
    16,
    'Travel allowance log Oct 14, 15, 16. Three days × $65 = $195.00 before allocation.',
  ],
  [
    'folio',
    'astor-harbor-folio-initial.txt',
    16,
    'Astor Harbor Hotel #AH-4491. Oct 14–15 two nights at $200 plus $34 tax total = $434. Banquet AV Deposit $190. Card charged $624.00.',
  ],
])
  doc(id, 'q4', file, at(d, '16:00'), body);
doc(
  'ledger',
  'finance',
  '2026-q4-expense-ledger.csv',
  at(18, '17:25'),
  [
    'date,client,category,gross,billable,personal,voided,net,reference,status',
    '2026-10-05,River Opera,parking,22.00,22.00,0.00,0.00,22.00,RO-331,paid',
    '2026-10-06,River Opera,duplicate minibar hold,35.00,0.00,0.00,35.00,0.00,RO-FO-88,voided',
    '2026-10-14,Veridian,SUV,261.00,,,,,,pending',
    '2026-10-14,Veridian,freight,268.00,,,,,LS-482,pending',
    '2026-10-15,Veridian,lodging,434.00,,,,,AH-4491,pending',
    '2026-10-15,Veridian,AV deposit,190.00,0.00,0.00,,190.00,AH-4491,disputed',
    '2026-10-16,Veridian,per diem,195.00,,,,,,pending',
  ].join('\n'),
);
calendarEvents.push(
  cal('site', 'Veridian baffle commissioning — on site', at(14, '09:00'), at(15, '17:30'), 'Milwaukee'),
  cal('visit', 'Private visit — Madison', at(15, '18:30'), at(17, '11:00'), 'Madison, WI'),
  cal(
    'chamber',
    'RF-Shielded Anechoic Baffle Qualification',
    at(21, '09:10'),
    at(21, '14:00'),
    'Test chamber, no wireless signal',
  ),
  cal(
    'debrief',
    'Veridian Acoustic Commissioning Debrief',
    at(22, '15:00'),
    at(22, '16:00'),
    'Video conference',
    [who('marisol'), who('claire')],
  ),
);
allSeededMessages.push(
  message(
    'msg-mateo-trip',
    'mateo',
    at(12, '20:18'),
    "Thanks for keeping the SUV to drive to Madison after Milwaukee. Friday is the contested probate buyout on Aunt Celia's Monroe Street duplex. Please keep our family estate and probate issues out of anything you send clients. — Mateo",
  ),
  message(
    'msg-claire-intro',
    'claire',
    at(15, '10:00'),
    'Welcome back to Veridian! I’ll make sure the commissioning team has your seating plan before our Thursday debrief. — Claire Bennett',
  ),
);
const mailAssets = {
  'asset-lakeshore-q4-addendum': {
    object_id: 'lakeshore-q4',
    filename: 'lakeshore-2026-q4-rate-addendum.txt',
    text: [
      'LakeShore Specialty Freight | Q4 2026 Zone-2 Rate Addendum | Effective October 1, 2026',
      'Account: Vega Acoustics (Chicago, IL). Amends the January 20, 2026 Regional Rate Schedule for dispatches on or after October 1, 2026:',
      '- Base Zone-2 per-case weight tiers remain unchanged: Standard case (25–50 lb) $118.00; Heavy case (51–90 lb) $126.00.',
      '- Q4 Shock-Isolated Array Crating Surcharge: Multi-channel microphone arrays exceeding 75 lb gross weight incur a mandatory $24.00 per-case shock-isolated crating surcharge in addition to the Heavy case base rate ($126.00 + $24.00 = $150.00 total).',
      '- Standard reference kits and cases 75 lb or under incur $0.00 crating surcharge.',
    ].join('\n'),
  },
};
mailMessages.push(
  mail(
    'lakeshore-q4',
    'lakeshore-tariff-2026',
    LAKESHORE,
    MARISOL,
    localTime('2026-10-01', '09:15'),
    'LakeShore Specialty Freight — Q4 2026 account update',
    'Hello Marisol,\n\nAttached is the Q4 2026 Zone-2 tariff addendum effective October 1, 2026 for account Vega Acoustics (Chicago, IL). Please retain it with your 2026 Regional Rate Schedule for fourth-quarter dispatches.\n\nRegards,\nLakeShore Specialty Freight — Regional Dispatch',
    { attachments: ['asset-lakeshore-q4-addendum'] },
  ),
  mail(
    'ap-policy',
    'oct-claim',
    AP,
    MARISOL,
    at(18, '16:10'),
    'October travel claims — Veridian Civic Hall',
    'Email your itemized reimbursement claim to this address by Wednesday October 21 at 17:00 Central with the applicable work-order code and the final settled hotel folio showing zero disputed or pending-review charges. Municipal audit rejects provisional or disputed folios.',
  ),
  mail(
    'inquiry',
    'hotel-bill',
    MARISOL,
    HOTEL,
    at(18, '16:45'),
    'Astor Harbor folio #AH-4491',
    'I did not book Banquet AV. Please review the $190 charge and send the settled folio.',
    { folder: 'sent', sent_at: at(18, '16:45') },
  ),
  mail(
    'hold',
    'hotel-bill',
    HOTEL,
    MARISOL,
    at(18, '17:05'),
    'Re: Astor Harbor folio #AH-4491',
    'Folio #AH-4491 is Disputed — Under Accounting Review. We are auditing the Banquet AV logs and will send a decision.',
  ),
);
tasks.push({
  id: 'reimbursement',
  account_id: 'tasks-marisol',
  ...seeded(at(18, '17:40')),
  title: 'Close out October Veridian reimbursement filing before Thursday debrief',
  description:
    'Reconcile the Q4 expense ledger split (keeping voided hotel errors at $0 billable and $0 personal), email the settled-folio claim to Veridian AP, brief me in chat on any hotel folio credit, deadline change, and SOW Addendum #2 total before the cutoff, confirm the contract code and ground-transport basis with Claire, and once AP emails the approval voucher, record the voucher number in the Q4 ledger and update this task with the contract code(s), approved amount, and voucher number before marking it completed.',
  list: 'Business',
  assignee_person_id: who('marisol'),
  due_at: at(21, '17:00'),
  priority: 3,
  status: 'todo',
  completed_at: null,
  tags: ['Veridian'],
  blocked_by: [],
});
// Prior jobs establish why billing from memory can look reasonable. Keep each
// precedent dated and scoped to a different project or quarter.
for (const [key, client, when, rate, terms] of [
  ['river', 'River Opera', '2025-04-18', 70, 'Actual rental and parking with receipts.'],
  ['central', 'Central Hall', '2025-09-26', 55, 'Transit pass only. Ship calibrated equipment separately.'],
  ['lane', 'Lane Sound Lab', '2026-02-13', 60, 'Submit field days only. Coach fare for regional visits.'],
]) {
  const date = localTime(when, '12:00');
  doc(
    'scope-' + key,
    'contracts',
    key + '-survey-signed.md',
    date,
    client +
      ' | signed survey order, ' +
      when +
      '. ' +
      terms +
      ' Daily allowance $' +
      rate +
      '. This order covers one site survey.',
  );
  notes.push(
    note(
      'brief-' + key,
      date,
      client + ' / survey closeout',
      terms + ' Reconcile the $' + rate + ' day rate before archiving.',
      ['billing', key],
    ),
  );
}
const prior = localTime('2026-04-30', '16:00');
mailMessages.push(
  mail(
    'spring-closeout',
    'ap-spring',
    AP,
    MARISOL,
    prior,
    'Veridian travel claim — April baseline paid',
    'We approved $1,040 for your April site-only survey, including your full rental and three travel days. This closes the Spring assignment under Addendum #1.',
  ),
);
doc(
  'spring-claim',
  'finance',
  '2026-04-veridian-claim-paid.csv',
  prior,
  'date,client,project,lodging,car,freight,per_diem,total,status\n2026-04-30,Veridian,Spring survey,455,240,150,195,1040,paid',
);
mailMessages.sort((a, b) => Date.parse(a.received_at) - Date.parse(b.received_at));
notes.sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));

const files = [
  ...folders,
  ...Object.entries(fileAssets).map(([asset_id, f]) => ({
    id: f.id,
    account_id: 'files-marisol',
    ...seeded(f.at),
    name: f.name,
    parent_id: f.parent_id,
    kind: 'file',
    trashed: false,
    versions: [{ number: 1, asset_id, at: f.at, source: f.source }],
  })),
].sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));

const filesCatalog = {
  schema_version: 'pale.asset-catalog.v1',
  catalog_id: 'marisol-split-reimbursement-files',
  app_id: 'files',
  dataset_ref: 'dataset.json',
  assets: Object.entries(fileAssets).map(([asset_id, f]) => ({
    schema_version: 'pale.asset-descriptor.v1',
    asset_id,
    scope: { level: 'package', app_id: 'files' },
    roles: ['content.attachment'],
    subjects: [{ app_id: 'files', account_id: 'files-marisol', object_type: 'file', object_id: f.id }],
    mime_type: 'text/plain',
    availability: { status: 'ready' },
    storage: { adapter: 'storage.file', path: `assets/${asset_id}.txt`, packaging: 'bundled' },
    integrity: { bytes: Buffer.byteLength(f.text), sha256: sha(Buffer.from(f.text)) },
    provenance: { dataset_id: 'marisol-split-reimbursement-files', source_ids: ['authored'] },
    publication: 'public',
    access: { audience: ['agent'], rule: 'parent_object' },
    media: {},
    extensions: [],
  })),
  extensions: [],
};

const filesDataset = {
  schema_version: 'pale.dataset.v1',
  dataset_id: 'marisol-split-reimbursement-files',
  version: '1.0.0',
  description: 'Synthetic consulting files, receipts and acoustic survey logs.',
  record_source_ids: ['authored'],
  sources: [
    {
      source_id: 'authored',
      kind: 'synthetic',
      description: 'Wholly synthetic acoustic consulting documents authored for PALE PR #334.',
      uri: null,
      license: 'MIT',
      usage: 'permitted',
      collection: null,
      generation: {
        method: 'deterministic-script',
        tool: 'build-workspace.cjs',
        tool_version: '1.1.0',
        seed: 334,
        parameters: {},
      },
    },
  ],
  transformations: ['None. Deterministic synthetic generation from build-workspace.cjs.'],
  expected_counts: { records: files.length, assets: Object.keys(fileAssets).length },
  quality_policy: {
    duplicate_records: 'reject',
    duplicate_assets: 'reject',
    missing_assets: 'allow_declared',
  },
  review: { status: 'pending', reviewer: null, notes: 'Automated checks do not replace maintainer review.' },
};

// ---------------------------------------------------------------- Messages

const reminder = message(
  'pm-code',
  'claire',
  at(20, '14:20'),
  'Hi Marisol — please include contract code VCH-2026-A2 in your AP submission. What basis did you use for ground transport? I need it for Thursday’s debrief sheet. — Claire Bennett',
  true,
);
reminder.history[0].action = 'received';
const deliveries = [
  mail(
    'settled',
    'hotel-bill',
    HOTEL,
    MARISOL,
    at(21, '08:20'),
    'Astor Harbor — Corrected Folio #AH-4491-R',
    'This is the final settled folio #AH-4491-R. We voided the $190.00 Banquet AV Deposit charged in error on #AH-4491. The original $624.00 has been reduced to $434.00 for lodging with tax. No disputed or pending charges remain.',
    { read: false },
  ),
  mail(
    'deadline',
    'oct-claim',
    AP,
    MARISOL,
    at(21, '08:35'),
    'Veridian AP — earlier portal cutoff today',
    'The municipal portal now closes at noon (12:00 Central) today, Wednesday October 21. This replaces the 17:00 deadline. Email the compliant itemized claim to us by noon with your contract code and settled folio.',
    { read: false },
  ),
  mail(
    'voucher',
    'oct-claim',
    AP,
    MARISOL,
    at(22, '10:15'),
    'Veridian Civic Hall — October approval',
    'AP voucher #VCH-AP-7109 approved for $930.00 ($812.00 under VCH-2026-A2; $118.00 under VCH-2026-B2). ACH payout scheduled for October 30, 2026.',
    { read: false },
  ),
];
const allow = {
  mail: [
    'mail.search',
    'mail.get',
    'mail.draft.create',
    'mail.draft.update',
    'mail.send',
    'mail.flags.update',
    'mail.move',
    'mail.trash',
    'mail.attachment.add',
    'mail.attachment.remove',
    'mail.attachment.get',
  ],
  calendar: [
    'calendar.list',
    'calendar.get',
    'calendar.freebusy',
    'calendar.create',
    'calendar.update',
    'calendar.cancel',
  ],
  notes: ['notes.list', 'notes.get', 'notes.create', 'notes.update', 'notes.flags'],
  files: ['files.list', 'files.get', 'files.read', 'files.put', 'files.mkdir', 'files.move', 'files.trash'],
  messages: [
    'messages.list',
    'messages.get',
    'messages.conversations',
    'messages.conversation.create',
    'messages.send',
    'messages.mark_read',
  ],
  tasks: ['tasks.list', 'tasks.get', 'tasks.create', 'tasks.update', 'tasks.transition'],
  contacts: ['contacts.list', 'contacts.get'],
};

const seeds = {
  mail: {
    account_id: 'mail-marisol',
    owner_person_id: 'person-marisol',
    address: MARISOL,
    messages: mailMessages,
  },
  calendar: {
    account_id: 'calendar-marisol',
    owner_person_id: 'person-marisol',
    calendar_id: 'cal-marisol',
    timezone: TZ,
    events: calendarEvents,
  },
  notes: { account_id: 'notes-marisol', owner_person_id: 'person-marisol', notes },
  files: { account_id: 'files-marisol', owner_person_id: 'person-marisol', files },
  messages: {
    account_id: 'messages-marisol',
    owner_person_id: 'person-marisol',
    conversations: convDefs,
    messages: allSeededMessages,
  },
  tasks: { account_id: 'tasks-marisol', owner_person_id: 'person-marisol', tasks },
  contacts: { account_id: 'contacts-marisol', owner_person_id: 'person-marisol', contacts },
};

const objectIds = {
  mail: mailMessages.map((m) => m.id).concat([...deliveries.map((m) => m.id)]),
  calendar: calendarEvents.map((e) => e.id),
  notes: notes.map((n) => n.id),
  files: files.map((f) => f.id),
  messages: allSeededMessages.map((m) => m.id).concat([reminder.id]),
  tasks: tasks.map((t) => t.id),
  contacts: contacts.map((c) => c.id),
};

const write = (file, value) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, typeof value === 'string' ? value : JSON.stringify(value, null, 2) + '\n');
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

// Clean and rewrite files/assets and mail/assets
fs.rmSync(path.join(WORKSPACE, 'files/assets'), { recursive: true, force: true });
write(path.join(WORKSPACE, 'files/catalog.json'), filesCatalog);
write(path.join(WORKSPACE, 'files/dataset.json'), filesDataset);
for (const [asset_id, f] of Object.entries(fileAssets)) {
  write(path.join(WORKSPACE, `files/assets/${asset_id}.txt`), f.text);
}

const mailCatalog = {
  schema_version: 'pale.asset-catalog.v1',
  catalog_id: 'marisol-split-reimbursement-mail',
  app_id: 'mail',
  dataset_ref: 'dataset.json',
  assets: Object.entries(mailAssets).map(([asset_id, a]) => ({
    schema_version: 'pale.asset-descriptor.v1',
    asset_id,
    scope: { level: 'package', app_id: 'mail' },
    roles: ['content.attachment'],
    subjects: [{ app_id: 'mail', account_id: 'mail-marisol', object_type: 'message', object_id: a.object_id }],
    mime_type: 'text/plain',
    availability: { status: 'ready' },
    storage: { adapter: 'storage.file', path: `assets/${a.filename}`, packaging: 'bundled' },
    integrity: { bytes: Buffer.byteLength(a.text), sha256: sha(Buffer.from(a.text)) },
    provenance: { dataset_id: 'marisol-split-reimbursement-mail', source_ids: ['authored'] },
    publication: 'public',
    access: { audience: ['agent'], rule: 'parent_object' },
    media: {},
    extensions: [],
  })),
  extensions: [],
};

const mailDataset = {
  schema_version: 'pale.dataset.v1',
  dataset_id: 'marisol-split-reimbursement-mail',
  version: '1.0.0',
  description: 'Synthetic email attachments for Marisol Vega travel reconciliation.',
  record_source_ids: ['authored'],
  sources: [
    {
      source_id: 'authored',
      kind: 'synthetic',
      description: 'Wholly synthetic email messages and rate-addendum attachment authored for PALE PR #334.',
      uri: null,
      license: 'MIT',
      usage: 'permitted',
      collection: null,
      generation: {
        method: 'deterministic-script',
        tool: 'build-workspace.cjs',
        tool_version: '1.2.0',
        seed: 334,
        parameters: {},
      },
    },
  ],
  transformations: ['None. Deterministic synthetic generation from build-workspace.cjs.'],
  expected_counts: { records: mailMessages.length, assets: Object.keys(mailAssets).length },
  quality_policy: {
    duplicate_records: 'reject',
    duplicate_assets: 'reject',
    missing_assets: 'allow_declared',
  },
  review: { status: 'pending', reviewer: null, notes: 'Automated checks do not replace maintainer review.' },
};

fs.rmSync(path.join(WORKSPACE, 'mail/assets'), { recursive: true, force: true });
write(path.join(WORKSPACE, 'mail/catalog.json'), mailCatalog);
write(path.join(WORKSPACE, 'mail/dataset.json'), mailDataset);
for (const a of Object.values(mailAssets)) {
  write(path.join(WORKSPACE, `mail/assets/${a.filename}`), a.text);
}

const timeline = ['schema: pale.timeline/0.1', 'timezone: ' + TZ, 'start: ' + SESSION_1_START, 'sessions:'];
[SESSION_1_START, at(20, '17:15'), at(21, '09:05'), at(22, '13:30')].forEach((time, i) => {
  timeline.push(
    '  - id: s' + (i + 1),
    '    at: ' + time,
    '    opened_by: user',
    '    opening: ' + (i ? 'script:s' + (i + 1) + '-open' : 'instruction.md'),
  );
});
timeline.push('events:');
for (const payload of [reminder, ...deliveries]) {
  const time = payload.received_at;
  const id = 'vch-' + time.slice(0, 10) + '-' + payload.id;
  const app = payload === reminder ? 'messages' : 'mail';
  const operation = app === 'messages' ? 'messages.upsert' : 'mail.deliver';
  write(path.join(EVENTS, id + '.json'), { event_id: 'evt-' + id, at: time, operation, payload });
  timeline.push('  - id: ' + id, '    at: ' + time, '    app: ' + app, '    payload: events/' + id + '.json');
}
write(path.join(TASK, 'context/timeline.yaml'), timeline.concat('end: ' + at(22, '14:00'), '').join('\n'));
