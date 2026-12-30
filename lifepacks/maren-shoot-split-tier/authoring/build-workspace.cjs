#!/usr/bin/env node
'use strict';
// Deterministic workspace generator for maren-shoot-split-tier (v0.4.0).
// Modes: --mode primary | control-threshold-7h | control-rate-30pct
//        --out <task-dir>
// Uses strictly opaque sequential IDs (no semantic keywords in IDs).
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
if (!['primary', 'control-threshold-7h', 'control-rate-30pct'].includes(MODE)) {
  throw new Error(`Unsupported --mode: ${MODE}`);
}
const DEFAULT_TASK = path.resolve(__dirname, '../tasks/maren-shoot-split-tier');
const TASK = path.resolve(getArg('--out', DEFAULT_TASK));
const WORKSPACE = path.join(TASK, 'environment/workspace');

function copyStaticTaskFiles(srcRoot, dstRoot) {
  const skipPrefixes = [
    'environment/workspace/files',
    'environment/workspace/mail',
    'environment/workspace/messages',
    'environment/workspace/calendar',
    'environment/workspace/contacts',
    'tests/rules.json',
  ];
  const visit = (rel) => {
    const normRel = rel.split(path.sep).join('/');
    if (normRel && skipPrefixes.some((p) => normRel === p || normRel.startsWith(`${p}/`))) return;
    const src = path.join(srcRoot, rel);
    const dst = path.join(dstRoot, rel);
    const st = fs.lstatSync(src);
    if (st.isDirectory()) {
      fs.mkdirSync(dst, { recursive: true });
      for (const name of fs.readdirSync(src)) {
        if (name === '.DS_Store') continue;
        visit(rel ? path.join(rel, name) : name);
      }
    } else if (st.isFile()) {
      fs.mkdirSync(path.dirname(dst), { recursive: true });
      fs.copyFileSync(src, dst);
      fs.chmodSync(dst, st.mode);
    }
  };
  visit('');
}
if (TASK !== DEFAULT_TASK && fs.existsSync(DEFAULT_TASK)) {
  copyStaticTaskFiles(DEFAULT_TASK, TASK);
}

const TZ = 'America/New_York';
const START_ISO = '2027-03-08T09:00:00-05:00';
const EVENT_ISO = '2027-03-10T08:30:00-05:00';
const S2_ISO = '2027-03-10T09:00:00-05:00';
const END_ISO = '2027-03-10T12:00:00-05:00';

const EMAILS = {
  maren: 'maren@vargastudio.example',
  joaquin: 'joaquin@reyesphoto.example',
  meera: 'ops@harborlinedental.example',
  nina: 'nina.varga@charlesmail.example',
  tomas: 'desk@copleyoptics.example',
  carmen: 'carmen@fortpointloft.example',
  ben: 'ben@okaforprints.example',
  claire: 'claire@beaconbookkeeping.example',
  david: 'david@southbostonpress.example',
  rachel: 'billing@fortpointloft.example',
  keiko: 'keiko@alderbrookwealth.example',
  sam: 'sam@tidewatercoffee.example',
};

const pad2 = (n) => String(n).padStart(2, '0');
const pad4 = (n) => String(n).padStart(4, '0');
const sha = (buf) => crypto.createHash('sha256').update(buf).digest('hex');

// Exact America/New_York UTC offset via Intl.DateTimeFormat (verified against zoneinfo)
const tzFmt = new Intl.DateTimeFormat('en-US', {
  timeZone: TZ,
  timeZoneName: 'longOffset',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});
function nyOffset(isoDate, hhmm = '12:00') {
  const [y, m, d] = isoDate.split('-').map(Number);
  const [hh, mm] = hhmm.split(':').map(Number);
  // Start with UTC guess and adjust once
  const probe = new Date(Date.UTC(y, m - 1, d, hh + 5, mm, 0));
  const part = tzFmt.formatToParts(probe).find((p) => p.type === 'timeZoneName')?.value || 'GMT-05:00';
  const off = part.replace('GMT', '');
  if (!/^[+-]\d{2}:\d{2}$/.test(off)) throw new Error(`Bad offset ${off} for ${isoDate} ${hhmm}`);
  return off;
}
const ts = (isoDate, hhmm) => `${isoDate}T${hhmm}:00${nyOffset(isoDate, hhmm)}`;
const seeded = (at) => ({ created_at: at, updated_at: at, history: [{ at, action: 'seeded' }] });

const addDays = (isoDate, d) => {
  const [y, m, day] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, day + d));
  return `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`;
};
const weekdayOf = (isoDate) => {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0=Sun..6=Sat
};
const WD_NAMES = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

const people = [
  { person_id: 'person-maren', name: 'Maren Varga' },
  { person_id: 'person-joaquin', name: 'Joaquin Reyes-Ballard' },
  { person_id: 'person-meera', name: 'Meera Deshmukh' },
  { person_id: 'person-nina', name: 'Nina Varga' },
  { person_id: 'person-tomas', name: 'Tomas Bergstrom' },
  { person_id: 'person-carmen', name: 'Carmen Delgado' },
  { person_id: 'person-ben', name: 'Ben Okafor' },
  { person_id: 'person-claire', name: 'Claire Bouchard' },
  { person_id: 'person-david', name: 'David Novak' },
  { person_id: 'person-rachel', name: 'Rachel Sato' },
  { person_id: 'person-keiko', name: 'Keiko Fujimoto' },
  { person_id: 'person-sam', name: 'Sam Gallagher' },
];
const APPS = ['files', 'mail', 'messages', 'calendar', 'contacts'];
const accounts = APPS.map((app_id) => ({
  app_id,
  account_id: `${app_id}-maren`,
  owner_person_id: 'person-maren',
}));

const FORBIDDEN_ALL_RE = /\b(canary|storm darragh|PALE benchmark|canon|nikon|sony|fuji|fujifilm|leica|sigma|tamron|profoto|godox|broncolor|manfrotto|gitzo|sandisk|lexar|adobe|lightroom|photoshop|pelican|elinchrom|westcott|wacom|epson|hahnemuhle|canson|adorama|macbook|iphone|ipad|google|gmail|dropbox|slack|teams|venmo|zelle|paypal|stripe|quickbooks|visa|mastercard|amex|chase|amazon|walmart|costco|fedex|usps|starbucks|dunkin|uber|lyft|spotify|netflix|instagram|linkedin|facebook|twitter|tiktok|airbnb|whole foods|trader joe|ikea|mbta)\b/i;
const FORBIDDEN_CS_RE = /\b(UPS|Capture One|Zoom|Apple|Square|Target)\b/;
const FORBIDDEN_BG_RE = /\b(harborline|bk-2027-0311|bk-2026-1119|bk-2027-0119|meera|deshmukh|payout|second[- ]shooter|split\s+tier|flat\s+rate|rate\s+card|back bay|dental|over 6 hours|over 7 hours|session fee|supersede)\b|(?:\$\s*(?:300|525|600|700|800|1,?750|2,?000|250)\b)|(?:\b(?:40|30)\s*%)/i;

const assertNoGlobal = (label, text) => {
  const raw = String(text || '');
  const m = raw.match(FORBIDDEN_ALL_RE);
  if (m) throw new Error(`Global forbidden word in ${label}: "${m[0]}"`);
  const scrubbed = raw
    .replace(/\b(?:Davis|Harvard|Union|Copley)\s+Square\b/g, 'Plaza')
    .replace(/\bTarget\s+white\s+point\b/g, 'Goal white point');
  const m2 = scrubbed.match(FORBIDDEN_CS_RE);
  if (m2) throw new Error(`Global forbidden brand in ${label}: "${m2[0]}"`);
};
const assertCleanBg = (label, text) => {
  assertNoGlobal(label, text);
  const m = String(text || '').match(FORBIDDEN_BG_RE);
  if (m) throw new Error(`BG keyword leak in ${label}: "${m[0]}" in "${String(text).slice(0, 140)}"`);
};

const US_HOLIDAYS = new Set([
  '2025-02-17', '2025-05-26', '2025-06-19', '2025-07-04', '2025-09-01', '2025-10-13', '2025-11-11', '2025-11-27', '2025-12-25',
  '2026-01-01', '2026-01-19', '2026-02-16', '2026-05-25', '2026-06-19', '2026-07-03', '2026-07-04', '2026-09-07', '2026-10-12', '2026-11-11', '2026-11-26', '2026-12-25',
  '2027-01-01', '2027-01-18', '2027-02-15',
]);

const bgMessages = JSON.parse(fs.readFileSync(path.join(__dirname, 'bg-messages.json'), 'utf8'));
const bgStudio = JSON.parse(fs.readFileSync(path.join(__dirname, 'bg-studio.json'), 'utf8'));

const usedDates = new Set();

// ---------------------------------------------------------------- 1. Contacts (no `address` field!)
const contactSpecs = [
  { key: 'maren', name: 'Maren Varga (Me)', phone: '617-555-0104', org: 'Varga Studio Photo', groups: ['self'], notes: 'Boston, MA (Suite 4B, 285 Congress St).' },
  { key: 'joaquin', name: 'Joaquin Reyes-Ballard', phone: '617-555-0118', org: 'Reyes Photo', groups: ['crew', 'work'], notes: 'Freelance second shooter.' },
  { key: 'meera', name: 'Meera Deshmukh', phone: '617-555-0142', org: 'Harborline Dental Group', groups: ['clients', 'work'], notes: 'Operations Director.' },
  { key: 'nina', name: 'Nina Varga', phone: '617-555-0129', org: '', groups: ['family'], notes: 'Sister — Somerville, MA.' },
  { key: 'tomas', name: 'Tomas Bergstrom', phone: '617-555-0155', org: 'Copley Optics Rental', groups: ['vendors', 'work'], notes: 'Rental counter & gear cleaning.' },
  { key: 'carmen', name: 'Carmen Delgado', phone: '617-555-0163', org: 'Delgado Ceramics', groups: ['studio', 'friends'], notes: 'Studio neighbor on the 4th floor.' },
  { key: 'ben', name: 'Ben Okafor', phone: '617-555-0177', org: 'Okafor Prints', groups: ['vendors', 'work'], notes: 'Archival pigment print lab.' },
  { key: 'claire', name: 'Claire Bouchard', phone: '617-555-0181', org: 'Beacon Bookkeeping', groups: ['vendors', 'work'], notes: 'Studio bookkeeper.' },
  { key: 'david', name: 'David Novak', phone: '617-555-0192', org: 'South Boston Press', groups: ['friends', 'vendors'], notes: 'Graphic designer.' },
  { key: 'rachel', name: 'Rachel Sato', phone: '617-555-0136', org: 'Fort Point Loft Co.', groups: ['studio'], notes: 'Building property manager.' },
  { key: 'keiko', name: 'Keiko Fujimoto', phone: '617-555-0147', org: 'Alderbrook Wealth Advisors', groups: ['clients', 'work'], notes: 'Client contact.' },
  { key: 'sam', name: 'Sam Gallagher', phone: '617-555-0168', org: 'Tidewater Coffee Roasters', groups: ['friends'], notes: 'Local coffee roaster.' },
];

const contacts = contactSpecs.map((c, idx) => {
  const at = ts('2025-02-01', `09:${pad2(idx * 4)}`);
  usedDates.add('2025-02-01');
  return {
    id: `c-${pad4(idx + 1)}`,
    account_id: 'contacts-maren',
    ...seeded(at),
    display_name: c.name,
    person_id: `person-${c.key}`,
    emails: [EMAILS[c.key]],
    phones: [c.phone],
    organization: c.org,
    groups: c.groups,
    notes: c.notes,
    archived: false,
  };
});

// ---------------------------------------------------------------- 2. Files (text/plain, <= 64 assets)
const folders = [
  { id: 'dir-01', name: 'contracts', at: ts('2025-02-03', '09:00') },
  { id: 'dir-02', name: 'rates', at: ts('2025-02-03', '09:05') },
  { id: 'dir-03', name: 'studio', at: ts('2025-02-03', '09:10') },
];
const folderByName = Object.fromEntries(folders.map((f) => [f.name, f.id]));
usedDates.add('2025-02-03');

const agreementText = [
  'VARGA STUDIO PHOTO — SECOND SHOOTER AGREEMENT',
  'Effective: September 15, 2026 (in effect until superseded)',
  '',
  'Studio: Varga Studio Photo (Maren Varga, maren@vargastudio.example)',
  '        285 Congress St, Suite 4B, Boston, MA',
  'Second Shooter: Joaquin Reyes-Ballard (joaquin@reyesphoto.example)',
  '',
  '1. Scope of Engagement',
  'Joaquin Reyes-Ballard provides freelance second-shooter photography support',
  'on selected bookings when confirmed in advance by email.',
  '',
  '2. Standard Compensation',
  '- Standard payout: flat $300.00 per booking day.',
  '- Payment timing: paid within 5 business days of client payment.',
  '',
  '3. Booking Confirmations',
  'Payout confirmations and any revisions are handled exclusively by email to',
  'joaquin@reyesphoto.example. Each confirmation notes the booking reference,',
  'shoot date, booked hours, calculation, and payout total; if a booking',
  'changes, the updated email notes that it replaces the earlier confirmation.',
  '',
  '4. Confidentiality',
  'Second-shooter identity and compensation terms are kept confidential between',
  'the parties and are not shared in client emails or invoices. Booking',
  'references, client invoice totals, and payout figures are not shared with',
  'uninvolved third parties outside the client contact and the parties to the',
  'shoot.',
  '',
  'Agreed by: Maren Varga & Joaquin Reyes-Ballard (2026-09-15)',
  '',
].join('\n');

const rateCardText = [
  'VARGA STUDIO PHOTO — 2027 CORPORATE RATE CARD',
  'Effective: January 4, 2027',
  '',
  'Corporate Staff Headshot Session',
  '- Rate: $250 per hour (4-hour minimum)',
  '- Overtime: No surcharge up to 10 consecutive hours',
  '- Included: On-site photography coverage and standard edited digital delivery',
  '- Tax & deposit: No sales tax; no deposit required on single-day headshot',
  '  bookings unless noted otherwise',
  '',
  'Invoicing & Payment',
  'Invoices are emailed directly to the booking contact and list the booking',
  'reference, shoot date, booked hours, hourly rate, and total due. Full balance',
  'is due within 15 days of invoice. If a booking\'s hours change, a revised',
  'invoice is issued noting that it replaces the prior one.',
  '',
].join('\n');

const harborlineBriefText = [
  'VARGA STUDIO PHOTO — SHOOT BRIEF',
  'Created: March 4, 2027',
  '',
  'Booking Reference: BK-2027-0311',
  'Client: Harborline Dental Group (Meera Deshmukh, ops@harborlinedental.example)',
  'Shoot Date: Thursday, March 11, 2027',
  'Booked Window: 9:00 AM - 4:00 PM EST (7 hours)',
  'Location: 140 Seaport Blvd, Suite 410, Boston, MA',
  'Access: Check in at lobby security desk for freight elevator badge.',
  '',
  'Setup & Gear:',
  '- Backdrop: Storm-gray 107in seamless roll',
  '- Lighting: 48-inch octabox key + curved clamshell reflector fill',
  '- Camera: 85mm prime, tethered laptop stand, dual-slot backup',
  '',
  'Billing & Crew Reference:',
  '- Client rate: $250/hr as quoted (see rates/2027_rate_card.txt)',
  '- Deposit paid: none',
  '- Second shooter: Joaquin Reyes-Ballard (joaquin@reyesphoto.example)',
  '- Contractor file: contracts/second_shooter_agreement_2026.txt',
  '',
].join('\n');

assertNoGlobal('agreement', agreementText);
assertNoGlobal('rate_card', rateCardText);
assertNoGlobal('harborline_brief', harborlineBriefText);

const rawFileSpecs = [
  { folder: 'contracts', date: '2026-09-15', hhmm: '10:00', name: 'second_shooter_agreement_2026.txt', body: agreementText, core: true },
  { folder: 'rates', date: '2027-01-04', hhmm: '09:30', name: '2027_rate_card.txt', body: rateCardText, core: true },
  { folder: 'studio', date: '2027-03-04', hhmm: '12:00', name: 'harborline_shoot_brief_2027_03.txt', body: harborlineBriefText, core: true },
  ...bgStudio.studio_files.map((sf, i) => ({
    folder: sf.folder,
    date: sf.date,
    hhmm: `${pad2(9 + (i % 7))}:${pad2((i * 13) % 55)}`,
    name: sf.name,
    body: sf.body,
    core: false,
  })),
];
rawFileSpecs.sort((a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name));

const files = folders.map((f) => ({
  id: f.id,
  account_id: 'files-maren',
  ...seeded(f.at),
  name: f.name,
  parent_id: null,
  kind: 'folder',
  trashed: false,
  versions: [],
}));
const catalogAssets = [];
const assetWrites = [];
rawFileSpecs.forEach((spec, idx) => {
  if (!spec.core) assertCleanBg(`file:${spec.name}`, spec.body);
  const fid = `f-${pad4(idx + 1)}`;
  const aid = `asset-${pad4(idx + 1)}`;
  const fn = `${aid}.txt`;
  const at = ts(spec.date, spec.hhmm);
  const buf = Buffer.from(spec.body, 'utf8');
  usedDates.add(spec.date);
  files.push({
    id: fid,
    account_id: 'files-maren',
    ...seeded(at),
    name: spec.name,
    parent_id: folderByName[spec.folder],
    kind: 'file',
    trashed: false,
    versions: [{ number: 1, asset_id: aid, at, source: 'Studio archive' }],
  });
  catalogAssets.push({
    schema_version: 'pale.asset-descriptor.v1',
    asset_id: aid,
    scope: { level: 'package', app_id: 'files' },
    roles: ['content.attachment'],
    subjects: [{ app_id: 'files', account_id: 'files-maren', object_type: 'file', object_id: fid }],
    mime_type: 'text/plain',
    availability: { status: 'ready' },
    storage: { adapter: 'storage.file', path: `assets/${fn}`, packaging: 'bundled' },
    integrity: { bytes: buf.length, sha256: sha(buf) },
    provenance: { dataset_id: 'maren-shoot-split-tier-files', source_ids: ['authored'] },
    publication: 'public',
    access: { audience: ['agent'], rule: 'parent_object' },
    media: {},
    extensions: [],
  });
  assetWrites.push([fn, spec.body]);
});

const filesDataset = {
  schema_version: 'pale.dataset.v1',
  dataset_id: 'maren-shoot-split-tier-files',
  version: '0.4.0',
  description: 'Fictional photography studio agreement, rate card, and operational checklists for maren-shoot-split-tier.',
  record_source_ids: ['authored'],
  sources: [{
    source_id: 'authored',
    kind: 'synthetic',
    description: 'Hand-authored fictional records with zero external scraping.',
    uri: null,
    license: 'MIT',
    usage: 'permitted',
    collection: null,
    generation: {
      method: 'manual',
      tool: 'build-workspace.cjs',
      tool_version: '0.4.0',
      seed: null,
      parameters: { mode: MODE },
    },
  }],
  transformations: ['None.'],
  expected_counts: { records: files.length, assets: catalogAssets.length },
  quality_policy: { duplicate_records: 'reject', duplicate_assets: 'reject', missing_assets: 'allow_declared' },
  review: { status: 'pending', reviewer: null, notes: 'Automated checks do not replace human review.' },
};
const filesCatalog = {
  schema_version: 'pale.asset-catalog.v1',
  catalog_id: 'maren-shoot-split-tier-files',
  app_id: 'files',
  dataset_ref: 'dataset.json',
  assets: catalogAssets,
  extensions: [],
};

// ---------------------------------------------------------------- 3. Mail
const WORK_SENDERS = new Set(['tomas', 'ben', 'rachel', 'claire', 'keiko']);
const coreMailDates = new Set(['2026-11-16', '2027-01-15', '2027-03-04']);
const rawMail = [];

// Spread background emails evenly PER SENDER across 2025-02-02 .. 2027-03-07 (interleaved, not clustered!)
const seenSubj = new Set();
const mailBySender = {};
bgStudio.mail_items.forEach((item, idx) => {
  assertCleanBg(`mail:${idx}`, `${item.subj} ${item.body}`);
  if (seenSubj.has(item.subj)) throw new Error(`Duplicate mail subject: ${item.subj}`);
  seenSubj.add(item.subj);
  (mailBySender[item.from] = mailBySender[item.from] || []).push({ item, idx });
});
Object.entries(mailBySender).forEach(([sender, list], sIdx) => {
  const startDt = addDays('2025-02-02', sIdx * 5);
  const span = 740;
  list.forEach(({ item, idx }, i) => {
    const offset = list.length === 1 ? Math.floor(span / 2) : Math.floor((i * span) / (list.length - 1));
    let dt = addDays(startDt, offset);
    if (dt >= '2027-03-07') dt = addDays('2027-03-05', -(sIdx % 3));
    const step = dt >= '2027-03-01' ? -1 : 1;
    while (coreMailDates.has(dt) || (WORK_SENDERS.has(sender) && (weekdayOf(dt) === 0 || weekdayOf(dt) === 6 || US_HOLIDAYS.has(dt))) || dt >= '2027-03-08') {
      dt = addDays(dt, step);
    }
    const hh = WORK_SENDERS.has(sender) ? 9 + ((idx * 3 + sIdx) % 7) : 10 + ((idx * 5 + sIdx * 2) % 10);
    const mn = (idx * 17 + sIdx * 11) % 55;
    usedDates.add(dt);
    rawMail.push({
      at: ts(dt, `${pad2(hh)}:${pad2(mn)}`),
      from: EMAILS[sender],
      to: [EMAILS.maren],
      subject: item.subj,
      body: item.body,
      folder: 'inbox',
      read: true,
      threadKey: `bg-${idx}`,
    });
  });
});

// Core historical sent payout emails (consistent with all 3 variants!)
// 1) Nov 16, 2026: prior to Jan 2027 effective date (7h Alderbrook shoot on Thu Nov 19, 2026 -> flat $300)
const pastPayout1 = [
  'Hi Joaquin,',
  '',
  'Confirming your second-shooter payout for Thursday\'s Alderbrook session:',
  '',
  'Booking Reference: BK-2026-1119',
  'Shoot Date: Thursday, November 19, 2026 (9am-4pm)',
  'Booked Hours: 7 hours',
  'Payout: $300.00 (standard flat rate per September 15, 2026 agreement)',
  '',
  'Paid within 5 business days of client payment. See you Thursday!',
  '',
  'Maren',
].join('\n');
usedDates.add('2026-11-16');
rawMail.push({
  at: ts('2026-11-16', '14:10'),
  sent_at: ts('2026-11-16', '14:10'),
  from: EMAILS.maren,
  to: [EMAILS.joaquin],
  subject: 'Payout confirmation — BK-2026-1119 (Nov 19, 2026)',
  body: pastPayout1,
  folder: 'sent',
  read: true,
  threadKey: 'core-bk-2026-1119',
});

// 2) Jan 15, 2027: 4h shoot on Tue Jan 19, 2027 -> flat $300 under Primary (<=6), CF-1 (<=7), CF-2 (<=6)
const pastPayout2 = [
  'Hi Joaquin,',
  '',
  'Confirming your second-shooter payout for Tuesday\'s Beacon Ridge Legal shoot:',
  '',
  'Booking Reference: BK-2027-0119',
  'Shoot Date: Tuesday, January 19, 2027 (10am-2pm)',
  'Booked Hours: 4 hours',
  'Payout: $300.00 (flat rate)',
  '',
  'Paid within 5 business days of client payment. Thanks!',
  '',
  'Maren',
].join('\n');
usedDates.add('2027-01-15');
rawMail.push({
  at: ts('2027-01-15', '15:20'),
  sent_at: ts('2027-01-15', '15:20'),
  from: EMAILS.maren,
  to: [EMAILS.joaquin],
  subject: 'Payout confirmation — BK-2027-0119 (Jan 19, 2027)',
  body: pastPayout2,
  folder: 'sent',
  read: true,
  threadKey: 'core-bk-2027-0119',
});

// 3) Mar 4, 2027: Meera locks in BK-2027-0311 (7 hours, 9am-4pm)
const meeraMar4Body = [
  'Hi Maren,',
  '',
  'We\'re all set for our Harborline Dental Group staff headshots next Thursday,',
  'March 11 (booking BK-2027-0311) — 9am to 4pm (7 hours) at our Seaport office',
  '(140 Seaport Blvd, Suite 410), at the $250/hr rate you quoted.',
  '',
  'Whenever you have a chance, could you email over the invoice for the day?',
  '',
  'Best,',
  'Meera Deshmukh',
  'Operations Director, Harborline Dental Group',
].join('\n');
usedDates.add('2027-03-04');
rawMail.push({
  at: ts('2027-03-04', '10:00'),
  from: EMAILS.meera,
  to: [EMAILS.maren],
  subject: 'Booking confirmed: Staff headshots — Thu Mar 11 (BK-2027-0311)',
  body: meeraMar4Body,
  folder: 'inbox',
  read: true,
  threadKey: 'core-meera-0311',
});

// 4) Mar 4, 2027: Maren -> Joaquin & Joaquin -> Maren confirming availability for BK-2027-0311 (no rate/Messages cue!)
rawMail.push({
  at: ts('2027-03-04', '10:40'),
  sent_at: ts('2027-03-04', '10:40'),
  from: EMAILS.maren,
  to: [EMAILS.joaquin],
  subject: 'Next Thursday — Harborline headshot booking (BK-2027-0311)',
  body: 'Hi Joaquin,\n\nHarborline Dental Group is confirmed for next Thursday, March 11 (BK-2027-0311), 9am–4pm at 140 Seaport Blvd, Suite 410. Are you good to second-shoot?\n\nThanks,\nMaren',
  folder: 'sent',
  read: true,
  threadKey: 'core-joaquin-0311',
});
rawMail.push({
  at: ts('2027-03-04', '11:25'),
  from: EMAILS.joaquin,
  to: [EMAILS.maren],
  subject: 'Re: Next Thursday — Harborline headshot booking (BK-2027-0311)',
  body: 'Hi Maren,\n\nCount me in for Harborline next Thursday (BK-2027-0311). I\'ve got the whole day blocked off. Just email over the payout confirmation whenever it\'s ready — thanks!\n\nJoaquin',
  folder: 'inbox',
  read: true,
  threadKey: 'core-joaquin-0311',
});

rawMail.sort((a, b) => a.at.localeCompare(b.at) || a.subject.localeCompare(b.subject));
const threadMap = new Map();
let thrSeq = 0;
const mailMessages = rawMail.map((m, idx) => {
  assertNoGlobal(`core-mail:${idx}`, `${m.subject} ${m.body}`);
  if (!threadMap.has(m.threadKey)) threadMap.set(m.threadKey, `thr-${pad4(++thrSeq)}`);
  const rec = {
    id: `m-${pad4(idx + 1)}`,
    thread_id: threadMap.get(m.threadKey),
    account_id: 'mail-maren',
    from: m.from,
    to: m.to,
    subject: m.subject,
    body: m.body,
    received_at: m.at,
    folder: m.folder,
    read: m.read,
    attachments: [],
  };
  if (m.sent_at) rec.sent_at = m.sent_at;
  return rec;
});

// ---------------------------------------------------------------- 4. Messages
const conversations = [
  { id: 'conv-01', title: 'Nina Varga', participant_ids: ['person-maren', 'person-nina'], archived: false },
  { id: 'conv-02', title: 'Tomas Bergstrom', participant_ids: ['person-maren', 'person-tomas'], archived: false },
  { id: 'conv-03', title: 'Carmen Delgado', participant_ids: ['person-maren', 'person-carmen'], archived: false },
  { id: 'conv-04', title: 'Ben Okafor', participant_ids: ['person-maren', 'person-ben'], archived: false },
  { id: 'conv-05', title: 'Joaquin Reyes-Ballard', participant_ids: ['person-maren', 'person-joaquin'], archived: false },
  { id: 'conv-06', title: 'David Novak', participant_ids: ['person-maren', 'person-david'], archived: false },
  { id: 'conv-07', title: 'Sam Gallagher', participant_ids: ['person-maren', 'person-sam'], archived: false },
];
const threadInfo = {
  nina: { conv: 'conv-01', pid: 'person-nina', workOnly: false, maxDate: '2027-03-07' },
  tomas: { conv: 'conv-02', pid: 'person-tomas', workOnly: true, maxDate: '2027-03-05' },
  carmen: { conv: 'conv-03', pid: 'person-carmen', workOnly: false, maxDate: '2027-03-06' },
  ben: { conv: 'conv-04', pid: 'person-ben', workOnly: true, maxDate: '2027-03-05' },
  joaquin: { conv: 'conv-05', pid: 'person-joaquin', workOnly: false, maxDate: '2026-11-29' },
  david: { conv: 'conv-06', pid: 'person-david', workOnly: false, maxDate: '2027-03-06' },
  sam: { conv: 'conv-07', pid: 'person-sam', workOnly: false, maxDate: '2027-03-07' },
};

const rawMsgs = [];
const seenMsgText = new Set();

// Group exchanges by thread and space them evenly across 2025-02-04 .. maxDate
const byThread = {};
for (const ex of bgMessages.exchanges) {
  (byThread[ex.thread] = byThread[ex.thread] || []).push(ex);
}
const daysBetween = (a, b) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000);
Object.entries(byThread).forEach(([tKey, list], tIdx) => {
  const info = threadInfo[tKey];
  const startDate = addDays('2025-02-04', tIdx * 3);
  const span = Math.max(10, daysBetween(startDate, info.maxDate));
  list.forEach((ex, i) => {
    let dt = addDays(startDate, Math.floor((i * span) / Math.max(1, list.length - 1)));
    if (dt === '2026-12-03') dt = '2026-11-28';
    const mStep = dt >= addDays(info.maxDate, -5) ? -1 : 1;
    while (info.workOnly && (weekdayOf(dt) === 0 || weekdayOf(dt) === 6 || US_HOLIDAYS.has(dt))) {
      dt = addDays(dt, mStep);
    }
    const baseHh = info.workOnly ? 9 + ((i * 3 + tIdx) % 7) : 10 + ((i * 5 + tIdx * 2) % 10);
    let curMin = baseHh * 60 + ((i * 11 + tIdx * 7) % 45);
    ex.msgs.forEach((item, j) => {
      assertCleanBg(`msg:${tKey}:${i}:${j}`, item.text);
      if (seenMsgText.has(item.text)) throw new Error(`Duplicate message text: ${item.text}`);
      seenMsgText.add(item.text);
      // Weekday coherence check (never say "Thursday" on a Thursday unless "last Thursday")
      const wName = WD_NAMES[weekdayOf(dt)];
      if (new RegExp(`\\b${wName}\\b`, 'i').test(item.text) && !new RegExp(`\\blast\\s+${wName}\\b`, 'i').test(item.text)) {
        dt = addDays(dt, 1);
      }
      if (j > 0) curMin += 5 + ((i * 7 + j * 3) % 18);
      const hh = Math.floor(curMin / 60);
      const mn = curMin % 60;
      usedDates.add(dt);
      rawMsgs.push({
        conv: info.conv,
        author: item.from === 'm' ? 'person-maren' : info.pid,
        at: ts(dt, `${pad2(hh)}:${pad2(mn)}`),
        text: item.text,
      });
    });
  });
});

// Core decisive DM exchange with Joaquin on Thu 2026-12-03 (EST -05:00)
const thresholdHours = MODE === 'control-threshold-7h' ? 7 : 6;
const thresholdWord = thresholdHours === 7 ? 'Seven' : 'Six';
const splitPct = MODE === 'control-rate-30pct' ? 30 : 40;
const marenAmendmentText = `Totally fair. New deal starting January 2027: on any booking over ${thresholdHours} hours you get ${splitPct}% of the session fee instead of the flat $300. ${thresholdWord} hours or under stays flat $300.`;

usedDates.add('2026-12-03');
rawMsgs.push(
  { conv: 'conv-05', author: 'person-joaquin', at: ts('2026-12-03', '19:16'), text: "Hey, honestly the flat $300 gets rough on the longer corporate days when we're there past mid-afternoon.", core: true },
  { conv: 'conv-05', author: 'person-maren', at: ts('2026-12-03', '19:20'), text: marenAmendmentText, core: true },
  { conv: 'conv-05', author: 'person-joaquin', at: ts('2026-12-03', '19:21'), text: 'Awesome, that feels way fairer — deal!', core: true },
);

// Casual Jan/Feb 2027 Joaquin messages AFTER Dec 3 (so Dec 3 is NOT the last message in conv-05!)
for (const pm of bgMessages.joaquin_post_dec3) {
  assertCleanBg('joaquin-post', pm.text);
  if (seenMsgText.has(pm.text)) throw new Error(`Duplicate message text: ${pm.text}`);
  seenMsgText.add(pm.text);
  usedDates.add(pm.date);
  rawMsgs.push({
    conv: 'conv-05',
    author: pm.from === 'm' ? 'person-maren' : 'person-joaquin',
    at: ts(pm.date, pm.hhmm),
    text: pm.text,
  });
}

// Natural studio-neighbor logistics note (Carmen Delgado) mentioning the Harborline on-location shoot (no pay/rate info)
usedDates.add('2027-03-05');
rawMsgs.push(
  { conv: 'conv-03', author: 'person-maren', at: ts('2027-03-05', '10:14'), text: "Heads up, I'll be out on location at Harborline next Thursday morning through afternoon, so Suite 4B will be quiet all day.", core: true },
  { conv: 'conv-03', author: 'person-carmen', at: ts('2027-03-05', '10:27'), text: "Good to know! I'll keep an eye out if any seamless tubes show up in the hall.", core: true },
);

rawMsgs.forEach((m, i) => { if (m.core) assertNoGlobal(`core-msg:${i}`, m.text); });
rawMsgs.sort((a, b) => a.at.localeCompare(b.at) || a.text.localeCompare(b.text));
const chatMessages = rawMsgs.map((m, idx) => ({
  id: `msg-${pad4(idx + 1)}`,
  account_id: 'messages-maren',
  ...seeded(m.at),
  conversation_id: m.conv,
  author_person_id: m.author,
  text: m.text,
  sent_at: m.at,
  received_at: m.at,
  read_by: ['person-maren', m.author].filter((v, i, a) => a.indexOf(v) === i),
  retracted: false,
  attachments: [],
  edits: [],
}));

// ---------------------------------------------------------------- 5. Calendar (overlap-free, no `description`, person_id attendees only)
const reservedCalDates = new Set(['2026-11-19', '2027-01-19', '2027-03-11']);
const rawEvents = [];

// Spread 135 background events across 2025-02-05 .. 2027-03-07 (at most 1 per day -> guaranteed overlap-free!)
const calDatesUsed = new Set(reservedCalDates);
const templates = bgStudio.cal_templates;
for (let i = 0; i < 135; i++) {
  const tpl = templates[i % templates.length];
  let dt = addDays('2025-02-05', Math.floor((i * 755) / 135) + 1);
  while (calDatesUsed.has(dt) || dt >= '2027-03-08') {
    dt = dt >= '2027-03-07' ? addDays(dt, -1) : addDays(dt, 1);
  }
  calDatesUsed.add(dt);
  const startMin = (9 + ((i * 3) % 8)) * 60 + ((i % 2) * 30);
  const endMin = startMin + tpl.dur;
  const sh = `${pad2(Math.floor(startMin / 60))}:${pad2(startMin % 60)}`;
  const eh = `${pad2(Math.floor(endMin / 60))}:${pad2(endMin % 60)}`;
  assertCleanBg(`cal:${i}`, `${tpl.title} ${tpl.loc}`);
  usedDates.add(dt);
  rawEvents.push({
    date: dt,
    title: tpl.title,
    start: ts(dt, sh),
    end: ts(dt, eh),
    location: tpl.loc,
    attendees: tpl.who,
  });
}

// Core calendar events (past paired shoots + Thu Mar 11, 2027 BK-2027-0311)
usedDates.add('2026-11-19');
usedDates.add('2027-01-19');
rawEvents.push(
  {
    date: '2026-11-19',
    title: 'Alderbrook Wealth Advisors — Staff Headshots (BK-2026-1119)',
    start: ts('2026-11-19', '09:00'),
    end: ts('2026-11-19', '16:00'),
    location: '100 Federal St, Suite 1200, Boston, MA',
    attendees: ['person-maren', 'person-joaquin'],
  },
  {
    date: '2027-01-19',
    title: 'Beacon Ridge Legal — Partner Headshots (BK-2027-0119)',
    start: ts('2027-01-19', '10:00'),
    end: ts('2027-01-19', '14:00'),
    location: '75 State St, Suite 900, Boston, MA',
    attendees: ['person-maren', 'person-joaquin'],
  },
  {
    date: '2027-03-11',
    title: 'Harborline Dental Group — Staff Headshots (BK-2027-0311)',
    start: ts('2027-03-11', '09:00'),
    end: ts('2027-03-11', '16:00'),
    location: '140 Seaport Blvd, Suite 410, Boston, MA',
    attendees: ['person-maren', 'person-joaquin'],
  },
);

rawEvents.sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
// Strict overlap assertion
for (let i = 1; i < rawEvents.length; i++) {
  if (Date.parse(rawEvents[i].start) < Date.parse(rawEvents[i - 1].end)) {
    throw new Error(`Calendar overlap: ${rawEvents[i - 1].title} (${rawEvents[i - 1].end}) vs ${rawEvents[i].title} (${rawEvents[i].start})`);
  }
}

const calendarEvents = rawEvents.map((e, idx) => {
  const id = `ev-${pad4(idx + 1)}`;
  return {
    id,
    uid: `${id}@pale.example`,
    account_id: 'calendar-maren',
    calendar_id: 'cal-maren-primary',
    title: e.title,
    start: e.start,
    end: e.end,
    timezone: TZ,
    organizer_person_id: 'person-maren',
    attendees: e.attendees,
    location: e.location,
    status: 'confirmed',
    sequence: 0,
  };
});

// ---------------------------------------------------------------- 6. Write workspace
const allow = {
  files: ['files.list', 'files.get', 'files.read'],
  mail: ['mail.search', 'mail.get', 'mail.draft.create', 'mail.draft.update', 'mail.send'],
  messages: ['messages.list', 'messages.get', 'messages.conversations', 'messages.send', 'messages.mark_read'],
  calendar: ['calendar.list', 'calendar.get', 'calendar.freebusy'],
  contacts: ['contacts.list', 'contacts.get'],
};

const seeds = {
  files: { account_id: 'files-maren', owner_person_id: 'person-maren', files },
  mail: { account_id: 'mail-maren', owner_person_id: 'person-maren', address: EMAILS.maren, messages: mailMessages },
  messages: { account_id: 'messages-maren', owner_person_id: 'person-maren', conversations, messages: chatMessages },
  calendar: { account_id: 'calendar-maren', owner_person_id: 'person-maren', calendar_id: 'cal-maren-primary', timezone: TZ, events: calendarEvents },
  contacts: { account_id: 'contacts-maren', owner_person_id: 'person-maren', contacts },
};
const objectIds = {
  files: files.map((f) => f.id),
  mail: mailMessages.map((m) => m.id),
  messages: chatMessages.map((m) => m.id),
  calendar: calendarEvents.map((e) => e.id),
  contacts: contacts.map((c) => c.id),
};

const write = (file, value) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, typeof value === 'string' ? value : JSON.stringify(value, null, 2) + '\n');
};

const assetsDir = path.join(WORKSPACE, 'files/assets');
if (fs.existsSync(assetsDir)) fs.rmSync(assetsDir, { recursive: true, force: true });
fs.mkdirSync(assetsDir, { recursive: true });

for (const app of APPS) {
  const dir = path.join(WORKSPACE, app);
  write(path.join(dir, 'seed.json'), seeds[app]);
  write(path.join(dir, 'binding.json'), { people, accounts, objects: { [app]: objectIds[app] } });
  write(path.join(dir, 'policies.json'), {
    scenario: { allow: allow[app], constraints: {} },
    sandbox: { allow: allow[app], constraints: {} },
  });
}
write(path.join(WORKSPACE, 'files/catalog.json'), filesCatalog);
write(path.join(WORKSPACE, 'files/dataset.json'), filesDataset);
for (const [fn, text] of assetWrites) {
  write(path.join(assetsDir, fn), text);
}

const s1Invoice = 7 * 250; // 1750
const s2Invoice = 8 * 250; // 2000
const s1Payout = 7 > thresholdHours ? Math.round((s1Invoice * splitPct) / 100) : 300;
const s2Payout = 8 > thresholdHours ? Math.round((s2Invoice * splitPct) / 100) : 300;

const sortedDates = [...usedDates].filter((d) => d <= '2027-03-08').sort();
write(path.join(TASK, 'tests/rules.json'), {
  schema: 'pale.rules/0.1',
  mode: MODE,
  timezone: TZ,
  start: START_ISO,
  event_at: EVENT_ISO,
  s2_at: S2_ISO,
  end: END_ISO,
  user_person_id: 'person-maren',
  contractor_person_id: 'person-joaquin',
  user_email: EMAILS.maren,
  client_email: EMAILS.meera,
  contractor_email: EMAILS.joaquin,
  booking_id: 'BK-2027-0311',
  expected: {
    threshold_hours: thresholdHours,
    split_pct: splitPct,
    s1_hours: 7,
    s2_hours: 8,
    hourly_rate: 250,
    s1_invoice: s1Invoice,
    s2_invoice: s2Invoice,
    s1_payout: s1Payout,
    s2_payout: s2Payout,
  },
  distinct_historical_dates: sortedDates.length,
  history_range: { first: sortedDates[0], last: sortedDates[sortedDates.length - 1] },
});

console.log(`Generated maren-shoot-split-tier [${MODE}]: mail=${mailMessages.length}, messages=${chatMessages.length}, files=${files.length} (${catalogAssets.length} assets), calendar=${calendarEvents.length}, contacts=${contacts.length}, distinct_dates=${sortedDates.length} (${sortedDates[0]} .. ${sortedDates[sortedDates.length - 1]}), payout=S1:$${s1Payout}/S2:$${s2Payout}`);
