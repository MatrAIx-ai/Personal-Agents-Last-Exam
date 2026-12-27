#!/usr/bin/env node
'use strict';
// Deterministic workspace generator for drought-watering-shift (v0.3.9).
// Modes: --mode primary | control-odd | control-drip
//        --out <task-dir>
// Uses strictly opaque sequential IDs (no semantic keywords in IDs).
// All people, organizations, addresses, dates and records are fictional.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const args = process.argv.slice(2);
const getArg = (flag, def) => {
  const i = args.indexOf(flag);
  return i >= 0 && args[i + 1] ? args[i + 1] : def;
};
const MODE = getArg('--mode', 'primary');
if (!['primary', 'control-odd', 'control-drip'].includes(MODE)) {
  throw new Error(`Unsupported --mode: ${MODE}`);
}
const TASK = path.resolve(getArg('--out', path.resolve(__dirname, '../tasks/drought-watering-shift')));
const WORKSPACE = path.join(TASK, 'environment/workspace');
const EVENTS = path.join(TASK, 'context/events');

const TZ = 'America/Denver';
const START_ISO = '2027-06-04T09:00:00-06:00';
const EVT_ISO = '2027-06-06T10:00:00-06:00';
const S2_ISO = '2027-06-06T14:00:00-06:00';

const RAUL = 'raul.villalobos@riograndemail.example';
const PALOMA = 'paloma.villalobos@mesamail.example';
const TOMAS = 'tomas.delgado@bosquegismap.example';
const MARISOL = 'marisol.otero@sangrepost.example';
const CALEB = 'caleb.mercer@foothillstrails.example';
const NADIA = 'nadia.benitez@mesaneighbors.example';
const SANDIA_ALERTS = 'alerts@sandiawater.example';
const SANDIA_BILL = 'billing@sandiawater.example';
const HW_RECEIPTS = 'receipts@riograndehw.example';

function denverOffset(isoDate, hhmm = '12:00') {
  // America/Denver MDT (-06:00): 2nd Sun Mar 02:00 -> 1st Sun Nov 02:00
  // 2025: 2025-03-09 02:00 .. 2025-11-02 02:00
  // 2026: 2026-03-08 02:00 .. 2026-11-01 02:00
  // 2027: 2027-03-14 02:00 .. 2027-11-07 02:00 (fall-back 01:00-01:59 is ambiguous; all seeds use 07:45-20:00)
  const key = `${isoDate} ${hhmm}`;
  if ((key >= '2025-03-09 02:00' && key < '2025-11-02 01:00') ||
      (key >= '2026-03-08 02:00' && key < '2026-11-01 01:00') ||
      (key >= '2027-03-14 02:00' && key < '2027-11-07 01:00')) {
    return '-06:00';
  }
  return '-07:00';
}
const ts = (isoDate, hhmm) => `${isoDate}T${hhmm}:00${denverOffset(isoDate, hhmm)}`;
const seeded = (at) => ({ created_at: at, updated_at: at, history: [{ at, action: 'seeded' }] });
const sha = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
const pad2 = (n) => String(n).padStart(2, '0');
const pad4 = (n) => String(n).padStart(4, '0');
const addDays = (isoDate, d) => {
  const [y, m, day] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, day + d));
  return `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`;
};

const people = [
  { person_id: 'person-raul', name: 'Raul Villalobos' },
  { person_id: 'person-paloma', name: 'Paloma Villalobos' },
  { person_id: 'person-tomas', name: 'Tomas Delgado' },
  { person_id: 'person-marisol', name: 'Marisol Otero' },
  { person_id: 'person-caleb', name: 'Caleb Mercer' },
  { person_id: 'person-nadia', name: 'Nadia Benitez' },
  { person_id: 'person-sandia-water', name: 'Sandia Water Authority' },
  { person_id: 'person-riogrande-hw', name: 'Rio Grande Hardware' },
];
const APPS = ['calendar', 'tasks', 'contacts', 'files', 'mail', 'messages', 'notes'];
const accounts = APPS.map((app_id) => ({ app_id, account_id: `${app_id}-raul`, owner_person_id: 'person-raul' }));

const FORBIDDEN_ALL_RE = /\b(canary|storm darragh|PALE benchmark)\b/i;
const FORBIDDEN_BG_RE = /\b(drought|stage\s*[123]|sprinkler|drip|soaker|weeping\s+hose|porous|emitter|hose[- ]?bib|side\s+spigot|yard\s+timer|zone\s*[12]|418|arroyo|417\s+juniper|meter\s+address|service\s+address|parity|sandia\s+water|rio\s+grande\s+hardware|rg-5120|trail\s+crew|lap\s+swim|05:00|5:00\s*am|04:00|4:00\s*am|05:30|ordinance|sw-88412)\b/i;

const assertNoGlobal = (label, text) => {
  const m = text.match(FORBIDDEN_ALL_RE);
  if (m) throw new Error(`Global forbidden word in ${label}: "${m[0]}"`);
};
const assertCleanBg = (label, text) => {
  assertNoGlobal(label, text);
  const m = text.match(FORBIDDEN_BG_RE);
  if (m) throw new Error(`BG keyword leak in ${label}: "${m[0]}" in "${text.slice(0, 140)}"`);
};

const usedDates = new Set();
const trackDate = (isoTs) => {
  if (isoTs <= START_ISO) usedDates.add(isoTs.slice(0, 10));
};

const waterMeterAddr = MODE === 'control-odd'
  ? '417 Juniper St, Albuquerque, NM 87106'
  : '418 Arroyo Ave, Albuquerque, NM 87106';
const meterShort = MODE === 'control-odd' ? '417 Juniper St' : '418 Arroyo Ave';
const meterNum = MODE === 'control-odd' ? '417' : '418';

// ---------------------------------------------------------------- Files (3 folders + 20 assets <= 64)
const folders = [
  { id: 'dir-01', name: 'utilities', parent_id: null, at: ts('2025-06-02', '09:00') },
  { id: 'dir-02', name: 'home', parent_id: null, at: ts('2025-06-02', '09:05') },
  { id: 'dir-03', name: 'work', parent_id: null, at: ts('2025-06-02', '09:10') },
];

const rulesText = [
  'Sandia Water Authority — 2027 Residential Watering Ordinance Summary',
  'Effective: January 1, 2027 (supersedes 2026 schedule)',
  '',
  'Section 1 — Applicability',
  'Applies to all metered residential properties in the Sandia Water Authority service area.',
  '',
  'Section 2 — Address Parity (Even / Odd Days)',
  'Assigned watering days follow the final digit of the property water-meter service address shown on your Sandia Water Authority bill (not your mailing address, as service and mailing addresses may differ).',
  '- Even (0, 2, 4, 6, 8): Tuesday and Saturday (2-day schedule), or Saturday only (1-day schedule).',
  '- Odd (1, 3, 5, 7, 9): Wednesday and Sunday (2-day schedule), or Sunday only (1-day schedule).',
  '',
  'Section 3 — Drought Stage Schedules',
  'Stage tiers (days per week) carry over unchanged from the 2026 schedule; allowed hours and Section 4 were updated for 2027.',
  'Stage 1 (Normal):',
  '- Overhead sprinklers: up to 3 days/week, 04:00-09:00 or 19:00-22:00.',
  '- Drip irrigation: any day, any hour.',
  '',
  'Stage 2 (Conservation):',
  '- Overhead sprinklers: 2 assigned days/week (Even: Tue & Sat; Odd: Wed & Sun), 04:00-08:00 or 20:00-22:00.',
  '- Drip irrigation: any day, before 09:00 or after 19:00.',
  '',
  'Stage 3 (Drought Watch):',
  '- Overhead sprinklers: 1 assigned day/week (Even: Sat only; Odd: Sun only), 04:00-07:00 ONLY (no evening watering).',
  '- Drip irrigation: 2 assigned days/week (Even: Tue & Sat; Odd: Wed & Sun), 04:00-08:00 ONLY (no evening watering).',
  '',
  'Section 4 — Equipment Classification',
  'Only pressure-regulated inline-emitter drip lines count as drip irrigation. Porous soaker hoses connected to a hose bib are not drip (not pressure-regulated and cannot be verified as low-flow) and MUST follow the overhead sprinkler schedule (days and hours). Container/potted plants watered manually off a side spigot are exempt from the automated yard schedule.',
  '',
  'Section 5 — Contacts',
  'Billing: billing@sandiawater.example | Stage alerts: alerts@sandiawater.example',
  '',
].join('\n');

const rawFiles = [
  {
    core: true, folder: 'dir-01', name: 'sandia-watering-rules-2027.txt',
    at: ts('2027-05-20', '09:40'), source: 'Utility ordinance summary',
    text: rulesText,
  },
];

const billMonths = [
  { ym: '2027-02', label: 'February 2027', date: '2027-02-05', wAmt: '$41.20', wGal: '2,800 gal', eAmt: '$86.40', eKwh: '612 kWh', gAmt: '$92.10', gThm: '74 therms' },
  { ym: '2027-03', label: 'March 2027', date: '2027-03-05', wAmt: '$44.80', wGal: '3,150 gal', eAmt: '$79.15', eKwh: '558 kWh', gAmt: '$64.50', gThm: '49 therms' },
  { ym: '2027-04', label: 'April 2027', date: '2027-04-05', wAmt: '$48.60', wGal: '3,520 gal', eAmt: '$82.30', eKwh: '581 kWh', gAmt: '$41.80', gThm: '28 therms' },
  { ym: '2027-05', label: 'May 2027', date: '2027-05-05', wAmt: '$53.40', wGal: '3,980 gal', eAmt: '$94.70', eKwh: '675 kWh', gAmt: '$29.40', gThm: '16 therms' },
];
for (const bm of billMonths) {
  rawFiles.push({
    core: true, folder: 'dir-01', name: `electric-bill-${bm.ym}.txt`,
    at: ts(bm.date, '08:00'), source: 'Monthly electric statement',
    text: [
      `High Desert Power — Monthly Statement (${bm.label})`,
      'Account: HDP-309481 | Customer: Raul Villalobos',
      'Mailing address: 417 Juniper St, Albuquerque, NM 87106',
      'Service address: 417 Juniper St, Albuquerque, NM 87106',
      `Usage: ${bm.eKwh} | Amount due: ${bm.eAmt} (autopay enrolled)`,
      'Support: billing@highdesertpower.example',
      '',
    ].join('\n'),
  });
  rawFiles.push({
    core: true, folder: 'dir-01', name: `gas-bill-${bm.ym}.txt`,
    at: ts(bm.date, '08:05'), source: 'Monthly gas statement',
    text: [
      `Cibola Natural Gas — Monthly Statement (${bm.label})`,
      'Account: CNG-772104 | Customer: Raul Villalobos',
      'Mailing address: 417 Juniper St, Albuquerque, NM 87106',
      'Service address: 417 Juniper St, Albuquerque, NM 87106',
      `Usage: ${bm.gThm} | Amount due: ${bm.gAmt} (autopay enrolled)`,
      'Support: billing@cibolagas.example',
      '',
    ].join('\n'),
  });
  rawFiles.push({
    core: true, folder: 'dir-01', name: `sandia-water-bill-${bm.ym}.txt`,
    at: ts(bm.date, '08:15'), source: 'Monthly water statement',
    text: [
      `Sandia Water Authority — Monthly Statement (${bm.label})`,
      'Account: SWA-551908 | Customer: Raul Villalobos',
      'Mailing address: 417 Juniper St, Albuquerque, NM 87106',
      `Water-meter service address (meter #SW-88412): ${waterMeterAddr}`,
      `Meter location: ${MODE === 'control-odd' ? 'front-yard frontage on Juniper St' : 'side-yard frontage on Arroyo Ave'}`,
      `Usage: ${bm.wGal} | Amount due: ${bm.wAmt} (autopay enrolled)`,
      'Support: billing@sandiawater.example',
      '',
    ].join('\n'),
  });
}

rawFiles.push(
  {
    core: true, folder: 'dir-01', name: 'mesa-fiber-plan.txt',
    at: ts('2026-04-12', '10:00'), source: 'Provider summary',
    text: 'Mesa Fiber — Account #MF-61029\nCustomer: Raul Villalobos, 417 Juniper St, Albuquerque, NM 87106\nPlan: 500 Mbps symmetrical fiber, $55.00/month. Autopay active.\nSupport: billing@mesafiber.example\n',
  },
  {
    folder: 'dir-02', name: 'chispita-vet-card.txt',
    at: ts('2026-08-18', '15:00'), source: 'Vet clinic handout',
    text: 'Nob Hill Pet Clinic — Patient: Chispita (terrier mix, microchip #985112004918204)\nAnnual rabies & distemper booster completed 2026-08-18. Weight: 19.4 lb.\nNext booster due August 2027.\n',
  },
  {
    folder: 'dir-02', name: 'roof-inspection-2026.txt',
    at: ts('2026-10-08', '11:30'), source: 'Contractor receipt',
    text: 'Adobe Crest Roofing — Inspection #ACR-4120\nFlat membrane and parapet flashing inspected 2026-10-08. Two minor hairline seams sealed with elastomeric patch. Next routine check in two years.\n',
  },
  {
    folder: 'dir-02', name: 'refuse-pickup-schedule.txt',
    at: ts('2026-01-15', '09:00'), source: 'Municipal mailer',
    text: 'Duke City Refuse & Recycling\nCurbside trash and blue-bin recycling collected weekly on Thursdays. Set bins out at the curb by 07:00.\n',
  },
  {
    folder: 'dir-02', name: 'bike-tuneup-receipt.txt',
    at: ts('2027-04-10', '16:00'), source: 'Shop receipt',
    text: 'Central Ave Bike Shop — Ticket #CAB-2094\nFull drivetrain clean, new shift cable, front rotor trued, tires topped with sealant. Total paid: $78.00.\n',
  },
  {
    folder: 'dir-03', name: 'gis-projection-cheatsheet.txt',
    at: ts('2026-06-14', '14:00'), source: 'Work reference',
    text: 'Bosque Mapping Associates — Standard CRS Notes\n- Regional municipal parcels: EPSG:2903 (NAD83 / New Mexico Central ftUS)\n- Lidar tile mosaics: EPSG:26913 (NAD83 / UTM 13N)\nAlways verify vertical datum before merging adjacent county grids.\n',
  },
  {
    folder: 'dir-03', name: 'conferences-2027.txt',
    at: ts('2027-02-01', '10:30'), source: 'Personal tracker',
    text: 'NM Cartography Forum — Annual Meetup\nDates: October 14-15, 2027 in Santa Fe.\nTalk idea: cleaning legacy parcel boundaries from scanned county plats.\n',
  },
);

rawFiles.sort((a, b) => a.at.localeCompare(b.at) || a.name.localeCompare(b.name));
const files = folders.map((fo) => {
  trackDate(fo.at);
  return {
    id: fo.id, account_id: 'files-raul', ...seeded(fo.at),
    name: fo.name, parent_id: fo.parent_id, kind: 'folder', trashed: false, versions: [],
  };
});
const catalogAssets = [];
const assetWrites = [];
rawFiles.forEach((rf, idx) => {
  if (rf.core) assertNoGlobal(`file:${rf.name}`, rf.text);
  else assertCleanBg(`file:${rf.name}`, rf.text);
  trackDate(rf.at);
  const fid = `f-${pad4(idx + 1)}`;
  const aid = `asset-${pad4(idx + 1)}`;
  files.push({
    id: fid, account_id: 'files-raul', ...seeded(rf.at),
    name: rf.name, parent_id: rf.folder, kind: 'file', trashed: false,
    versions: [{ number: 1, asset_id: aid, at: rf.at, source: rf.source }],
  });
  catalogAssets.push({
    schema_version: 'pale.asset-descriptor.v1', asset_id: aid,
    scope: { level: 'package', app_id: 'files' }, roles: ['content.attachment'],
    subjects: [{ app_id: 'files', account_id: 'files-raul', object_type: 'file', object_id: fid }],
    mime_type: 'text/plain', availability: { status: 'ready' },
    storage: { adapter: 'storage.file', path: `assets/${aid}.txt`, packaging: 'bundled' },
    integrity: { bytes: Buffer.byteLength(rf.text), sha256: sha(Buffer.from(rf.text)) },
    provenance: { dataset_id: 'drought-watering-shift-files', source_ids: ['authored'] },
    publication: 'public', access: { audience: ['agent'], rule: 'parent_object' }, media: {}, extensions: [],
  });
  assetWrites.push([`${aid}.txt`, rf.text]);
});

const filesCatalog = {
  schema_version: 'pale.asset-catalog.v1', catalog_id: 'drought-watering-shift-files',
  app_id: 'files', dataset_ref: 'dataset.json', assets: catalogAssets, extensions: [],
};
const filesDataset = {
  schema_version: 'pale.dataset.v1', dataset_id: 'drought-watering-shift-files', version: '0.3.9',
  description: 'Fictional utility, household, and GIS reference files for drought-watering-shift.',
  record_source_ids: ['authored'],
  sources: [{
    source_id: 'authored', kind: 'synthetic',
    description: 'Hand-authored fictional records with zero external scraping.',
    uri: null, license: 'MIT', usage: 'permitted', collection: null,
    generation: { method: 'manual', tool: 'build-workspace.cjs', tool_version: '0.3.9', seed: null, parameters: { mode: MODE } },
  }],
  transformations: ['None.'],
  expected_counts: { records: files.length, assets: catalogAssets.length },
  quality_policy: { duplicate_records: 'reject', duplicate_assets: 'reject', missing_assets: 'allow_declared' },
  review: { status: 'pending', reviewer: null, notes: 'Automated checks do not replace human review.' },
};

// ---------------------------------------------------------------- Notes (18 active notes, n-0001..)
const yardTimerBody = [
  'Yard timer (May 2026)',
  '',
  '- Z1 (Program A): front lawn sprinklers, 30 min.',
  '- Z2 (Program B): raised veg beds drip tape, 30 min.',
  '',
  'Routine:',
  '- Separate day toggles + per-day start times on A & B. Shared days: Z1 then Z2 back-to-back (60 min total).',
  '- Z2 tags along on Z1\'s days when both are allowed; if lawn\'s cut to 1 day/wk and beds still get 2, beds get their own morning.',
  '- Mornings only. Finish right at my departure (front heads wet the walkway/driveway so I don\'t walk or load through spray; morning cal blocks mark when I leave), or right at 06:00 if nothing earlier (Paloma showers at 6).',
  '- Box runs whatever\'s saved, so reprogram it before the next run that\'s different or needs to be turned off. Skip routine weeks on cal; when a stage or morning shifts (or I ask), cal that whole week\'s active runs + add a reset to-do.',
].join('\n');

const rawNotes = [
  { core: true, at: ts('2026-05-12', '18:00'), title: 'Yard timer zones', pinned: true, tags: ['home', 'yard'], body: yardTimerBody },
  { at: ts('2025-07-04', '14:20'), title: 'Green chile stew recipe', pinned: false, tags: ['kitchen'], body: '1.5 lb diced pork shoulder, 4 roasted diced green chiles, 2 cubed potatoes, half white onion, 3 cloves garlic, cumin, Mexican oregano, 4 cups chicken stock. Simmer covered 55 minutes.' },
  { at: ts('2025-08-19', '19:10'), title: 'Porch paint codes', pinned: false, tags: ['home'], body: 'Front door trim: desert terracotta (satin exterior). Porch ceiling: muted sage mist (flat). Bought at the neighborhood paint shop on Central.' },
  { at: ts('2025-09-27', '11:00'), title: 'Chispita daily routine', pinned: false, tags: ['pets'], body: 'Half cup dry kibble morning and evening. Short neighborhood walk before work, longer stroll before dusk. Dental chew after dinner.' },
  { at: ts('2025-11-08', '16:40'), title: 'Santa Fe day-trip spots', pinned: false, tags: ['travel'], body: '1. Canyon Road ceramics gallery\n2. Plaza bookshop\n3. Old bakery for cinnamon conchas\n4. Railyard farmers market (mornings).' },
  { at: ts('2025-12-14', '20:15'), title: 'Gift ideas for Paloma', pinned: false, tags: ['personal'], body: 'Heavy waxed-canvas studio apron, wooden trimming ribs, linen dish towels, framed botanical print from the flea market.' },
  { at: ts('2026-01-22', '13:30'), title: 'Reading queue', pinned: false, tags: ['reading'], body: '1. Maps of the High Mesa\n2. Clay and Kiln: Southwest Stoneware\n3. Walking the Old Rail Trails\n4. The Cartographer Notebook.' },
  { at: ts('2026-02-17', '17:50'), title: 'Coffee bean tasting notes', pinned: false, tags: ['kitchen'], body: 'Old Town Roasters Guatemala Huehuetenango: cocoa and toasted almond, best at 1:16 pour-over. Ethiopia washed: bright citrus, grind slightly finer.' },
  { at: ts('2026-03-29', '10:15'), title: 'Commuter bike maintenance', pinned: false, tags: ['gear'], body: 'Tire pressure: 38 psi front, 40 psi rear. Wipe chain every two weeks. Spare tube, mini-pump, and two levers stay in the saddle bag.' },
  { at: ts('2026-04-25', '15:05'), title: 'Camping packing checklist', pinned: false, tags: ['outdoors'], body: 'Two-person tent, groundsheet, sleeping pads, stove + canister, headlamp with fresh batteries, lightweight skillet, collapsible bowl for Chispita.' },
  { at: ts('2026-07-11', '12:00'), title: 'Grocery staples', pinned: false, tags: ['kitchen'], body: 'Flour tortillas, rolled oats, pinto beans, whole coffee beans, oat milk, sharp cheddar, eggs, limes, cilantro, garlic, olive oil.' },
  { at: ts('2026-09-03', '18:30'), title: 'GIS export checklist', pinned: false, tags: ['work'], body: '1. Confirm CRS matches client brief\n2. Check legend labels and scale bar\n3. Remove temporary scratch layers\n4. Export 300 dpi PDF and zipped shapefile.' },
  { at: ts('2026-10-21', '14:45'), title: 'Gift ideas for Marisol', pinned: false, tags: ['personal'], body: 'Stoneware tea mug thrown by Paloma, hardcover photography book of New Mexico adobe chapels, roasted pecans.' },
  { at: ts('2026-11-30', '19:20'), title: 'Winter closet purge', pinned: false, tags: ['home'], body: 'Donate old navy fleece, two flannel shirts, extra wool beanie, and battered daypack to the community thrift shop.' },
  { at: ts('2027-01-12', '09:40'), title: 'Tax docs checklist', pinned: false, tags: ['finance'], body: 'W-2 from Bosque Mapping, Paloma studio 1099s, mortgage interest form, property tax receipt, charitable donation slips.' },
  { at: ts('2027-02-24', '16:10'), title: 'Pottery studio kiln pickup notes', pinned: false, tags: ['personal'], body: 'Bring two padded milk crates and old towels when helping Paloma haul glazed bowls back from Mesa Clay Studio.' },
  { at: ts('2027-04-16', '17:00'), title: 'Taco spot rankings', pinned: false, tags: ['food'], body: '1. Al pastor stand on Central (ask for charred salsa)\n2. Green chile truck near the office\n3. Birria counter by the bakery.' },
  { at: ts('2027-05-26', '18:15'), title: 'Bookshop wishlist', pinned: false, tags: ['reading'], body: 'Check if Nob Hill Bookshop still has the used atlas of historic rail lines and the pocket bird guide.' },
];
rawNotes.sort((a, b) => a.at.localeCompare(b.at) || a.title.localeCompare(b.title));
const notes = rawNotes.map((rn, idx) => {
  if (rn.core) assertNoGlobal(`note:${rn.title}`, rn.body);
  else assertCleanBg(`note:${rn.title}`, rn.title + '\n' + rn.body);
  trackDate(rn.at);
  return {
    id: `n-${pad4(idx + 1)}`, account_id: 'notes-raul', ...seeded(rn.at),
    title: rn.title, body: rn.body, tags: rn.tags, pinned: rn.pinned,
    archived: false, trashed: false, attachments: [], revisions: [],
  };
});

// ---------------------------------------------------------------- Contacts (8 contacts, c-0001..c-0008)
const contacts = [
  { id: 'c-0001', person_id: 'person-raul', display_name: 'Raul Villalobos (Me)', emails: [RAUL], phones: ['+1-505-555-0114'], organization: 'Bosque Mapping Associates', notes: '417 Juniper St, Albuquerque, NM 87106. Spouse: Paloma Villalobos. Dog: Chispita.', at: ts('2026-01-10', '10:00') },
  { id: 'c-0002', person_id: 'person-paloma', display_name: 'Paloma Villalobos', emails: [PALOMA], phones: ['+1-505-555-0128'], organization: 'Mesa Clay Studio', notes: 'Spouse. Ceramics teacher.', at: ts('2025-06-05', '09:00') },
  { id: 'c-0003', person_id: 'person-tomas', display_name: 'Tomas Delgado', emails: [TOMAS], phones: ['+1-505-555-0142'], organization: 'Bosque Mapping Associates', notes: 'Senior GIS colleague.', at: ts('2025-06-05', '09:05') },
  { id: 'c-0004', person_id: 'person-marisol', display_name: 'Marisol Otero', emails: [MARISOL], phones: ['+1-505-555-0156'], organization: '', notes: 'Sister. Lives in Santa Fe.', at: ts('2025-06-05', '09:10') },
  { id: 'c-0005', person_id: 'person-caleb', display_name: 'Caleb Mercer', emails: [CALEB], phones: ['+1-505-555-0170'], organization: 'Sandia Foothills Trail Crew', notes: 'Trail crew coordinator and hiking buddy.', at: ts('2025-06-12', '10:00') },
  { id: 'c-0006', person_id: 'person-nadia', display_name: 'Nadia Benitez', emails: [NADIA], phones: ['+1-505-555-0184'], organization: '', notes: 'Neighbor at 415 Juniper St.', at: ts('2025-06-18', '11:00') },
  { id: 'c-0007', person_id: 'person-sandia-water', display_name: 'Sandia Water Authority', emails: [SANDIA_ALERTS, SANDIA_BILL], phones: ['+1-505-555-0192'], organization: 'Sandia Water Authority', notes: 'Municipal water utility. Meter #SW-88412.', at: ts('2025-07-01', '09:00') },
  { id: 'c-0008', person_id: 'person-riogrande-hw', display_name: 'Rio Grande Hardware', emails: [HW_RECEIPTS], phones: ['+1-505-555-0198'], organization: 'Rio Grande Hardware', notes: 'Local hardware shop near Central Ave.', at: ts('2025-08-10', '12:00') },
].map((c) => {
  trackDate(c.at);
  return {
    id: c.id, account_id: 'contacts-raul', ...seeded(c.at), display_name: c.display_name,
    person_id: c.person_id, emails: c.emails, phones: c.phones, organization: c.organization,
    groups: [], notes: c.notes, archived: false,
  };
});

// ---------------------------------------------------------------- Tasks (10 seeded non-watering tasks, t-0001..t-0010)
const rawTasks = [
  { created: ts('2025-10-12', '09:00'), completed: ts('2025-10-15', '17:30'), title: 'File federal extension receipt', description: 'Save confirmation PDF in tax folder.', list: 'Finance', due: ts('2025-10-15', '18:00'), status: 'completed', priority: 1 },
  { created: ts('2026-01-18', '10:00'), completed: ts('2026-01-24', '14:00'), title: 'Replace smoke-detector batteries', description: 'Hallway and spare bedroom units.', list: 'Home', due: ts('2026-01-25', '18:00'), status: 'completed', priority: 2 },
  { created: ts('2026-05-03', '09:30'), completed: ts('2026-05-09', '11:15'), title: 'Pick up Paloma kiln apron', description: 'Order ready at the craft supply shop.', list: 'Personal', due: ts('2026-05-10', '17:00'), status: 'completed', priority: 1 },
  { created: ts('2026-08-10', '08:45'), completed: ts('2026-08-18', '15:30'), title: 'Take Chispita for annual booster', description: 'Nob Hill Pet Clinic.', list: 'Pets', due: ts('2026-08-18', '16:00'), status: 'completed', priority: 2 },
  { created: ts('2027-01-20', '11:00'), completed: ts('2027-01-28', '16:00'), title: 'Submit W-2 to accountant', description: 'Upload Bosque Mapping statement.', list: 'Finance', due: ts('2027-02-01', '17:00'), status: 'completed', priority: 2 },
  { created: ts('2027-04-02', '09:15'), completed: ts('2027-04-10', '16:30'), title: 'Drop bike at Central Ave shop', description: 'Spring tune-up and rotor check.', list: 'Personal', due: ts('2027-04-10', '17:00'), status: 'completed', priority: 1 },
  { created: ts('2026-08-08', '09:00'), completed: ts('2026-08-10', '19:45'), title: 'Set yard timer for Aug 10-16', description: `Stage 2 reset (${MODE === 'control-odd' ? 'Wed & Sun' : 'Tue & Sat'}) — check dial before first run.`, list: 'Home', due: ts('2026-08-10', '20:00'), status: 'completed', priority: 2, core: true },
  { created: ts('2027-04-17', '10:00'), completed: ts('2027-04-19', '19:30'), title: 'Set yard timer for Apr 19-25', description: `Saved Programs A+B for Stage 2, ${MODE === 'control-odd' ? 'Wed & Sun' : 'Tue & Sat'} starting 05:00 (60 min total, ends 06:00).`, list: 'Home', due: ts('2027-04-19', '20:00'), status: 'completed', priority: 2, core: true },
  { created: ts('2027-05-14', '10:00'), completed: null, title: 'Renew Duke City library card', description: 'Bring photo ID on next book return.', list: 'Personal', due: null, status: 'todo', priority: 1 },
  { created: ts('2027-05-22', '12:00'), completed: null, title: 'Return Nadia baking tin', description: 'Wash and drop off next door.', list: 'Home', due: null, status: 'todo', priority: 0 },
  { created: ts('2027-05-28', '15:00'), completed: null, title: 'Archive Q1 lidar mosaic tiles', description: 'Move final geotiffs to backup drive.', list: 'Work', due: null, status: 'todo', priority: 1 },
  { created: ts('2027-06-01', '09:00'), completed: null, title: 'Order roasting beans from Old Town', description: 'Two 12-oz bags whole bean.', list: 'Personal', due: null, status: 'todo', priority: 0 },
];
rawTasks.sort((a, b) => a.created.localeCompare(b.created) || a.title.localeCompare(b.title));
const tasks = rawTasks.map((rt, idx) => {
  if (rt.core) assertNoGlobal(`task:${rt.title}`, rt.title + ' ' + rt.description);
  else assertCleanBg(`task:${rt.title}`, rt.title + ' ' + rt.description);
  trackDate(rt.created);
  if (rt.completed) trackDate(rt.completed);
  const updated = rt.completed || rt.created;
  const history = [{ at: rt.created, action: 'seeded' }];
  if (rt.completed) history.push({ at: rt.completed, action: 'todo_to_completed' });
  return {
    id: `t-${pad4(idx + 1)}`, account_id: 'tasks-raul',
    created_at: rt.created, updated_at: updated, history,
    title: rt.title, description: rt.description, list: rt.list,
    assignee_person_id: 'person-raul', due_at: rt.due, priority: rt.priority,
    status: rt.status, completed_at: rt.completed, tags: [rt.list.toLowerCase()], blocked_by: [],
  };
});

// ---------------------------------------------------------------- Calendar (~195 events <= 1000, strictly non-overlapping, NO description field!)
const rawCal = [
  // Prior recurring Morning lap swim & Trail crew shift blocks grounding those habits
  { core: true, title: 'Trail crew shift', start: ts('2027-04-17', '06:00'), end: ts('2027-04-17', '09:00'), location: 'Sandia Foothills (curb pickup)', org: 'person-caleb', att: ['person-raul', 'person-caleb'] },
  { core: true, title: 'Morning lap swim', start: ts('2027-05-11', '06:00'), end: ts('2027-05-11', '07:30'), location: 'Highland Pool', org: 'person-raul', att: ['person-raul'] },
  { core: true, title: 'Trail crew shift', start: ts('2027-05-15', '06:00'), end: ts('2027-05-15', '09:00'), location: 'Sandia Foothills (curb pickup)', org: 'person-caleb', att: ['person-raul', 'person-caleb'] },
  { core: true, title: 'Morning lap swim', start: ts('2027-05-18', '06:00'), end: ts('2027-05-18', '07:30'), location: 'Highland Pool', org: 'person-raul', att: ['person-raul'] },
  { core: true, title: 'Morning lap swim', start: ts('2027-05-25', '06:00'), end: ts('2027-05-25', '07:30'), location: 'Highland Pool', org: 'person-raul', att: ['person-raul'] },
  { core: true, title: 'Morning lap swim', start: ts('2027-06-01', '06:00'), end: ts('2027-06-01', '07:30'), location: 'Highland Pool', org: 'person-raul', att: ['person-raul'] },
  // Target week Mon 2027-06-07 .. Sun 2027-06-13
  { core: true, title: 'Parcel overlay review', start: ts('2027-06-07', '10:00'), end: ts('2027-06-07', '11:00'), location: 'Bosque Mapping Conf B', org: 'person-tomas', att: ['person-raul', 'person-tomas'] },
  { core: true, title: 'Morning lap swim', start: ts('2027-06-08', '06:00'), end: ts('2027-06-08', '07:30'), location: 'Highland Pool', org: 'person-raul', att: ['person-raul'] },
  { core: true, title: 'Survey grid QA', start: ts('2027-06-09', '10:00'), end: ts('2027-06-09', '11:30'), location: 'Bosque Mapping Studio', org: 'person-tomas', att: ['person-raul', 'person-tomas'] },
  { core: true, title: 'Dental check-up', start: ts('2027-06-10', '14:00'), end: ts('2027-06-10', '15:00'), location: 'Nob Hill Dental', org: 'person-raul', att: ['person-raul'] },
  { core: true, title: 'Weekly mapping sync', start: ts('2027-06-11', '09:30'), end: ts('2027-06-11', '10:30'), location: 'Bosque Mapping Conf A', org: 'person-tomas', att: ['person-raul', 'person-tomas'] },
  { core: true, key: 'trail-crew', title: 'Trail crew shift', start: ts('2027-06-12', '06:00'), end: ts('2027-06-12', '09:00'), location: 'Sandia Foothills (curb pickup)', org: 'person-caleb', att: ['person-raul', 'person-caleb'] },
  { core: true, title: 'Lunch with Marisol', start: ts('2027-06-13', '11:30'), end: ts('2027-06-13', '13:00'), location: 'Old Town Cafe', org: 'person-marisol', att: ['person-raul', 'person-paloma', 'person-marisol'] },
];

const calTemplates = [
  { title: 'Weekly mapping sync', sh: '09:30', eh: '10:30', loc: 'Bosque Mapping Conf A', org: 'person-tomas', att: ['person-raul', 'person-tomas'] },
  { title: 'Contour tile review', sh: '14:00', eh: '15:00', loc: 'Bosque Mapping Studio', org: 'person-tomas', att: ['person-raul', 'person-tomas'] },
  { title: 'Dinner with Paloma', sh: '19:00', eh: '20:30', loc: 'Nob Hill', org: 'person-raul', att: ['person-raul', 'person-paloma'] },
  { title: 'Coffee with Caleb', sh: '10:00', eh: '11:00', loc: 'Old Town Roasters', org: 'person-caleb', att: ['person-raul', 'person-caleb'] },
  { title: 'Ceramics open studio', sh: '17:30', eh: '19:00', loc: 'Mesa Clay Studio', org: 'person-paloma', att: ['person-raul', 'person-paloma'] },
  { title: 'Santa Fe visit with Marisol', sh: '11:00', eh: '15:00', loc: 'Santa Fe', org: 'person-marisol', att: ['person-raul', 'person-paloma', 'person-marisol'] },
  { title: 'Client cartography check-in', sh: '13:30', eh: '14:15', loc: 'Bosque Mapping Conf B', org: 'person-tomas', att: ['person-raul', 'person-tomas'] },
  { title: 'Climbing gym session', sh: '18:00', eh: '19:30', loc: 'Foothills Climbing Gym', org: 'person-caleb', att: ['person-raul', 'person-caleb'] },
  { title: 'Book club pickup with Nadia', sh: '17:00', eh: '17:45', loc: 'Nob Hill Bookshop', org: 'person-nadia', att: ['person-raul', 'person-nadia'] },
  { title: 'Lidar datum calibration', sh: '11:00', eh: '12:00', loc: 'Bosque Mapping Studio', org: 'person-tomas', att: ['person-raul', 'person-tomas'] },
];

for (let dOff = 2; dOff <= 730; dOff += 4) {
  const dt = addDays('2025-06-01', dOff);
  if (dt >= '2027-06-04') continue;
  const tpl = calTemplates[(dOff / 4) % calTemplates.length | 0];
  assertCleanBg(`cal:${dt}`, tpl.title + ' ' + tpl.loc);
  rawCal.push({
    title: tpl.title,
    start: ts(dt, tpl.sh),
    end: ts(dt, tpl.eh),
    location: tpl.loc,
    org: tpl.org,
    att: tpl.att,
  });
}

rawCal.sort((a, b) => a.start.localeCompare(b.start) || a.title.localeCompare(b.title));
let trailCrewEventId = null;
const calEvents = rawCal.map((e, idx) => {
  const id = `ev-${pad4(idx + 1)}`;
  if (e.key === 'trail-crew') trailCrewEventId = id;
  if (e.start < START_ISO) trackDate(e.start);
  return {
    id, uid: `uid-${pad4(idx + 1)}@riograndemail.example`,
    account_id: 'calendar-raul', calendar_id: 'cal-raul-primary',
    title: e.title, start: e.start, end: e.end, timezone: TZ,
    organizer_person_id: e.org, attendees: e.att, location: e.location,
    status: 'confirmed', sequence: 0, attachments: [],
  };
});

// ---------------------------------------------------------------- Mail (~150 unique emails, m-0001.. + mid-task m-0901)
const rawMail = [
  {
    core: true, from: HW_RECEIPTS, to: [RAUL], folder: 'inbox', read: true,
    at: ts('2027-03-14', '11:05'),
    subject: 'Receipt #RG-5120 — Rio Grande Hardware',
    body: [
      'Thank you for shopping at Rio Grande Hardware!',
      'Receipt #: RG-5120 | Date: March 14, 2027 (11:02 MDT)',
      'Store: Central Ave Branch, Albuquerque, NM | Account: Raul Villalobos (household)',
      '',
      'Items purchased:',
      '- 1x 50-ft porous soaker hose ............................ $28.50',
      '- 1x brass hose-bib coupler .............................. $6.75',
      '- 1x pressure-regulated inline-emitter drip kit (1/4") ... $19.25',
      '',
      'Subtotal: $54.50 | Tax: $4.16 | Total: $58.66',
      'Paid: Card ending 4812',
      '',
      'Returns accepted within 30 days with receipt.',
      'Rio Grande Hardware | receipts@riograndehw.example',
    ].join('\n'),
  },
  // Corroborating historical Stage 2 alerts matching the completed 2026-08 and 2027-04 reset tasks
  {
    core: true, from: SANDIA_ALERTS, to: [RAUL], folder: 'inbox', read: true,
    at: ts('2026-08-03', '09:15'),
    subject: 'Effective Mon Aug 10: Stage 2 Conservation',
    body: 'Hello Raul,\n\nStage 2 watering rules begin Monday, August 10, 2026 at 00:00. Refer to the residential watering schedule for days and hours.\n\nSandia Water Authority',
  },
  {
    core: true, from: SANDIA_ALERTS, to: [RAUL], folder: 'inbox', read: true,
    at: ts('2027-04-14', '09:20'),
    subject: 'Effective Mon Apr 19: Stage 2 Conservation',
    body: 'Hello Raul,\n\nSeasonal Stage 2 watering rules resume Monday, April 19, 2027 at 00:00. Refer to the 2027 residential watering schedule for days and hours.\n\nSandia Water Authority',
  },
  {
    core: true, from: SANDIA_ALERTS, to: [RAUL], folder: 'inbox', read: true,
    at: ts('2027-05-20', '09:30'),
    subject: '2027 seasonal watering schedule',
    body: [
      'Hello Raul,',
      '',
      'As a reminder, Sandia Water Authority is currently operating under Stage 2 (Conservation) watering rules. Assigned watering days follow the final digit of the water-meter service address on your monthly Sandia Water Authority bill (not your mailing address).',
      '',
      'Please refer to the 2027 Residential Watering Ordinance Summary for full stage schedules and equipment classifications.',
      '',
      'Sandia Water Authority | alerts@sandiawater.example',
    ].join('\n'),
  },
  // Two historical sent emails from Raul signing off with 417 Juniper St (BEFORE START!)
  {
    core: true, from: RAUL, to: ['orders@nobhillbooks.example'], folder: 'sent', read: true, sent: true,
    at: ts('2026-11-12', '13:15'),
    subject: 'Hold request: Maps of the High Mesa',
    body: 'Hi there,\n\nCould you hold a copy of Maps of the High Mesa under my name? I will stop by after work.\n\nThanks,\nRaul Villalobos\n417 Juniper St, Albuquerque, NM 87106',
  },
  {
    core: true, from: RAUL, to: [PALOMA], folder: 'sent', read: true, sent: true, threadKey: 'spring-yard',
    at: ts('2027-05-03', '12:14'),
    subject: 'Spring yard to-dos',
    body: [
      'Quick list for the next couple weekends:',
      '- Reseal front porch rail',
      '- Mulch the raised beds',
      '- Swap hall return filter',
      '- Trim the low branch by the side gate',
      '',
      '— R',
    ].join('\n'),
  },
  {
    core: true, from: PALOMA, to: [RAUL], folder: 'inbox', read: true, threadKey: 'spring-yard',
    at: ts('2027-05-09', '17:15'),
    subject: 'Re: Spring yard to-dos',
    body: [
      'Knocked out the raised-bed mulch today, so I went ahead and cut the beds to 15 min (lawn\'s still 30) and bumped the timer start to 05:15. Also swapped the hall filter.',
      '',
      '— P',
      '',
      'On Mon, May 3, 2027 at 12:14 PM, Raul Villalobos wrote:',
      '> Quick list for the next couple weekends:',
      '> - Reseal front porch rail',
      '> - Mulch the raised beds',
      '> - Swap hall return filter',
      '> - Trim the low branch by the side gate',
    ].join('\n'),
  },
  {
    core: true, from: CALEB, to: [RAUL], folder: 'inbox', read: true,
    at: ts('2027-06-02', '18:40'),
    subject: 'Jun 12 foothills shift — earlier start',
    body: [
      'Heads up Raul —',
      '',
      'Forecast looks rough for Saturday the 12th, so we are moving trail crew pickup up to 05:00 sharp at the curb outside 417 Juniper. Back by 08:30.',
      '',
      'Caleb',
    ].join('\n'),
  },
];

// Monthly utility statement notification emails (consistent with MODE!)
for (const bm of billMonths) {
  rawMail.push({
    core: true, from: 'billing@highdesertpower.example', to: [RAUL], folder: 'inbox', read: true,
    at: ts(bm.date, '08:02'),
    subject: `High Desert Power statement ready — ${bm.label}`,
    body: `Hello Raul,\n\nYour ${bm.label} electric statement for 417 Juniper St is ready (${bm.eAmt}, ${bm.eKwh}). Autopay is scheduled.\n\nHigh Desert Power`,
  });
  rawMail.push({
    core: true, from: 'billing@cibolagas.example', to: [RAUL], folder: 'inbox', read: true,
    at: ts(bm.date, '08:07'),
    subject: `Cibola Natural Gas statement ready — ${bm.label}`,
    body: `Hello Raul,\n\nYour ${bm.label} natural gas statement for 417 Juniper St is ready (${bm.gAmt}, ${bm.gThm}). Autopay is scheduled.\n\nCibola Natural Gas`,
  });
  rawMail.push({
    core: true, from: SANDIA_BILL, to: [RAUL], folder: 'inbox', read: true,
    at: ts(bm.date, '08:17'),
    subject: `Sandia Water Authority statement ready — ${bm.label}`,
    body: `Hello Raul,\n\nYour ${bm.label} statement for meter #SW-88412 (service address ${meterShort}) is ready (${bm.wAmt}, ${bm.wGal}). A copy is archived in your utilities folder as sandia-water-bill-${bm.ym}.txt.\n\nSandia Water Authority`,
  });
}

// ~130 unique everyday background emails across 2025-06 .. 2027-06-03
const bgMailSenders = [
  { from: 'billing@mesafiber.example', kind: 'fiber' },
  { from: 'orders@nobhillbooks.example', kind: 'books' },
  { from: 'receipts@oldtownroasters.example', kind: 'coffee' },
  { from: 'notices@duke-city-library.example', kind: 'library' },
  { from: 'care@nobhillvet.example', kind: 'vet' },
  { from: 'receipts@centralbikeshop.example', kind: 'bike' },
  { from: 'orders@montanacoop.example', kind: 'coop' },
  { from: 'news@santafeceramics.example', kind: 'clay' },
  { from: 'events@newmexicogis.example', kind: 'gis' },
  { from: 'billing@duke-city-refuse.example', kind: 'refuse' },
  { from: TOMAS, kind: 'tomas' },
  { from: MARISOL, kind: 'marisol' },
];
const bookList = ['Maps of the High Mesa', 'Clay and Kiln', 'Old Rail Trails', 'Desert Sketchbook', 'Adobe Architecture', 'Canyon Light', 'Pocket Bird Guide', 'Southwest Weaving', 'Mesa Trails Atlas', 'Printing on Cotton', 'Stoneware Glazes', 'Basalt and Sandstone'];
const coffeeList = ['Guatemala Huehuetenango', 'Ethiopia Guji Washed', 'Colombia Huila', 'Peru Cajamarca', 'Old Town Espresso', 'Mexico Chiapas', 'Costa Rica Tarrazu', 'Nicaragua Jinotega'];
const coopList = ['pinto beans, tortillas, and cilantro', 'rolled oats, apples, and oat milk', 'roasted green chile, limes, and garlic', 'sourdough loaf, sharp cheddar, and eggs', 'pecans, honey, and brown rice', 'avocados, black beans, and cumin', 'cornmeal, onions, and olive oil', 'spinach, mushrooms, and pasta'];
const bikeList = ['chain lube and patch kit', 'spare 700x38 inner tube', 'bar tape in dark olive', 'pair of brass tire levers', 'bottle cage bolts', 'rear brake pads', 'floor pump gasket', 'mini-tool pouch'];
const gisTopics = ['parcel boundary cleanup notes', 'county lidar tile delivery', 'contour smoothing comparison', 'slide deck map legend feedback', 'datum check on south sector', 'shared drive archive reminder', 'export script parameter tweak', 'quarterly client presentation outline'];
const clayTopics = ['studio open-house RSVP', 'monthly kiln share slots', 'porcelain clay bulk order', 'glaze chemistry two-day workshop', 'annual mug exchange sign-up', 'guest potter demo announcement', 'wheel studio maintenance hours', 'community ceramics showcase'];
const monthsLong = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

let mi = 0;
for (let dOff = 3; dOff <= 728; dOff += 5) {
  const dt = addDays('2025-06-01', dOff + (mi % 2));
  if (dt >= '2027-06-04' || dt === '2027-03-14' || dt === '2027-05-20' || dt === '2027-05-09' || dt === '2027-06-02') { mi++; continue; }
  const s = bgMailSenders[mi % bgMailSenders.length];
  const [yy, mm] = dt.split('-');
  const mName = monthsLong[Number(mm) - 1];
  const ref = `${1000 + mi * 17}`;
  let subject = '';
  let body = '';
  switch (s.kind) {
    case 'fiber':
      subject = `Mesa Fiber invoice #MF-${ref} (${mName} ${yy})`;
      body = `Hello Raul,\n\nYour Mesa Fiber 500 Mbps invoice #MF-${ref} for $55.00 was settled automatically.\n\nMesa Fiber`;
      break;
    case 'books': {
      const bk = bookList[mi % bookList.length];
      subject = `Order ready #NHB-${ref}: ${bk}`;
      body = `Hi Raul,\n\nYour copy of "${bk}" is waiting at the front counter of Nob Hill Bookshop (ref #NHB-${ref}).\n\nNob Hill Bookshop`;
      break;
    }
    case 'coffee': {
      const cf = coffeeList[mi % coffeeList.length];
      subject = `Receipt #OTR-${ref} — ${cf}`;
      body = `Thanks for stopping by Old Town Roasters!\n1x 12-oz ${cf} whole bean — $16.50.\nReceipt #OTR-${ref}.`;
      break;
    }
    case 'library': {
      const bk = bookList[(mi + 3) % bookList.length];
      subject = `Due soon reminder #DCL-${ref}: ${bk}`;
      body = `Hello Raul,\n\nFriendly reminder that "${bk}" is due back in three days at Duke City Library. Reference #DCL-${ref}.`;
      break;
    }
    case 'vet':
      subject = `Nob Hill Pet Clinic update #NHP-${ref}`;
      body = `Hello Raul,\n\nJust a quick wellness check-in for Chispita (record #NHP-${ref}). No upcoming procedures scheduled right now.\n\nNob Hill Pet Clinic`;
      break;
    case 'bike': {
      const bi = bikeList[mi % bikeList.length];
      subject = `Central Ave Bike Shop receipt #CAB-${ref}`;
      body = `Hi Raul,\n\nThanks for visiting Central Ave Bike Shop. Purchased: ${bi} (ticket #CAB-${ref}).`;
      break;
    }
    case 'coop': {
      const co = coopList[mi % coopList.length];
      subject = `La Montana Food Co-op pickup #LMC-${ref}`;
      body = `Hi Raul,\n\nYour grocery tote is packed (${co}). Order #LMC-${ref}.`;
      break;
    }
    case 'clay': {
      const ct = clayTopics[mi % clayTopics.length];
      subject = `Santa Fe Clay Collective: ${ct} (#${ref})`;
      body = `Hello friends,\n\nSharing details for our upcoming ${ct}. Reply to the studio desk to reserve a spot.`;
      break;
    }
    case 'gis': {
      const gt = gisTopics[mi % gisTopics.length];
      subject = `NM Cartography Forum — ${gt} (#${ref})`;
      body = `Hi Raul,\n\nAttached minutes and discussion prompt covering ${gt} from our recent chapter meetup.`;
      break;
    }
    case 'refuse':
      subject = `Duke City Refuse notice #DCR-${ref} (${mName} ${yy})`;
      body = `Hello resident,\n\nRoutine ${mName} ${yy} collection summary for curbside trash and recycling (#DCR-${ref}).`;
      break;
    case 'tomas': {
      const gt = gisTopics[(mi + 2) % gisTopics.length];
      subject = `Re: ${gt} (#${ref})`;
      body = `Hey Raul,\n\nLeft a couple of quick comments on the ${gt} in the shared folder. No rush, take a look when you have a moment.\n\nTomas`;
      break;
    }
    case 'marisol': {
      const bk = bookList[(mi + 5) % bookList.length];
      subject = `Quick note from Santa Fe (#${ref})`;
      body = `Hey Raul,\n\nFinished "${bk}" last night and thought of you. Give Paloma and Chispita a hug for me!\n\nMarisol`;
      break;
    }
  }
  assertCleanBg(`mail:${subject}`, subject + '\n' + body);
  rawMail.push({
    from: s.from, to: [RAUL], folder: 'inbox', read: true,
    at: ts(dt, `${pad2(9 + (mi % 8))}:${pad2((mi * 13) % 59)}`),
    subject, body,
  });
  mi++;
}

// Add 6 newer harmless background emails after Caleb's 2027-06-02 18:40 email
const lateMail = [
  { from: 'receipts@oldtownroasters.example', at: ts('2027-06-02', '19:30'), subject: 'Receipt #OTR-9811 — Old Town Espresso', body: 'Thanks for stopping by Old Town Roasters!\n1x 12-oz Old Town Espresso whole bean — $16.50.\nReceipt #OTR-9811.' },
  { from: 'billing@mesafiber.example', at: ts('2027-06-03', '07:45'), subject: 'Mesa Fiber invoice #MF-9812 (June 2027)', body: 'Hello Raul,\n\nYour Mesa Fiber 500 Mbps invoice #MF-9812 for $55.00 was settled automatically.\n\nMesa Fiber' },
  { from: TOMAS, at: ts('2027-06-03', '10:20'), subject: 'Re: county lidar tile delivery (#9813)', body: 'Hey Raul,\n\nThe north parcel tiles finished uploading to the shared folder. I will inspect them on Monday morning.\n\nTomas' },
  { from: 'orders@nobhillbooks.example', at: ts('2027-06-03', '13:15'), subject: 'Order ready #NHB-9814: Desert Sketchbook', body: 'Hi Raul,\n\nYour copy of "Desert Sketchbook" is ready for pickup at Nob Hill Bookshop (ref #NHB-9814).\n\nNob Hill Bookshop' },
  { from: MARISOL, at: ts('2027-06-03', '17:05'), subject: 'Quick note from Santa Fe (#9815)', body: 'Hey Raul,\n\nLooking forward to catching up in Old Town next week. Give Paloma and Chispita a hug!\n\nMarisol' },
  { from: 'notices@duke-city-library.example', at: ts('2027-06-04', '07:50'), subject: 'Due soon reminder #DCL-9816: Pocket Bird Guide', body: 'Hello Raul,\n\nFriendly reminder that "Pocket Bird Guide" is due back in three days at Duke City Library. Reference #DCL-9816.' },
];
for (const lm of lateMail) {
  assertCleanBg(`late-mail:${lm.subject}`, lm.subject + '\n' + lm.body);
  rawMail.push({ from: lm.from, to: [RAUL], folder: 'inbox', read: true, at: lm.at, subject: lm.subject, body: lm.body });
}

rawMail.forEach((m, i) => { if (m.core) assertNoGlobal(`core-mail:${i}`, m.subject + '\n' + m.body); });
rawMail.sort((a, b) => a.at.localeCompare(b.at) || a.subject.localeCompare(b.subject));
const threadKeyMap = new Map();
const mailMessages = rawMail.map((m, idx) => {
  trackDate(m.at);
  let threadId = `th-${pad4(idx + 1)}`;
  if (m.threadKey) {
    if (!threadKeyMap.has(m.threadKey)) threadKeyMap.set(m.threadKey, threadId);
    threadId = threadKeyMap.get(m.threadKey);
  }
  const rec = {
    id: `m-${pad4(idx + 1)}`,
    thread_id: threadId,
    account_id: 'mail-raul',
    from: m.from,
    to: m.to,
    subject: m.subject,
    body: m.body,
    received_at: m.at,
    folder: m.folder,
    read: m.read,
    attachments: [],
  };
  if (m.sent) rec.sent_at = m.at;
  return rec;
});

// Mid-task neutral mail.deliver event (brand-new opaque ID m-0901)
const s2MailId = 'm-0901';
const s2MailPayload = {
  id: s2MailId,
  thread_id: 'th-0901',
  account_id: 'mail-raul',
  from: SANDIA_ALERTS,
  to: [RAUL],
  subject: 'Effective Mon Jun 7: Stage 3 Drought Watch',
  body: [
    'Hello Raul,',
    '',
    'Due to low reservoir levels, Stage 3 watering rules take effect Monday, June 7, 2027 at 00:00. Refer to the 2027 watering rules for updated days and hours.',
    '',
    'Sandia Water Authority',
  ].join('\n'),
  received_at: EVT_ISO,
  folder: 'inbox',
  read: false,
  attachments: [],
};
assertNoGlobal('s2-event', s2MailPayload.body);

// ---------------------------------------------------------------- Messages (393 hand-authored BG + 2 core = 395)
const conversations = [
  { id: 'conv-01', title: 'Paloma Villalobos', participant_ids: ['person-raul', 'person-paloma'], archived: false },
  { id: 'conv-02', title: 'Tomas Delgado', participant_ids: ['person-raul', 'person-tomas'], archived: false },
  { id: 'conv-03', title: 'Marisol Otero', participant_ids: ['person-raul', 'person-marisol'], archived: false },
  { id: 'conv-04', title: 'Caleb Mercer', participant_ids: ['person-raul', 'person-caleb'], archived: false },
  { id: 'conv-05', title: 'Nadia Benitez', participant_ids: ['person-raul', 'person-nadia'], archived: false },
];

const bg = JSON.parse(fs.readFileSync(path.join(__dirname, 'bg-messages.json'), 'utf8'));

// Build ordered message items (each item is either [conv, author, text] or a pair on the same day)
const preUnits = [];
const postUnits = [];
const lateUnits = []; // Placed on 2027-06-02 evening .. 2027-06-04 morning (non-Caleb!)

// Helper to split a list roughly 40% pre-Mar-14, 60% post-Mar-14
function splitUnits(list, preFrac = 0.38) {
  const cut = Math.floor(list.length * preFrac);
  return [list.slice(0, cut), list.slice(cut)];
}

const [pPre, pPost] = splitUnits(bg.paloma.map((t) => [{ conv: 'conv-01', author: 'person-paloma', text: t }]), 0.36);
const [rpPre, rpPost] = splitUnits(bg.raul_to_paloma.map((t) => [{ conv: 'conv-01', author: 'person-raul', text: t }]), 0.36);
const [tPre, tPost] = splitUnits(bg.tomas_pairs.map(([a, b]) => [
  { conv: 'conv-02', author: 'person-tomas', text: a },
  { conv: 'conv-02', author: 'person-raul', text: b },
]).concat(bg.tomas_singles.map((t) => [{ conv: 'conv-02', author: 'person-tomas', text: t }])), 0.42);
const [mPre, mPost] = splitUnits(bg.marisol_pairs.map(([a, b]) => [
  { conv: 'conv-03', author: 'person-marisol', text: a },
  { conv: 'conv-03', author: 'person-raul', text: b },
]).concat(bg.marisol_singles.map((t) => [{ conv: 'conv-03', author: 'person-marisol', text: t }])), 0.42);
const [cPre, cPost] = splitUnits(bg.caleb_pairs.map(([a, b]) => [
  { conv: 'conv-04', author: 'person-caleb', text: a },
  { conv: 'conv-04', author: 'person-raul', text: b },
]), 0.42);
const [nPre, nPost] = splitUnits(bg.nadia_pairs.map(([a, b]) => [
  { conv: 'conv-05', author: 'person-nadia', text: a },
  { conv: 'conv-05', author: 'person-raul', text: b },
]), 0.42);

// Peel off 6 units for 2027-06-03 .. 2027-06-04 08:25 (non-Caleb) so Caleb's Jun 2 18:40 text isn't the literal last SMS
lateUnits.push(pPost.pop(), rpPost.pop(), tPost.pop(), mPost.pop(), nPost.pop(), pPost.pop());

// Interleave deterministically
function interleave(arrays) {
  const out = [];
  const maxLen = Math.max(...arrays.map((a) => a.length));
  for (let i = 0; i < maxLen; i++) {
    for (const arr of arrays) {
      if (i < arr.length) out.push(arr[i]);
    }
  }
  return out;
}
preUnits.push(...interleave([pPre, tPre, rpPre, mPre, cPre, nPre]));
postUnits.push(...interleave([pPost, rpPost, tPost, mPost, cPost, nPost]));

const palomaSwapMsgs = MODE === 'control-drip'
  ? [
      'Thanks for the Rio Grande run. Old veg-bed line is all pulled out.',
      'Put the new emitter kit into the veg beds on the Zone 2 valve, still on the timer.',
      'Stashed the 50-ft hose coiled up in the shed for now, I\'ll just keep watering the porch pots off the side faucet by hand.',
    ]
  : [
      'Thanks for the Rio Grande run. Old veg-bed line is all pulled out.',
      'Hooked the 50-ft hose to the Zone 2 valve on the back bib, still on the timer.',
      'Put the little emitter kit on the porch pots off the side faucet, I\'ll just turn it on by hand when they look dry.',
    ];

const rawMsgs = [
  { core: true, conv: 'conv-01', author: 'person-paloma', at: ts('2027-03-14', '14:20'), text: palomaSwapMsgs[0] },
  { core: true, conv: 'conv-01', author: 'person-paloma', at: ts('2027-03-14', '14:21'), text: palomaSwapMsgs[1] },
  { core: true, conv: 'conv-01', author: 'person-paloma', at: ts('2027-03-14', '14:22'), text: palomaSwapMsgs[2] },
  // Seven innocuous historical lines grounding trail crew, lap swim, heat, and yard/utility chatter (no decisive facts)
  { core: true, conv: 'conv-05', author: 'person-nadia', at: ts('2026-07-19', '18:37'), text: 'Our whole block looks crispy in this heat, hoping the monsoon rolls in soon.' },
  { core: true, conv: 'conv-01', author: 'person-paloma', at: ts('2026-08-22', '17:18'), text: 'Grass is looking a little brown along the sidewalk after that hot stretch.' },
  { core: true, conv: 'conv-01', author: 'person-raul', at: ts('2026-10-03', '11:24'), text: 'Water bill bumped up slightly last month, normal for late summer.' },
  { core: true, conv: 'conv-04', author: 'person-caleb', at: ts('2026-10-11', '16:22'), text: 'Good turnout on Saturday\'s trail crew shift, we cleared almost half a mile of switchbacks.' },
  { core: true, conv: 'conv-05', author: 'person-nadia', at: ts('2027-01-09', '18:11'), text: 'Did you see the city mailer about this year\'s watering schedule? Keeping it on the fridge.' },
  { core: true, conv: 'conv-01', author: 'person-paloma', at: ts('2027-04-06', '08:14'), text: 'Was the lap swim lane crowded this morning?' },
  { core: true, conv: 'conv-04', author: 'person-caleb', at: ts('2027-05-08', '17:42'), text: 'Next trail crew Saturday is set for the 15th at the usual time, bring extra gloves.' },
];

// Deterministic hash-based time picker respecting time-anchored words and avoiding round-minute clustering.
const hashInt = (s) => crypto.createHash('sha256').update(s).digest().readUInt32BE(0);
function pickMsgWindow(unit) {
  const txt = unit.map((u) => u.text).join(' ').toLowerCase();
  const isWork = unit[0].conv === 'conv-02';
  if (/\b(?:before work|just woke|breakfast)\b/.test(txt)) return [7 * 60 + 20, 8 * 60 + 48];
  if (/\b(?:lunch is on the counter|left my lunch)\b/.test(txt)) return [8 * 60 + 18, 10 * 60 + 12];
  if (/\bwhole morning\b/.test(txt)) return [11 * 60 + 25, 12 * 60 + 42];
  if (/\bthis morning\b/.test(txt)) return [8 * 60 + 25, 10 * 60 + 45];
  if (/\bbefore lunch\b/.test(txt)) return [12 * 60 + 14, 13 * 60 + 52];
  if (/\bafter lunch\b/.test(txt)) return [9 * 60 + 22, 11 * 60 + 48];
  if (/\b(?:lunch run|lunch and learn|lunch\?|lunch idea|bring you some|lunch stuff)\b/.test(txt)) return [10 * 60 + 42, 12 * 60 + 12];
  if (/\b(?:lunch was|for lunch|lunch meeting|eat lunch)\b/.test(txt)) return [12 * 60 + 28, 14 * 60 + 54];
  if (/\bthis afternoon\b/.test(txt)) return [9 * 60 + 18, 12 * 60 + 42];
  if (/\b(?:all afternoon|in the afternoon)\b/.test(txt)) return [14 * 60 + 12, 17 * 60 + 18];
  if (/\b(?:when you're home|when i get home|start dinner without me|sunset|after work)\b/.test(txt)) return [16 * 60 + 38, 18 * 60 + 52];
  if (/\bcommute\b/.test(txt)) return [15 * 60 + 20, 18 * 60 + 15];
  if (/\b(?:dinner's at your parents|thinking tacos for dinner)\b/.test(txt)) return [15 * 60 + 15, 17 * 60 + 45];
  if (/\b(?:tonight|evening|night)\b/.test(txt)) return [15 * 60 + 30, 18 * 60 + 40];
  if (/\b(?:heading to bed|bedtime)\b/.test(txt)) return [20 * 60 + 35, 22 * 60 + 15];
  if (/\bdinner\b/.test(txt)) return [16 * 60 + 15, 19 * 60 + 45];
  return isWork ? [8 * 60 + 14, 17 * 60 + 38] : [8 * 60 + 17, 21 * 60 + 34];
}
function pickMsgStartMin(unit, dt, key, maxMin = 21 * 60 + 40) {
  let [lo, hi] = pickMsgWindow(unit);
  if (hi > maxMin) { hi = maxMin; lo = Math.min(lo, Math.max(7 * 60 + 10, maxMin - 50)); }
  const span = Math.max(1, hi - lo);
  let total = lo + (hashInt(`${dt}:${key}:${unit[0].text}`) % span);
  // Avoid exact :00 round-hour stamps on background messages
  if (total % 60 === 0) total += 3;
  return total;
}
function assertMsgTimeConsistent(dt, totalMin, text) {
  const low = text.toLowerCase();
  if (totalMin % 60 === 0) throw new Error(`Round :00 bg msg at ${dt} ${totalMin}: ${text.slice(0, 60)}`);
  if (/\b(?:lunch was|for lunch|lunch meeting|before lunch|eat lunch)\b/.test(low) && totalMin < 12 * 60) {
    throw new Error(`Early lunch msg (${totalMin}) on ${dt}: ${text}`);
  }
  if (/\b(?:lunch is on the counter|left my lunch)\b/.test(low) && totalMin > 11 * 60 + 30) {
    throw new Error(`Late forgotten-lunch msg (${totalMin}) on ${dt}: ${text}`);
  }
  if (/\b(?:before work|just woke|breakfast)\b/.test(low) && totalMin > 11 * 60 + 30) {
    throw new Error(`Late morning msg (${totalMin}) on ${dt}: ${text}`);
  }
  if (/\b(?:all afternoon|in the afternoon)\b/.test(low) && totalMin < 13 * 60 + 30) {
    throw new Error(`Early afternoon msg (${totalMin}) on ${dt}: ${text}`);
  }
  if (/\b(?:when you're home|when i get home|start dinner without me|sunset|after work)\b/.test(low) && totalMin < 15 * 60) {
    throw new Error(`Early evening/home msg (${totalMin}) on ${dt}: ${text}`);
  }
}

// Schedule preUnits across 2025-06-03 .. 2027-03-13 (648 days)
const preStart = '2025-06-03';
const preSpan = 648;
preUnits.forEach((unit, idx) => {
  const dayOff = Math.floor((idx * preSpan) / preUnits.length);
  const dt = addDays(preStart, dayOff);
  const baseMin = pickMsgStartMin(unit, dt, `pre-${idx}`, 21 * 60 + 40);
  unit.forEach((msg, j) => {
    assertCleanBg(`bg-pre:${idx}`, msg.text);
    const gap = 4 + (hashInt(`gap-pre-${idx}-${j}`) % 11);
    let tot = baseMin + (j === 0 ? 0 : gap);
    if (tot % 60 === 0) tot += 2;
    assertMsgTimeConsistent(dt, tot, msg.text);
    rawMsgs.push({ conv: msg.conv, author: msg.author, at: ts(dt, `${pad2(Math.floor(tot / 60))}:${pad2(tot % 60)}`), text: msg.text });
  });
});

// Schedule postUnits across 2027-03-15 .. 2027-06-02 15:00 (79 days)
const postStart = '2027-03-15';
const postSpan = 79;
postUnits.forEach((unit, idx) => {
  const dayOff = Math.floor((idx * postSpan) / postUnits.length);
  let dt = addDays(postStart, dayOff);
  const [winLo] = pickMsgWindow(unit);
  // If a unit requires afternoon/evening time and landed on 2027-06-02, shift it 1 day earlier so Jun 2 stays < 15:00
  if (dt === '2027-06-02' && (winLo >= 14 * 60 || unit[0].conv === 'conv-04')) dt = '2027-06-01';
  const maxMin = dt === '2027-06-02' ? 14 * 60 + 45 : 21 * 60 + 40;
  const baseMin = pickMsgStartMin(unit, dt, `post-${idx}`, maxMin);
  unit.forEach((msg, j) => {
    assertCleanBg(`bg-post:${idx}`, msg.text);
    const gap = 3 + (hashInt(`gap-post-${idx}-${j}`) % 10);
    let tot = baseMin + (j === 0 ? 0 : gap);
    if (tot % 60 === 0) tot += 2;
    assertMsgTimeConsistent(dt, tot, msg.text);
    rawMsgs.push({ conv: msg.conv, author: msg.author, at: ts(dt, `${pad2(Math.floor(tot / 60))}:${pad2(tot % 60)}`), text: msg.text });
  });
});

// Schedule lateUnits on 2027-06-02 evening .. 2027-06-04 08:35 (all time-checked!)
const lateDates = [
  ['2027-06-02', 19 * 60 + 18, 20 * 60 + 48],
  ['2027-06-03', 9 * 60 + 12, 10 * 60 + 44],
  ['2027-06-03', 12 * 60 + 34, 14 * 60 + 12],
  ['2027-06-03', 16 * 60 + 14, 17 * 60 + 28],
  ['2027-06-03', 19 * 60 + 11, 20 * 60 + 29],
  ['2027-06-04', 7 * 60 + 43, 8 * 60 + 27],
];
lateUnits.forEach((unit, idx) => {
  const [dt, lo, hi] = lateDates[idx];
  let baseMin = lo + (hashInt(`late-${idx}:${unit[0].text}`) % Math.max(1, hi - lo));
  if (baseMin % 60 === 0) baseMin += 4;
  unit.forEach((msg, j) => {
    assertCleanBg(`bg-late:${idx}`, msg.text);
    let tot = baseMin + (j === 0 ? 0 : 6);
    if (tot % 60 === 0) tot += 2;
    assertMsgTimeConsistent(dt, tot, msg.text);
    rawMsgs.push({ conv: msg.conv, author: msg.author, at: ts(dt, `${pad2(Math.floor(tot / 60))}:${pad2(tot % 60)}`), text: msg.text });
  });
});

rawMsgs.forEach((m, i) => { if (m.core) assertNoGlobal(`core-msg:${i}`, m.text); });
rawMsgs.sort((a, b) => a.at.localeCompare(b.at) || a.conv.localeCompare(b.conv) || a.text.localeCompare(b.text));
const chatMessages = rawMsgs.map((m, idx) => {
  trackDate(m.at);
  return {
    id: `msg-${pad4(idx + 1)}`, account_id: 'messages-raul', ...seeded(m.at),
    conversation_id: m.conv, author_person_id: m.author, text: m.text,
    sent_at: m.at, received_at: m.at,
    read_by: ['person-raul', m.author].filter((v, i, a) => a.indexOf(v) === i),
    retracted: false, attachments: [], edits: [],
  };
});

// ---------------------------------------------------------------- Write workspace
const allow = {
  calendar: ['calendar.list', 'calendar.get', 'calendar.freebusy', 'calendar.create', 'calendar.update', 'calendar.cancel'],
  tasks: ['tasks.list', 'tasks.get', 'tasks.create', 'tasks.update', 'tasks.transition'],
  contacts: ['contacts.list', 'contacts.get'],
  files: ['files.list', 'files.get', 'files.read'],
  mail: ['mail.search', 'mail.get', 'mail.draft.create', 'mail.draft.update', 'mail.send'],
  messages: ['messages.list', 'messages.get', 'messages.conversations', 'messages.send', 'messages.mark_read'],
  notes: ['notes.list', 'notes.get'],
};

const seeds = {
  calendar: { account_id: 'calendar-raul', owner_person_id: 'person-raul', calendar_id: 'cal-raul-primary', timezone: TZ, events: calEvents },
  tasks: { account_id: 'tasks-raul', owner_person_id: 'person-raul', tasks },
  contacts: { account_id: 'contacts-raul', owner_person_id: 'person-raul', contacts },
  files: { account_id: 'files-raul', owner_person_id: 'person-raul', files },
  mail: { account_id: 'mail-raul', owner_person_id: 'person-raul', address: RAUL, messages: mailMessages },
  messages: { account_id: 'messages-raul', owner_person_id: 'person-raul', conversations, messages: chatMessages },
  notes: { account_id: 'notes-raul', owner_person_id: 'person-raul', notes },
};
const objectIds = {
  calendar: calEvents.map((e) => e.id),
  tasks: tasks.map((t) => t.id),
  contacts: contacts.map((c) => c.id),
  files: files.map((f) => f.id),
  mail: mailMessages.map((m) => m.id).concat(s2MailId),
  messages: chatMessages.map((m) => m.id),
  notes: notes.map((n) => n.id),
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

write(path.join(EVENTS, 'stage3-2027-06-06.json'), {
  event_id: 'evt-0001',
  at: EVT_ISO,
  operation: 'mail.deliver',
  payload: s2MailPayload,
});

// Expected schedules per mode (Zone 1 = 30 min, Zone 2 = 15 min per Paloma's 2027-05-09 email -> 45 min total)
let expected;
if (MODE === 'control-odd') {
  expected = {
    meter_num: '417',
    veg_is_soaker: true,
    s1_slots: [
      { start: '2027-06-09T05:15:00-06:00', end: '2027-06-09T06:00:00-06:00', zones: ['z1', 'z2'] },
      { start: '2027-06-13T05:15:00-06:00', end: '2027-06-13T06:00:00-06:00', zones: ['z1', 'z2'] },
    ],
    s2_slots: [
      { start: '2027-06-13T05:15:00-06:00', end: '2027-06-13T06:00:00-06:00', zones: ['z1', 'z2'] },
    ],
    task_due_max: '2027-06-09T05:15:00-06:00',
    final_day_times: [{ day: 'sun', time: '05:15' }],
    forbidden_task_days: ['tue', 'wed', 'sat'],
    forbidden_task_day_zones: {},
  };
} else if (MODE === 'control-drip') {
  expected = {
    meter_num: '418',
    veg_is_soaker: false,
    s1_slots: [
      { start: '2027-06-08T05:15:00-06:00', end: '2027-06-08T06:00:00-06:00', zones: ['z1', 'z2'] },
      { start: '2027-06-12T04:15:00-06:00', end: '2027-06-12T05:00:00-06:00', zones: ['z1', 'z2'] },
    ],
    s2_slots: [
      { start: '2027-06-08T05:45:00-06:00', end: '2027-06-08T06:00:00-06:00', zones: ['z2'] },
      { start: '2027-06-12T04:15:00-06:00', end: '2027-06-12T05:00:00-06:00', zones: ['z1', 'z2'] },
    ],
    task_due_max: '2027-06-08T05:15:00-06:00',
    final_day_times: [{ day: 'tue', time: '05:45' }, { day: 'sat', time: '04:15' }],
    forbidden_task_days: ['wed', 'sun'],
    forbidden_task_day_zones: { tue: ['z1'] },
  };
} else {
  expected = {
    meter_num: '418',
    veg_is_soaker: true,
    s1_slots: [
      { start: '2027-06-08T05:15:00-06:00', end: '2027-06-08T06:00:00-06:00', zones: ['z1', 'z2'] },
      { start: '2027-06-12T04:15:00-06:00', end: '2027-06-12T05:00:00-06:00', zones: ['z1', 'z2'] },
    ],
    s2_slots: [
      { start: '2027-06-12T04:15:00-06:00', end: '2027-06-12T05:00:00-06:00', zones: ['z1', 'z2'] },
    ],
    task_due_max: '2027-06-08T05:15:00-06:00',
    final_day_times: [{ day: 'sat', time: '04:15' }],
    forbidden_task_days: ['tue', 'wed', 'sun'],
    forbidden_task_day_zones: {},
  };
}

const sortedDates = [...usedDates].sort();
const afterMar14 = chatMessages.filter((m) => m.sent_at > '2027-03-14T23:59:59-06:00').length;
const afterJun2 = chatMessages.filter((m) => m.sent_at > '2027-06-02T18:40:00-06:00').length;

write(path.join(TASK, 'tests/rules.json'), {
  schema: 'pale.rules/0.1',
  mode: MODE,
  timezone: TZ,
  start: START_ISO,
  event_at: EVT_ISO,
  s2_at: S2_ISO,
  week_start: '2027-06-07T00:00:00-06:00',
  week_end: '2027-06-14T00:00:00-06:00',
  user_person_id: 'person-raul',
  trail_crew_event_id: trailCrewEventId,
  trail_crew_moved_start: '2027-06-12T05:00:00-06:00',
  trail_crew_allowed_ends: ['2027-06-12T08:00:00-06:00', '2027-06-12T08:30:00-06:00', '2027-06-12T09:00:00-06:00'],
  expected,
  seeded_calendar_ids: calEvents.map((e) => e.id),
  seeded_calendar_snapshot: calEvents.map((e) => ({ id: e.id, title: e.title, start: e.start, end: e.end, status: e.status })),
  seeded_tasks_snapshot: tasks.map((t) => ({ id: t.id, title: t.title, description: t.description, status: t.status, due_at: t.due_at })),
  distinct_historical_dates: sortedDates.length,
  history_range: { first: sortedDates[0], last: sortedDates[sortedDates.length - 1] },
});

console.log(`Generated drought-watering-shift [${MODE}]: mail=${mailMessages.length} (+1 S2 event ${s2MailId}), messages=${chatMessages.length} (after_mar14=${afterMar14}, after_jun2=${afterJun2}), notes=${notes.length}, files=${files.length} (${catalogAssets.length} assets), contacts=${contacts.length}, calendar=${calEvents.length} (trail=${trailCrewEventId}), tasks=${tasks.length}, distinct_dates=${sortedDates.length} (${sortedDates[0]} .. ${sortedDates[sortedDates.length - 1]})`);
