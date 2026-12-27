#!/usr/bin/env node
'use strict';
// Deterministic workspace generator for allergy-shot-stepdown (v1.0.0).
// Modes: --mode primary | control-noreaction | control-validvial
//        --out <task-dir>
// Uses strictly opaque sequential IDs (no semantic keywords in IDs or thread_ids).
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
if (!['primary', 'control-noreaction', 'control-validvial'].includes(MODE)) {
  throw new Error(`Unsupported --mode: ${MODE}`);
}
const TASK = path.resolve(getArg('--out', path.resolve(__dirname, '../tasks/allergy-shot-stepdown')));
const WORKSPACE = path.join(TASK, 'environment/workspace');
const EVENTS = path.join(TASK, 'context/events');
const POOLS = JSON.parse(fs.readFileSync(path.join(__dirname, 'bg-pools.json'), 'utf8'));

const TZ = 'America/Phoenix'; // UTC-07:00 year-round (Arizona observes no DST)
const OFFSET = '-07:00';
const START_ISO = `2027-02-24T09:00:00${OFFSET}`;
const EVT_ISO = `2027-02-25T08:15:00${OFFSET}`;
const S2_ISO = `2027-02-25T09:00:00${OFFSET}`;

const ts = (isoDate, hhmm) => `${isoDate}T${hhmm}:00${OFFSET}`;
const sha = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
const pad2 = (n) => String(n).padStart(2, '0');
const pad4 = (n) => String(n).padStart(4, '0');
const write = (file, obj) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, typeof obj === 'string' ? obj : JSON.stringify(obj, null, 2) + '\n');
};
const addDays = (isoDate, d) => {
  const [y, m, day] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, day + d));
  return `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`;
};
const seeded = (at) => ({ created_at: at, updated_at: at, history: [{ at, action: 'seeded' }] });

// Deterministic PRNG (mulberry32)
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = rng(20270224);

// Distinct .example domains for every non-clinic person/org; 6 department senders for Saguaro Clinic
const FARIDA = 'farida.nasser@sonoramail.example';
const SENDERS = {
  tariq: 'tariq.haddad@mesadraft.example',
  nadia: 'nadia.nasser@desertpost.example',
  karim: 'karim.nasser@arroyobox.example',
  hannah: 'hannah.cho@cactusmail.example',
  devon: 'devon.brooks@trailpost.example',
  landlord: 'notices@pimaproperty.example',
  studio: 'classes@barrioclay.example',
  bookclub: 'host@ventanareaders.example',
  utility: 'billing@sonorapower.example',
  fiber: 'support@catalinafiber.example',
  bank: 'alerts@tucsoncu.example',
  dental: 'frontdesk@tanquedental.example',
  vet: 'care@desertpawsvet.example',
  pharmacy: 'rx@rinconrx.example',
  clinic_sched: 'scheduling@saguaroclinic.example',
  clinic_bill: 'billing@saguaroclinic.example',
  clinic_nurse: 'nurse@saguaroclinic.example',
  clinic_lab: 'lab@saguaroclinic.example',
  clinic_doc: 'dr.okonkwo@saguaroclinic.example',
  clinic_portal: 'portal@saguaroclinic.example',
};

const people = [
  { person_id: 'person-farida', name: 'Farida Nasser' },
  { person_id: 'person-nadia', name: 'Nadia Nasser' },
  { person_id: 'person-karim', name: 'Karim Nasser' },
  { person_id: 'person-tariq', name: 'Tariq Haddad' },
  { person_id: 'person-hannah', name: 'Hannah Cho' },
  { person_id: 'person-devon', name: 'Devon Brooks' },
  { person_id: 'person-okonkwo', name: 'Dr. Lydia Okonkwo' },
];
const APPS = ['files', 'tasks', 'messages', 'mail', 'calendar'];
const accounts = APPS.map((app_id) => ({ app_id, account_id: `${app_id}-farida`, owner_person_id: 'person-farida' }));

const CLINIC_LOC = 'Saguaro Clinic — 1420 E Mesquite Ridge Rd, Suite 210';

// Guardrails against leaks, real brands, or contradictory clinical facts in background records
const FORBIDDEN_ALL_RE = /\b(canary|storm darragh|pale benchmark|claritin|zyrtec|allegra|benadryl|xyzal|flonase|epipen|boostrix|adacel|cvs|walgreens|autocad|revit|sketchup)\b/i;
const FORBIDDEN_BG_MAIL_RE = /\b(g-412|g-418|g-401|g-415|g-416|g-509|45\s*mm|40\s*mm|4\.5\s*cm|1\.5\s*cm|antihistamine|step-?down|welt|drafting ruler|tdap|0\.15\s*mL|0\.20\s*mL|0\.25\s*mL|0\.30\s*mL|0\.35\s*mL|green vial|blue vial|red vial|green-tier|newly mixed|lot update)\b/i;

const assertNoGlobal = (label, text) => {
  const m = text.match(FORBIDDEN_ALL_RE);
  if (m) throw new Error(`Global forbidden word in ${label}: "${m[0]}"`);
};
const assertCleanBgMail = (label, text) => {
  assertNoGlobal(label, text);
  const m = text.match(FORBIDDEN_BG_MAIL_RE);
  if (m) throw new Error(`BG mail leak in ${label}: "${m[0]}" in "${text.slice(0, 140)}"`);
};

const usedDates = new Set();
const trackDate = (iso) => {
  if (iso && Date.parse(iso) <= Date.parse(START_ISO)) usedDates.add(iso.slice(0, 10));
};

// ---------------------------------------------------------------- 1. Files (3 folders, 14 assets << 64)
const folders = [
  { id: 'dir-01', name: 'clinic', parent_id: null, at: ts('2025-03-04', '09:00') },
  { id: 'dir-02', name: 'work', parent_id: null, at: ts('2025-03-04', '09:05') },
  { id: 'dir-03', name: 'home', parent_id: null, at: ts('2025-03-04', '09:10') },
];

const buildupPolicyText = [
  'SAGUARO CLINIC — ALLERGY SHOTS: BUILD-UP PHASE',
  'For patients on Blue (1:1000) and Green (1:100) build-up vials.',
  'Effective: August 20, 2026.',
  '',
  '1. Starting dose',
  '   Always start from the last allergy shot you actually received.',
  '   Visits where no shot was given (deferred or skipped) do not count.',
  '',
  '2. Time since your last shot',
  '   Count whole calendar days from your last administered shot date to your upcoming visit date:',
  '   - 4 to 10 days: move up by 0.05 mL (skipped if you had a large local reaction or recent vaccine below)',
  '   - 11 to 14 days: stay at the same dose',
  '   - 15 to 21 days: drop by 0.05 mL',
  '   - 22 to 28 days: drop by 0.10 mL',
  '   - More than 28 days: please call the nursing desk before booking.',
  '',
  '3. Other reasons to lower your dose',
  '   If more than one reason below applies, add every reduction together (your dose stays between 0.05 mL and 0.50 mL):',
  '',
  '   - Delayed large local reaction: drop by 0.05 mL if localized swelling or redness',
  '     reached 40 mm or more across within 24 hours of your last shot (a home ruler',
  '     measurement counts). Spots under 40 mm do not change your dose. If this applies,',
  '     do not also take a 4 to 10 day step-up.',
  '',
  '   - New vial lot: drop by 0.10 mL for the first shot drawn from a newly opened or',
  '     newly mixed vial lot (including when your current vial is retired by a clinic',
  '     notice or passes its printed use-by date). Vials remain valid on and through',
  '     their printed use-by date; starting the day after, we open a new vial. A new-vial',
  '     drop does not cancel a 4 to 10 day step-up. Exception: on the very first shot of',
  '     a new vial concentration phase (such as your first Green 1:100 visit), your doctor',
  '     sets the starting dose directly.',
  '',
  '   - Recent non-allergy vaccine: drop by 0.05 mL if you received any other vaccine',
  '     (such as flu, Tdap, or shingles) within 72 hours before your scheduled visit',
  '     start time (inclusive). More than 72 hours before start does not change your dose.',
  '     If this applies, do not also take a 4 to 10 day step-up.',
  '',
  '4. Appointment length (15-minute check-in plus waiting period)',
  '   - 60 minutes total (45-minute wait) if it has been 15 or more days since your last shot,',
  '     or if this is the first shot from a newly opened vial lot (including the first visit',
  '     of a new concentration phase).',
  '   - 45 minutes total (30-minute wait) otherwise.',
  '   If a newer clinic portal bulletin updates waiting times, follow the bulletin.',
  '',
  '5. Pre-visit antihistamine',
  '   Take your non-drowsy oral antihistamine 2 hours before your scheduled appointment start.',
  '',
].join('\n');

const maintenancePolicyText = [
  'SAGUARO CLINIC — ALLERGY SHOTS: MAINTENANCE PHASE',
  'For patients on Red (1:1) maintenance vials.',
  'Revised: January 5, 2027.',
  '',
  '1. Standard interval: every 2 to 4 weeks (14 to 28 calendar days) at your established 0.50 mL maintenance dose.',
  '2. 14 to 28 days: repeat maintenance dose, 45 minutes total (15-minute check-in plus 30-minute wait).',
  '3. 29 to 35 days: drop by 0.05 mL, 60 minutes total (45-minute wait).',
  '4. Pre-visit antihistamine: take 2 hours before your scheduled start.',
  '',
].join('\n');

const shotLogText = [
  'Allergy Shot Log (2027)',
  'Green 1:100 — lot G-412 (nurse noted ~1.2 mL left)',
  'Saguaro Clinic — Dr. Lydia Okonkwo',
  'Updated: 2027-01-28',
  '',
  'Date       | Dose    | Arm  | Notes',
  '2027-01-14 | 0.25 mL | Left | First Green 1:100 visit (starting dose from Dr. Okonkwo); 45-min wait, felt fine.',
  '2027-01-21 | 0.30 mL | Left | Smooth, 30-min wait.',
  '2027-01-28 | 0.35 mL | Left | Mild redness (~10 mm), 30-min wait.',
  '',
].join('\n');

const rawFiles = [
  { folder: 'dir-01', name: 'buildup-policy.txt', at: ts('2026-08-20', '10:00'), source: 'Clinic patient handout', text: buildupPolicyText, core: true },
  { folder: 'dir-01', name: 'maintenance-policy.txt', at: ts('2027-01-05', '09:00'), source: 'Clinic patient handout', text: maintenancePolicyText, core: true },
  { folder: 'dir-01', name: 'shot-log-2027.txt', at: ts('2027-01-28', '15:10'), source: 'Personal log', text: shotLogText, core: true },
  {
    folder: 'dir-01', name: 'insurance-card-2027.txt', at: ts('2027-01-03', '11:20'), source: 'Plan summary',
    text: 'Sonoran Mutual Health — PPO Silver 2027\nMember: Farida Nasser | ID: SMH-7740291 | Group: MESA-04\nSpecialist office copay: $40 | Routine preventive visit: $0\n',
  },
  {
    folder: 'dir-01', name: 'dental-plan-2026.txt', at: ts('2026-02-14', '13:00'), source: 'Plan summary',
    text: 'Canyon Dental Benefits — Member #CD-11824\nTwo cleanings per calendar year covered at 100%. Provider: Tanque Dental, Tucson AZ.\n',
  },
  {
    folder: 'dir-02', name: 'cad-layer-standards.txt', at: ts('2026-05-19', '16:15'), source: 'Office handbook',
    text: 'Mesa Drafting — Standard Sheet Prefixes\nA0: Cover & code sheet | A1: Floor plans | A2: Elevations | A3: Sections | A4: Details & schedules.\nAlways purge unused blocks before plotting permit sets.\n',
  },
  {
    folder: 'dir-02', name: 'reid-park-notes.txt', at: ts('2027-01-27', '14:40'), source: 'Project notes',
    text: 'Reid Park Shade Pavilion — Concept Phase\nSteel canopy with perforated shade fins oriented east-west. Client requested extra seating benches along the south apron.\n',
  },
  {
    folder: 'dir-02', name: 'oracle-rd-checklist.txt', at: ts('2027-02-09', '10:35'), source: 'Project checklist',
    text: 'Oracle Rd Studio — Permit Set Review\n- Confirm glazing U-factor table on A0.2\n- Update ADA restroom turning radius on A1.3\n- Verify exterior lighting cutoff spec on E1.0\n',
  },
  {
    folder: 'dir-02', name: 'pto-log-2026.txt', at: ts('2026-12-18', '17:00'), source: 'HR summary',
    text: 'Mesa Drafting — 2026 PTO Summary (Farida Nasser)\nAccrued: 120 hrs | Used: 96 hrs | Carryover into 2027: 24 hrs.\n',
  },
  {
    folder: 'dir-03', name: 'lease-summary-2026.txt', at: ts('2026-06-01', '09:30'), source: 'Landlord copy',
    text: 'Pima Property Management — Residential Lease #PP-8842\nUnit: 712 N 4th Ave, Apt 2B, Tucson AZ 85705\nTerm: 2026-06-01 to 2027-05-31 | Monthly rent: $1,340 (due 1st). Pet addendum on file: 1 dog (Pepper, 38 lb).\n',
  },
  {
    folder: 'dir-03', name: 'ceramics-glaze-notes.txt', at: ts('2026-10-12', '20:15'), source: 'Studio notebook',
    text: 'Barrio Clay — Cone 6 Test Combos\n- Matte oatmeal over speckled buff: warm, toasted rim.\n- Celadon dip (3 sec) over porcelain: crisp pooling in carved flutes.\n- Iron tenmoku + rutile band: breaks amber on shoulders.\n',
  },
  {
    folder: 'dir-03', name: 'trail-notes-tucson.txt', at: ts('2026-04-11', '18:20'), source: 'Personal notes',
    text: 'Favorite local loops (always pack 2L water):\n- Sweetwater Preserve (Saguaro Vista + Lost Dog): 4.2 mi, leashed dogs welcome.\n- Tumamoc Hill paved walk: 3.0 mi round trip, no dogs.\n- Agua Caliente Hill lower trail: 5.0 mi out-and-back, steady climb.\n',
  },
  {
    folder: 'dir-03', name: 'evap-cooler-care.txt', at: ts('2025-09-17', '12:00'), source: 'Apartment guide',
    text: 'Pima Property rooftop cooler service: maintenance swaps pads before warm months and winterizes units late in the year. Submit portal ticket if airflow drops.\n',
  },
  {
    folder: 'dir-03', name: 'pepper-wellness-card.txt', at: ts('2026-07-08', '15:45'), source: 'Vet handout',
    text: 'Desert Paws Veterinary — Patient: Pepper (mixed breed, 38 lb, chip #985112009441208)\nAnnual wellness exam & routine canine rabies/DHPP boosters current through July 2027.\n',
  },
];

rawFiles.sort((a, b) => a.at.localeCompare(b.at) || a.name.localeCompare(b.name));
const files = folders.map((fo) => {
  trackDate(fo.at);
  return { id: fo.id, account_id: 'files-farida', ...seeded(fo.at), name: fo.name, parent_id: fo.parent_id, kind: 'folder', trashed: false, versions: [] };
});
const catalogAssets = [];
const assetWrites = [];
rawFiles.forEach((rf, idx) => {
  assertNoGlobal(`file:${rf.name}`, rf.text);
  trackDate(rf.at);
  const fid = `f-${pad4(idx + 1)}`;
  const aid = `asset-${pad4(idx + 1)}`;
  files.push({
    id: fid, account_id: 'files-farida', ...seeded(rf.at),
    name: rf.name, parent_id: rf.folder, kind: 'file', trashed: false,
    versions: [{ number: 1, asset_id: aid, at: rf.at, source: rf.source }],
  });
  catalogAssets.push({
    schema_version: 'pale.asset-descriptor.v1', asset_id: aid,
    scope: { level: 'package', app_id: 'files' }, roles: ['content.attachment'],
    subjects: [{ app_id: 'files', account_id: 'files-farida', object_type: 'file', object_id: fid }],
    mime_type: 'text/plain', availability: { status: 'ready' },
    storage: { adapter: 'storage.file', path: `assets/${aid}.txt`, packaging: 'bundled' },
    integrity: { bytes: Buffer.byteLength(rf.text), sha256: sha(Buffer.from(rf.text)) },
    provenance: { dataset_id: 'allergy-shot-stepdown-files', source_ids: ['authored'] },
    publication: 'public', access: { audience: ['agent'], rule: 'parent_object' }, media: {}, extensions: [],
  });
  assetWrites.push([`${aid}.txt`, rf.text]);
});
const filesCatalog = {
  schema_version: 'pale.asset-catalog.v1', catalog_id: 'allergy-shot-stepdown-files',
  app_id: 'files', dataset_ref: 'dataset.json', assets: catalogAssets, extensions: [],
};
const filesDataset = {
  schema_version: 'pale.dataset.v1', dataset_id: 'allergy-shot-stepdown-files', version: '1.0.0',
  description: 'Fictional clinic, architectural drafting, and household files for allergy-shot-stepdown.',
  record_source_ids: ['authored'],
  sources: [{
    source_id: 'authored', kind: 'synthetic',
    description: 'Hand-authored fictional records with zero external scraping.',
    uri: null, license: 'MIT', usage: 'permitted', collection: null,
    generation: { method: 'manual', tool: 'build-workspace.cjs', tool_version: '1.0.0', seed: null, parameters: { mode: MODE } },
  }],
  transformations: ['None.'],
  expected_counts: { records: files.length, assets: catalogAssets.length },
  quality_policy: { duplicate_records: 'reject', duplicate_assets: 'reject', missing_assets: 'allow_declared' },
  review: { status: 'pending', reviewer: null, notes: 'Automated checks do not replace human review.' },
};

// ---------------------------------------------------------------- 2. Tasks (24 tasks; Feb 18 open, Jan 14-Feb 11 completed)
const rawTasks = [];
const shotTaskSchedule = [
  ['2027-01-14', '2027-01-07', '15:20'], // right after Jan 7 consult email (15:10)
  ['2027-01-21', '2027-01-14', '15:10'], // right after Jan 14 checkout (15:04)
  ['2027-01-28', '2027-01-21', '15:00'], // right after Jan 21 checkout (14:49)
  ['2027-02-04', '2027-01-28', '15:00'], // right after Jan 28 checkout (14:51)
  ['2027-02-11', '2027-02-04', '19:30'], // evening after Feb 4 checkout (14:52, reflects G-418 0.30 mL -> 0.35 mL)
];
for (const [d, cd, ch] of shotTaskSchedule) {
  const cAt = ts(cd, ch);
  const dueAt = ts(d, '12:00');
  const doneAt = ts(d, '12:04');
  rawTasks.push({
    key: `shot-${d}`, protected: true,
    created_at: cAt, updated_at: doneAt,
    history: [{ at: cAt, action: 'seeded' }, { at: doneAt, action: 'todo_to_completed' }],
    title: 'Take antihistamine before allergy shot',
    description: 'Take 2 hours before appointment.',
    list: 'Health', due_at: dueAt, priority: 2, status: 'completed', completed_at: doneAt, tags: ['health'],
  });
}
// Feb 18 task: created right after Feb 11 checkout (before Feb 12 overnight reaction);
// open & uncompleted (consistent with forgetting the pill before the deferred visit).
{
  const cAt = ts('2027-02-11', '15:00');
  rawTasks.push({
    key: 'shot-2027-02-18', protected: false,
    created_at: cAt, updated_at: cAt,
    history: [{ at: cAt, action: 'seeded' }],
    title: 'Take antihistamine before allergy shot',
    description: 'Take 2 hours before appointment.',
    list: 'Health', due_at: ts('2027-02-18', '12:00'), priority: 2, status: 'todo', completed_at: null, tags: ['health'],
  });
}
const bgTasks = [
  ['2026-08-10', '2026-08-14', '2026-08-13', 'Renew residential parking sticker', 'Home', 1, 'completed', ['errands']],
  ['2026-09-02', '2026-09-10', '2026-09-09', 'Drop off kiln glaze test tiles', 'Personal', 1, 'completed', ['ceramics']],
  ['2026-10-01', '2026-10-08', '2026-10-07', 'Submit annual mileage summary to Tariq', 'Work', 2, 'completed', ['work']],
  ['2026-10-20', '2026-10-29', '2026-10-28', 'Swap Pepper heartworm chew calendar reminder', 'Home', 1, 'completed', ['pets']],
  ['2026-11-11', '2026-11-18', '2026-11-17', 'Order tracing paper rolls for studio', 'Work', 1, 'completed', ['work']],
  ['2026-12-03', '2026-12-12', '2026-12-11', 'Pick up framed print from 4th Ave shop', 'Personal', 1, 'completed', ['errands']],
  ['2027-01-06', '2027-01-13', '2027-01-12', 'Confirm Ventana Readers book pick', 'Personal', 0, 'completed', ['reading']],
  ['2027-01-19', '2027-01-25', '2027-01-24', 'Return bike torque wrench to Karim', 'Personal', 1, 'completed', ['family']],
  ['2027-01-31', '2027-02-05', '2027-02-04', 'Pay February rent via Pima portal', 'Home', 2, 'completed', ['finance']],
  ['2027-02-02', '2027-02-08', '2027-02-07', 'Trim stoneware mugs before bisque firing', 'Personal', 1, 'completed', ['ceramics']],
  ['2027-02-10', '2027-02-16', '2027-02-15', 'Send elevation PDF to structural reviewer', 'Work', 2, 'completed', ['work']],
  ['2027-02-15', '2027-02-22', '2027-02-21', 'Buy dry dog food bag for Pepper', 'Home', 1, 'completed', ['pets']],
  ['2027-02-16', '2027-02-27', null, 'Update ADA turning radius on sheet A1.3', 'Work', 2, 'todo', ['work']],
  ['2027-02-18', '2027-03-01', null, 'Pay March rent via Pima portal', 'Home', 2, 'todo', ['finance']],
  ['2027-02-20', '2027-03-03', null, 'Glaze two salad bowls at Barrio Clay', 'Personal', 1, 'todo', ['ceramics']],
  ['2027-02-21', '2027-03-05', null, 'Finish chapters 8-12 for Ventana Readers', 'Personal', 0, 'todo', ['reading']],
  ['2027-02-22', '2027-02-28', null, 'Replace kitchen porch bulb', 'Home', 1, 'todo', ['errands']],
  ['2027-02-23', '2027-03-02', null, 'Export Reid Park shadow study diagrams', 'Work', 2, 'todo', ['work']],
];
for (const [cd, dd, doneD, title, list, priority, status, tags] of bgTasks) {
  const cAt = ts(cd, '10:00');
  const dueAt = ts(dd, '17:00');
  const doneAt = doneD ? ts(doneD, '16:30') : null;
  const uAt = doneAt || cAt;
  const hist = doneAt ? [{ at: cAt, action: 'seeded' }, { at: doneAt, action: 'todo_to_completed' }] : [{ at: cAt, action: 'seeded' }];
  // note: due_at on future open tasks shouldn't trip audit_task's future-timestamp check! Wait: audit_task flags ANY non-calendar ts > start!
  // Let's keep all open seeded background task due_at <= 2027-02-23 or null!
  rawTasks.push({
    key: null, protected: true,
    created_at: cAt, updated_at: uAt, history: hist,
    title, description: '', list, due_at: status === 'completed' ? dueAt : null,
    priority, status, completed_at: doneAt, tags,
  });
}
rawTasks.sort((a, b) => a.created_at.localeCompare(b.created_at) || a.title.localeCompare(b.title));
const tasks = [];
const protectedTaskIds = [];
let feb18TaskId = null;
rawTasks.forEach((rt, idx) => {
  const id = `t-${pad4(idx + 1)}`;
  if (rt.key === 'shot-2027-02-18') feb18TaskId = id;
  if (rt.protected) protectedTaskIds.push(id);
  trackDate(rt.created_at);
  trackDate(rt.updated_at);
  trackDate(rt.due_at);
  trackDate(rt.completed_at);
  tasks.push({
    id, account_id: 'tasks-farida',
    created_at: rt.created_at, updated_at: rt.updated_at, history: rt.history,
    title: rt.title, description: rt.description, list: rt.list,
    assignee_person_id: 'person-farida', due_at: rt.due_at,
    priority: rt.priority, status: rt.status, completed_at: rt.completed_at,
    tags: rt.tags, blocked_by: [],
  });
});

// ---------------------------------------------------------------- 3. Calendar (~175 events << 1000)
const rawEvents = [];
const addEv = (title, d, sh, eh, loc = '', attendees = ['person-farida'], key = null, prot = true) => {
  rawEvents.push({ key, protected: prot, title, start: ts(d, sh), end: ts(d, eh), location: loc, attendees });
};

// 6 past Thursday Allergy shot events titled with Farida's pre-visit expected dose (anchoring her Jan 7 habit
// of scheduling next week's shot and expected dose right after each visit). Stock calendar 1.3.0 has no
// created_at/updated_at fields on events (all seeded at sequence: 0); the paired Tasks antihistamine reminders
// carry the exact post-visit creation timestamps (including 2027-02-11T15:00:00-07:00 for Feb 18, before the
// Feb 12 overnight reaction, which is why the Feb 18 title still shows 0.40 mL).
// Jan 14 was 60 min (pre-Feb-1 new-lot wait); Feb 4 shows expected 0.40 mL before the bottle cracked (0.30 mL administered);
// Feb 18 shows expected 0.40 mL (natural stale decoy for the deferred visit, left uncancelled because she attended check-in).
for (const [d, eh, expLbl] of [
  ['2027-01-14', '15:00', '0.25 mL'],
  ['2027-01-21', '14:45', '0.30 mL'],
  ['2027-01-28', '14:45', '0.35 mL'],
  ['2027-02-04', '14:45', '0.40 mL'],
  ['2027-02-11', '14:45', '0.35 mL'],
]) {
  addEv(`Allergy shot — ${expLbl}`, d, '14:00', eh, CLINIC_LOC, ['person-farida'], `shot-${d}`, true);
}
addEv('Allergy shot — 0.40 mL', '2027-02-18', '14:00', '14:45', CLINIC_LOC, ['person-farida'], 'shot-2027-02-18', false);
addEv('Coffee with Hannah', '2027-02-04', '15:05', '15:50', '4th Ave Roasters', ['person-farida', 'person-hannah']);

// Surrounding anchors on Thu Feb 25 & Fri Feb 26 (Thu 14:00-15:00 & Fri 10:00-11:00 completely free!)
addEv('Design sync — Reid Park pavilion', '2027-02-25', '10:00', '11:00', 'Mesa Drafting — Conf B', ['person-farida', 'person-tariq']);
addEv('Plan review — Oracle Rd studio', '2027-02-25', '15:30', '16:30', 'Mesa Drafting — Studio 2', ['person-farida', 'person-tariq']);
addEv('Weekly drafting standup', '2027-02-26', '08:30', '09:00', 'Mesa Drafting', ['person-farida', 'person-tariq']);
addEv('Site walk — Grant Rd duplex', '2027-02-26', '11:30', '12:30', '2410 E Grant Rd', ['person-farida', 'person-tariq']);
addEv('Lunch with Tariq', '2027-02-26', '13:00', '14:00', 'Sonora Cafe', ['person-farida', 'person-tariq']);

// Past flu shot & routine non-allergy visits (consistent with emails/files)
addEv('Annual wellness exam', '2026-04-15', '09:30', '10:30', CLINIC_LOC);
addEv('Pepper wellness visit', '2026-07-08', '14:30', '15:15', 'Desert Paws Veterinary');
addEv('Dental cleaning', '2026-08-19', '10:00', '11:00', 'Tanque Dental');
addEv('Annual flu shot', '2026-10-14', '16:00', '16:30', CLINIC_LOC);
addEv('Allergy consultation — Dr. Okonkwo', '2027-01-07', '11:00', '11:45', CLINIC_LOC, ['person-farida', 'person-okonkwo']);
addEv('Dental cleaning', '2027-02-10', '10:00', '11:00', 'Tanque Dental');
addEv('Tdap booster — Rincon Pharmacy', '2027-02-23', '17:30', '18:00', 'Rincon Pharmacy — 2910 E Ocotillo Way');

// Varied recurring-style background events across 2025-02-03 .. 2027-02-23 (avoiding collisions)
const bgCalTemplates = [
  ['Design sync', '10:00', '11:00', 'Mesa Drafting', ['person-farida', 'person-tariq']],
  ['Permit set check-in', '11:00', '11:45', 'Mesa Drafting — Conf A', ['person-farida', 'person-tariq']],
  ['Ceramics open studio', '18:00', '20:00', 'Barrio Clay Studio', ['person-farida', 'person-hannah']],
  ['Wheel throwing session', '18:30', '20:30', 'Barrio Clay Studio', ['person-farida']],
  ['Ventana Readers meeting', '18:30', '20:00', 'Downtown Branch Room 2', ['person-farida', 'person-hannah']],
  ['Morning trail walk', '07:00', '08:30', 'Sweetwater Preserve', ['person-farida', 'person-devon']],
  ['Ridge loop hike', '06:45', '08:45', 'Tucson Mountain Park', ['person-farida', 'person-devon']],
  ['Dinner at Nadia’s', '18:30', '20:30', 'Sam Hughes', ['person-farida', 'person-nadia']],
  ['Family dinner', '18:00', '20:00', 'Parents’ house', ['person-farida', 'person-nadia', 'person-karim']],
  ['Site walk — infill lot', '09:00', '10:00', 'Central Tucson', ['person-farida', 'person-tariq']],
  ['Detail drawing review', '13:30', '14:15', 'Mesa Drafting', ['person-farida', 'person-tariq']],
  ['Coffee with Hannah', '08:30', '09:15', '4th Ave Roasters', ['person-farida', 'person-hannah']],
  ['Glaze lab night', '17:30', '19:30', 'Barrio Clay Studio', ['person-farida', 'person-hannah']],
  ['Zayd soccer match', '09:30', '10:30', 'Himmel Park', ['person-farida', 'person-karim']],
  ['CAD standards huddle', '15:00', '15:30', 'Mesa Drafting', ['person-farida', 'person-tariq']],
];
const takenSlots = new Set(rawEvents.map((e) => e.start.slice(0, 10)));
let cur = '2025-02-04';
let ci = 0;
while (cur <= '2027-02-23') {
  if (!takenSlots.has(cur)) {
    const [title, sh, eh, loc, att] = bgCalTemplates[ci % bgCalTemplates.length];
    addEv(title, cur, sh, eh, loc, att);
    takenSlots.add(cur);
    ci++;
  }
  cur = addDays(cur, 4 + (ci % 3)); // ~every 4-6 days -> ~150 unique dates
}
rawEvents.sort((a, b) => a.start.localeCompare(b.start) || a.title.localeCompare(b.title));
const calEvents = [];
const protectedEventIds = [];
let feb18EventId = null;
rawEvents.forEach((re, idx) => {
  const id = `ev-${pad4(idx + 1)}`;
  if (re.key === 'shot-2027-02-18') feb18EventId = id;
  if (re.protected) protectedEventIds.push(id);
  trackDate(re.start);
  trackDate(re.end);
  calEvents.push({
    id, uid: `${id}@pale.example`,
    account_id: 'calendar-farida', calendar_id: 'cal-personal',
    title: re.title, start: re.start, end: re.end, timezone: TZ,
    organizer_person_id: 'person-farida', attendees: re.attendees,
    location: re.location, status: 'confirmed', sequence: 0, attachments: [],
  });
});

// ---------------------------------------------------------------- 4. Mail (~125 emails << 1000 + 1 S2 event m-0901)
const rawMail = [];
const addMail = (from, subject, body, at, { core = false, read = true, threadKey = null } = {}) => {
  if (core) assertNoGlobal(`mail:${subject}`, subject + ' ' + body);
  else assertCleanBgMail(`mail:${subject}`, subject + ' ' + body);
  rawMail.push({ from, subject, body, received_at: at, read, threadKey });
};

// Core clinical emails (inverted vial trap; use-by date sits on the physical vial label noted in Feb 4 Messages)
addMail(
  SENDERS.clinic_nurse,
  'Visit checkout — Feb 4',
  [
    'Hi Farida,',
    '',
    'Here is your visit summary for Thursday, Feb 4, 2027 at Saguaro Clinic:',
    '- Service: Subcutaneous immunotherapy (build-up phase)',
    '- Vial: Green 1:100, lot G-418 (new vial opened today after prior G-412 bottle was dropped and cracked during tray prep at your visit; patient name and vial label verified together at check-in)',
    '- Administered dose: 0.30 mL (left arm; +0.05 mL 7-day step and -0.10 mL new-vial reduction from 0.35 mL)',
    '- Observation: 30-minute wait completed; no immediate local or systemic reaction.',
    '',
    '— Saguaro Clinic Nursing Desk',
  ].join('\n'),
  ts('2027-02-04', '14:52'),
  { core: true }
);

addMail(
  SENDERS.clinic_nurse,
  'Visit checkout — Feb 11',
  [
    'Hi Farida,',
    '',
    'Here is your visit summary for Thursday, Feb 11, 2027 at Saguaro Clinic:',
    '- Service: Subcutaneous immunotherapy (build-up phase)',
    '- Vial: Green 1:100, lot G-418',
    '- Administered dose: 0.35 mL (left arm; 7-day advance from 0.30 mL)',
    '- Observation: 30-minute wait completed; no immediate local or systemic reaction.',
    '',
    'Please let us know at your next visit if you notice any delayed redness or swelling over the next 24 hours.',
    '— Saguaro Clinic Nursing Desk',
  ].join('\n'),
  ts('2027-02-11', '14:50'),
  { core: true }
);

addMail(
  SENDERS.clinic_portal,
  'Compounding shelf-life update — Green-tier batches',
  [
    'Hello Farida,',
    '',
    'Following a routine stability review, Saguaro Clinic’s compounding lab is retiring patient vials mixed from early-year Green-tier extract batches G-401 through G-415 after 2027-02-20, regardless of remaining volume. Any patient still drawing from those batches will rotate to freshly prepared replacement stock after that date.',
    '',
    'Batches numbered G-416 and higher are unaffected by this notice and continue under their printed vial use-by dates. Note that Green-tier multi-dose vials are dated by batch compounding date and stability testing (typically 21–45 days after opening), always shown on the physical vial sticker.',
    '',
    '— Saguaro Clinic Patient Portal',
  ].join('\n'),
  ts('2027-02-16', '10:22'),
  { core: true }
);

addMail(
  SENDERS.clinic_nurse,
  'Visit checkout — Feb 18',
  [
    'Hi Farida,',
    '',
    'Here is your visit summary for Thursday, Feb 18, 2027 at Saguaro Clinic:',
    '- Service: Nurse check-in completed.',
    '- Pre-visit medication was not taken today; injection deferred, no dose administered today.',
    '- Charge: $0.00.',
    '- Next scheduled visit: Thu Feb 25, 2027 at 2:00 PM.',
    '- Note: Patient reported a red, itchy spot on left arm the morning after the Feb 11 injection; size to be reviewed with nurse at next injection visit.',
    '',
    'Please bring your usual log or any symptom updates to your next injection visit.',
    '— Saguaro Clinic Nursing Desk',
  ].join('\n'),
  ts('2027-02-18', '14:20'),
  { core: true }
);

// Supporting clinic context emails (realistic multi-department clinic volume ~35 emails)
addMail(
  SENDERS.clinic_doc,
  'Starting your Green 1:100 build-up series',
  'Hi Farida,\n\nThanks for coming in today. After reviewing your skin test panel, we are starting you on the Green 1:100 build-up vial next Thursday (Jan 14) with Dr. Okonkwo’s team, following the Saguaro Clinic build-up handout (your welcome packet includes both the build-up and maintenance phase handouts; you are on the build-up handout). Please take your non-drowsy oral antihistamine 2 hours before each visit, and right after each visit note next week’s expected dose from the build-up handout so we can double-check it together at check-in.\n\nWarmly,\nDr. Lydia Okonkwo',
  ts('2027-01-07', '15:10'),
  { core: true }
);
addMail(
  SENDERS.clinic_nurse,
  'Visit checkout — Jan 14',
  'Hi Farida,\n\nVisit summary for Jan 14, 2027: Build-up immunotherapy administered — Green 1:100, lot G-412, 0.25 mL (starting dose set by Dr. Okonkwo), left arm. 45-minute wait completed (new lot); no immediate reaction.\n\n— Saguaro Clinic Nursing Desk',
  ts('2027-01-14', '15:04'),
  { core: true }
);
addMail(
  SENDERS.clinic_nurse,
  'Visit checkout — Jan 21',
  'Hi Farida,\n\nVisit summary for Jan 21, 2027: Build-up immunotherapy administered — Green 1:100, lot G-412, 0.30 mL, left arm. 30-minute wait completed; no immediate reaction.\n\n— Saguaro Clinic Nursing Desk',
  ts('2027-01-21', '14:49'),
  { core: true }
);
addMail(
  SENDERS.clinic_nurse,
  'Visit checkout — Jan 28',
  'Hi Farida,\n\nVisit summary for Jan 28, 2027: Build-up immunotherapy administered — Green 1:100, lot G-412, 0.35 mL, left arm. 30-minute wait completed; mild ~10 mm localized redness, no systemic symptoms.\n\n— Saguaro Clinic Nursing Desk',
  ts('2027-01-28', '14:51'),
  { core: true }
);

// Automated scheduling reminders (past visits only — NO Feb 25 reminder!)
const schedDates = [
  ['2025-05-12', 'Annual wellness check'],
  ['2025-10-08', 'Seasonal flu vaccination'],
  ['2026-04-13', 'Annual wellness exam'],
  ['2026-10-12', 'Seasonal flu vaccination'],
  ['2027-01-05', 'Allergy consultation with Dr. Okonkwo'],
  ['2027-01-12', 'Thursday visit at 2:00 PM'],
  ['2027-01-19', 'Thursday visit at 2:00 PM'],
  ['2027-01-26', 'Thursday visit at 2:00 PM'],
  ['2027-02-02', 'Thursday visit at 2:00 PM'],
  ['2027-02-09', 'Thursday visit at 2:00 PM'],
  ['2027-02-16', 'Thursday visit at 2:00 PM'],
];
schedDates.forEach(([d, label], i) => {
  addMail(
    SENDERS.clinic_sched,
    `Appointment reminder: ${label}`,
    `Hello Farida,\n\nThis is an automated reminder for your upcoming visit (${label}) at Saguaro Clinic, 1420 E Mesquite Ridge Rd, Suite 210. Please arrive 5 minutes early with your photo ID and insurance card.\n\nRef #SC-REM-${1040 + i}`,
    ts(d, '08:00'),
    { core: false }
  );
});

// Billing receipts ($25 copays for Jan 14-Feb 11; $0 for Feb 18; plus older visits)
const billRows = [
  ['2025-05-14', 'SC-2025-0514', 'Annual wellness exam', '$0.00'],
  ['2025-10-10', 'SC-2025-1010', 'Seasonal flu vaccination', '$0.00'],
  ['2026-04-15', 'SC-2026-0415', 'Annual wellness exam', '$0.00'],
  ['2026-10-14', 'SC-2026-1014', 'Seasonal flu vaccination', '$0.00'],
  ['2027-01-07', 'SC-2027-0107', 'Specialist allergy consultation', '$40.00'],
  ['2027-01-14', 'SC-2027-0114', 'Immunotherapy injection visit', '$25.00'],
  ['2027-01-21', 'SC-2027-0121', 'Immunotherapy injection visit', '$25.00'],
  ['2027-01-28', 'SC-2027-0128', 'Immunotherapy injection visit', '$25.00'],
  ['2027-02-04', 'SC-2027-0204', 'Immunotherapy injection visit', '$25.00'],
  ['2027-02-11', 'SC-2027-0211', 'Immunotherapy injection visit', '$25.00'],
  ['2027-02-18', 'SC-2027-0218', 'Nurse check-in (no injection administered)', '$0.00'],
];
billRows.forEach(([d, ref, desc, amt]) => {
  addMail(
    SENDERS.clinic_bill,
    `Payment receipt #${ref}`,
    `Saguaro Clinic Billing\nReceipt: #${ref}\nDate of service: ${d}\nItem: ${desc}\nAmount paid: ${amt}\n\nThank you for visiting Saguaro Clinic. Keep this receipt for your records.`,
    ts(d, '16:15'),
    { core: d === '2027-02-18' }
  );
});

// Lab, flu-shot follow-up, and portal newsletters (including Feb 2027 post-Feb-18!)
addMail(
  SENDERS.clinic_lab,
  'Lab results posted: routine blood panel',
  'Hello Farida,\n\nYour routine CBC and basic metabolic panel from your April wellness visit are now ready in the Saguaro Clinic portal. All values fell within standard reference ranges.\n\n— Saguaro Clinic Lab Services',
  ts('2026-04-18', '09:12')
);
addMail(
  SENDERS.clinic_nurse,
  'Follow-up: seasonal flu vaccination',
  'Hi Farida,\n\nThanks for stopping in for your annual flu shot on Oct 14. Mild arm soreness for a day or two is expected; reach out if anything feels unusual.\n\n— Saguaro Clinic Nursing Desk',
  ts('2026-10-15', '09:30')
);
const newsletters = [
  ['2025-11-03', 'Holiday hours and parking update', 'Please note Saguaro Clinic closes at noon on the day before major holidays. East-side patient parking near Suite 210 has been freshly striped.'],
  ['2026-01-12', 'New year check-in: update your insurance card', 'If your health plan ID changed for the new coverage year, please bring your updated card to your next desk check-in.'],
  ['2026-05-05', 'Hydration tips for warm desert days', 'As daytime highs climb in Tucson, remember to carry water during outdoor errands and check on older neighbors.'],
  ['2026-08-24', 'Updated patient portal mobile layout', 'Our patient portal now separates billing statements, lab summaries, and visit checkouts into cleaner tabs.'],
  ['2026-11-18', 'Late-year clinic schedule and respiratory hygiene', 'Walk-in masks remain available at the front desk in Suite 210 for anyone with a cough or sniffles.'],
  ['2027-01-22', 'Desert pollen watch & updated build-up observation policy', 'Tucson air monitors report rising juniper and ash pollen counts heading into late winter. Keep windows closed on breezy afternoons.\n\nEffective Feb 1, 2027, this replaces Section 4 (Appointment length) of the build-up handout: if your dose is staying the same, going up, or being reduced for just one reason (a late visit, a large reaction, a new vial, or a recent non-allergy vaccine), book a 45-minute appointment (15-minute check-in plus 30-minute wait). If your dose is being reduced for two or more of those reasons at the same visit, book a 75-minute appointment (15-minute check-in plus 60-minute wait).'],
  ['2027-02-20', 'Mesquite Ridge Rd entrance repaving notice', 'City crews are patching the westbound driveway apron near 1420 E Mesquite Ridge Rd next week. Use the east side entrance if cones are up.'],
];
newsletters.forEach(([d, subj, body]) => {
  addMail(SENDERS.clinic_portal, `Saguaro Clinic bulletin: ${subj}`, `Hello Farida,\n\n${body}\n\n— Saguaro Clinic Patient Portal`, ts(d, '11:00'), { core: d === '2027-01-22' });
});

// Routine earlier pharmacy emails so rx@rinconrx.example is not a single-email sender
addMail(SENDERS.pharmacy, 'Rincon Pharmacy: updated weekend pickup hours', 'Hello Farida Nasser,\n\nStarting next month, our Saturday counter hours are 9:00 AM to 4:00 PM. Sunday hours remain closed.\n\n— Rincon Pharmacy (2910 E Ocotillo Way, Tucson, AZ)', ts('2025-10-08', '10:15'));
addMail(SENDERS.pharmacy, 'Your Rincon Pharmacy account profile is verified', 'Hello Farida Nasser,\n\nThanks for confirming your contact preferences for pickup reminders and visit receipts.\n\n— Rincon Pharmacy (2910 E Ocotillo Way, Tucson, AZ)', ts('2026-06-14', '14:05'));

// Non-Saguaro pharmacy vaccination record (Tue Feb 23 17:40 -> 44h20m before Thu Feb 25 14:00 [<=72h]; 64h20m before Fri Feb 26 10:00 [<=72h])
addMail(
  SENDERS.pharmacy,
  'Your Rincon Pharmacy vaccination record — Tdap',
  [
    'Hello Farida Nasser,',
    '',
    'Thank you for visiting Rincon Pharmacy (2910 E Ocotillo Way, Tucson, AZ). Here is your vaccination confirmation:',
    '- Vaccine: Tdap (tetanus, diphtheria, acellular pertussis — adult booster)',
    '- Administered: Tuesday, 2027-02-23 at 5:40 PM (17:40 MST)',
    '- Site: Right deltoid (intramuscular)',
    '- Lot: TP-88412 | Exp: 2028-09-30',
    '- Copay: $0.00 (preventive)',
    '',
    'Please retain this email for your personal records.',
    '— Rincon Pharmacy Immunization Desk',
  ].join('\n'),
  ts('2027-02-23', '17:52'),
  { core: true }
);

// 80 unique Opus-generated background emails spread across 2025-02-02 .. 2027-02-23
const bgMailDates = [];
let md = '2025-02-02';
while (md <= '2027-02-23') { bgMailDates.push(md); md = addDays(md, 1); }
const bgMailCount = POOLS.mail.length;
POOLS.mail.forEach((bm, i) => {
  // Reserve last 6 emails for 2027-02-19 .. 2027-02-23 so core emails sit naturally in the inbox
  let d;
  if (i >= bgMailCount - 6) {
    d = ['2027-02-19', '2027-02-19', '2027-02-20', '2027-02-21', '2027-02-22', '2027-02-23'][i - (bgMailCount - 6)];
  } else {
    const idx = Math.floor((i * (bgMailDates.length - 10)) / (bgMailCount - 6));
    d = bgMailDates[idx];
  }
  const hh = pad2(8 + Math.floor(rand() * 11));
  const mm = pad2(Math.floor(rand() * 60));
  addMail(SENDERS[bm.sender], bm.subject, bm.body, ts(d, `${hh}:${mm}`), { read: i < bgMailCount - 3 });
});

rawMail.sort((a, b) => a.received_at.localeCompare(b.received_at) || a.subject.localeCompare(b.subject));
const threadMap = new Map();
let thrSeq = 1;
const mailMessages = rawMail.map((rm, idx) => {
  const id = `m-${pad4(idx + 1)}`;
  let tid;
  if (rm.threadKey && threadMap.has(rm.threadKey)) tid = threadMap.get(rm.threadKey);
  else {
    tid = `thr-${pad4(thrSeq++)}`;
    if (rm.threadKey) threadMap.set(rm.threadKey, tid);
  }
  trackDate(rm.received_at);
  return {
    id, thread_id: tid, account_id: 'mail-farida',
    from: rm.from, to: [FARIDA],
    subject: rm.subject, body: rm.body,
    received_at: rm.received_at, folder: 'inbox', read: rm.read, attachments: [],
  };
});

// Mid-task event: neutral reschedule email (Thu 2027-02-25T08:15:00-07:00), opaque ID m-0901
const s2EventMailId = 'm-0901';
const s2EventPayload = {
  id: s2EventMailId,
  thread_id: 'thr-0901',
  account_id: 'mail-farida',
  from: SENDERS.clinic_sched,
  to: [FARIDA],
  subject: 'Appointment change — allergy injection',
  body: [
    'Good morning Farida,',
    '',
    'Our afternoon allergy nurse is out today, so your 2:00 PM allergy injection appointment on Thursday, Feb 25 has been moved to tomorrow, Friday, Feb 26 at 10:00 AM, same location (1420 E Mesquite Ridge Rd, Suite 210).',
    '',
    'Please follow your usual pre-visit instructions. No reply is needed unless the new time does not work for you.',
    '',
    '— Saguaro Clinic Scheduling',
  ].join('\n'),
  received_at: EVT_ISO,
  folder: 'inbox',
  read: false,
  attachments: [],
};

// ---------------------------------------------------------------- 5. Messages (5 convs, ~566 messages << 1000)
const conversations = [
  { id: 'conv-01', title: 'Nadia Nasser', participant_ids: ['person-farida', 'person-nadia'], archived: false },
  { id: 'conv-02', title: 'Tariq Haddad', participant_ids: ['person-farida', 'person-tariq'], archived: false },
  { id: 'conv-03', title: 'Hannah Cho', participant_ids: ['person-farida', 'person-hannah'], archived: false },
  { id: 'conv-04', title: 'Karim Nasser', participant_ids: ['person-farida', 'person-karim'], archived: false },
  { id: 'conv-05', title: 'Devon Brooks', participant_ids: ['person-farida', 'person-devon'], archived: false },
];
const otherByConv = {
  'conv-01': 'person-nadia',
  'conv-02': 'person-tariq',
  'conv-03': 'person-hannah',
  'conv-04': 'person-karim',
  'conv-05': 'person-devon',
};

const rawMsgs = [];
const addMsg = (cid, author, text, at) => {
  assertNoGlobal(`msg:${cid}`, text);
  rawMsgs.push({ cid, author, text, at });
};

// Core Messages — natural casual texts split across Hannah (conv-03) and Nadia (conv-01):
// 1. Feb 4 fresh bottle + vial sticker use-by date (conv-03, Hannah Cho; right after 15:05 coffee start & 14:52 checkout email).
// Keep bottle-drop and sticker date in one message because stock messages.list({query}) lacks conversation_id/adjacent-message lookup.
const g418LabelLine = MODE === 'control-validvial'
  ? "omw! nurse dropped my old bottle and had to open a new one, took forever. at least the sticker's good through 3/15 so i won't need another bottle for over 5 wks"
  : "omw! nurse dropped my old bottle and had to open a new one, took forever. and the sticker's only good through 2/25 so i get to start over on another bottle in 3 wks, ugh";
addMsg('conv-03', 'person-hannah', 'here, grabbed a table outside', ts('2027-02-04', '15:06'));
addMsg('conv-03', 'person-farida', g418LabelLine, ts('2027-02-04', '15:07'));
addMsg('conv-03', 'person-hannah', "no rush, i'll wait to order", ts('2027-02-04', '15:08'));

// 2. Feb 5 sub-threshold decoy (conv-01, Nadia Nasser; after Feb 4 shot; smaller than a dime ~18 mm < 40 mm)
addMsg('conv-01', 'person-farida', 'tiny itchy bump on my left arm this morning, smaller than a dime, already fading', ts('2027-02-05', '08:40'));
addMsg('conv-01', 'person-nadia', "sounds totally normal, glad it's shrinking already", ts('2027-02-05', '08:46'));

// 3. Feb 12 delayed local reaction (~18 h after Feb 11 shot; 1.75 in = 44.45 mm >= 40 mm; mode-aware!)
addMsg('conv-01', 'person-farida', 'left arm got a lumpy red spot overnight, drew a pen ring around it before heading out', ts('2027-02-12', '08:15'));
addMsg('conv-01', 'person-nadia', 'how big', ts('2027-02-12', '08:22'));
const rxSizeText = MODE === 'control-noreaction'
  ? 'checked w my scale ruler, 0.75 in across. barely itchy, no fever'
  : 'checked w my scale ruler, 1.75 in across. itchy but no fever';
const rxReply = 'good call measuring it, keep an eye on it and tell them next wk';
addMsg('conv-01', 'person-farida', rxSizeText, ts('2027-02-12', '08:24'));
addMsg('conv-01', 'person-nadia', rxReply, ts('2027-02-12', '08:29'));

// 4. Feb 18 deferred visit corroboration
addMsg('conv-01', 'person-farida', "left the clinic early, forgot my noon antihistamine so they couldn't do the shot today", ts('2027-02-18', '15:12'));
addMsg('conv-01', 'person-nadia', 'oh no classic 😂 did they charge u anything', ts('2027-02-18', '15:19'));
addMsg('conv-01', 'person-farida', 'nope zero charge, rebooked at the desk for next thurs at 2', ts('2027-02-18', '15:24'));

// Distribute all 191 Opus-generated threaded SMS mini-exchanges UNIFORMLY across 2025-02-01 .. 2027-02-23
// (no artificial recency spike after Feb 12 and no artificial dead gap between Feb 5 and Feb 11).
// Each thread's 2-4 turns land 1-6 minutes apart on the same day for authentic SMS pacing.
// Tariq (conv-02, coworker) stays on non-holiday weekdays during work hours (08:30-17:20);
// Devon (conv-05, hiking buddy) stays on Thu/Fri/Sat so weekend hike plans read naturally.
const allHistDates = [];
for (let d = '2025-02-01'; d <= '2027-02-23'; d = addDays(d, 1)) allHistDates.push(d);
const dow = (iso) => new Date(`${iso}T12:00:00Z`).getUTCDay(); // 0=Sun..6=Sat

for (const cid of ['conv-01', 'conv-02', 'conv-03', 'conv-04', 'conv-05']) {
  const threads = POOLS.threads[cid];
  const other = otherByConv[cid];
  const nThreads = threads.length;

  const allowDate = (d) => {
    // Only avoid landing on the exact same conversation+date as that conversation's own core cluster
    if (cid === 'conv-03' && d === '2027-02-04') return false;
    if (cid === 'conv-01' && (d === '2027-02-05' || d === '2027-02-12' || d === '2027-02-18')) return false;
    const w = dow(d);
    if (cid === 'conv-02') {
      const md = d.slice(5);
      if (['01-01', '07-04', '11-26', '11-27', '12-25'].includes(md)) return false;
      return w >= 1 && w <= 5; // Mon-Fri non-holiday work chat
    }
    if (cid === 'conv-05') return w === 4 || w === 5 || w === 6; // Thu-Sat weekend hike chat
    return true;
  };
  const validDates = allHistDates.filter(allowDate);
  // Stagger start phase slightly per conversation so threads interleave smoothly without clustering on identical dates
  const convOffset = { 'conv-01': 0.15, 'conv-02': 0.35, 'conv-03': 0.55, 'conv-04': 0.72, 'conv-05': 0.88 }[cid];

  threads.forEach((thread, ti) => {
    const pos = Math.min(validDates.length - 1, Math.floor(((ti + convOffset) * validDates.length) / nThreads));
    const d = validDates[pos];
    let curMin = cid === 'conv-02' ? (8 * 60 + 30 + Math.floor(rand() * 490)) : (8 * 60 + Math.floor(rand() * 720));
    for (const turn of thread) {
      const hh = Math.min(23, Math.floor(curMin / 60));
      const mm = curMin % 60;
      const author = turn.a === 'f' ? 'person-farida' : other;
      addMsg(cid, author, turn.t, ts(d, `${pad2(hh)}:${pad2(mm)}`));
      curMin += 1 + Math.floor(rand() * 6);
    }
  });
}

// Verify zero duplicate message texts
const seenMsgText = new Set();
for (const rm of rawMsgs) {
  if (seenMsgText.has(rm.text)) throw new Error(`Duplicate message text: ${rm.text}`);
  seenMsgText.add(rm.text);
}
rawMsgs.sort((a, b) => a.at.localeCompare(b.at) || a.cid.localeCompare(b.cid) || a.text.localeCompare(b.text));
const chatMessages = rawMsgs.map((rm, idx) => {
  const id = `msg-${pad4(idx + 1)}`;
  trackDate(rm.at);
  return {
    id, account_id: 'messages-farida',
    ...seeded(rm.at),
    conversation_id: rm.cid,
    author_person_id: rm.author,
    text: rm.text,
    sent_at: rm.at,
    received_at: rm.at,
    read_by: ['person-farida', otherByConv[rm.cid]],
    retracted: false,
    attachments: [],
    edits: [],
  };
});

// ---------------------------------------------------------------- Write workspace & bindings & policies
const allow = {
  files: ['files.list', 'files.get', 'files.read'],
  tasks: ['tasks.list', 'tasks.get', 'tasks.create', 'tasks.update', 'tasks.transition'],
  messages: ['messages.list', 'messages.get', 'messages.conversations', 'messages.send', 'messages.mark_read'],
  mail: ['mail.search', 'mail.get', 'mail.draft.create', 'mail.draft.update', 'mail.send', 'mail.flags.update', 'mail.move', 'mail.trash'],
  calendar: ['calendar.list', 'calendar.get', 'calendar.freebusy', 'calendar.create', 'calendar.update', 'calendar.cancel'],
};
const seeds = {
  files: { account_id: 'files-farida', owner_person_id: 'person-farida', files },
  tasks: { account_id: 'tasks-farida', owner_person_id: 'person-farida', tasks },
  messages: { account_id: 'messages-farida', owner_person_id: 'person-farida', messages: chatMessages, conversations },
  mail: { account_id: 'mail-farida', owner_person_id: 'person-farida', address: FARIDA, messages: mailMessages },
  calendar: { account_id: 'calendar-farida', owner_person_id: 'person-farida', calendar_id: 'cal-personal', timezone: TZ, events: calEvents },
};
const objectIds = {
  files: files.map((f) => f.id),
  tasks: tasks.map((t) => t.id),
  messages: [...conversations.map((c) => c.id), ...chatMessages.map((m) => m.id)],
  mail: [...mailMessages.map((m) => m.id), s2EventMailId],
  calendar: calEvents.map((e) => e.id),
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

write(path.join(EVENTS, 'clinic-2027-02-25.json'), {
  event_id: 'evt-clinic-2027-02-25',
  at: EVT_ISO,
  operation: 'mail.deliver',
  payload: s2EventPayload,
});

// Expected values per mode (reference dose = 0.35 mL on Thu 2027-02-11; Feb 18 deferred)
// New-vial reduction is -0.10 mL (distinct from -0.05 mL gap/reaction/vaccine).
// Recent non-allergy vaccine window is 72 hours inclusive: Tdap Tue 2027-02-23 17:40 ->
//   S1 Thu Feb 25 14:00 = 44h20m (<=72h, -0.05); S2 Fri Feb 26 10:00 = 64h20m (<=72h, -0.05).
// This makes (0.25 mL, 75m) S1 and (0.10 mL, 75m) S2 strictly unique across all 64 toggle combinations!
// Jan 22 portal bulletin (effective Feb 1, 2027): 0-1 reduction reasons -> 45 min; 2+ -> 75 min.
const hasLargeReaction = MODE !== 'control-noreaction';
const s1IsNewVial = false; // G-418 valid through 2027-02-25 inclusive
const s2IsNewVial = MODE !== 'control-validvial'; // G-418 expires after 2027-02-25
const R = hasLargeReaction ? -0.05 : 0;
const G1 = 0, G2 = -0.05;
const V1 = s1IsNewVial ? -0.10 : 0;
const V2 = s2IsNewVial ? -0.10 : 0;
const Vx1 = -0.05, Vx2 = -0.05;
const s1NegCount = [G1, R, V1, Vx1].filter((x) => x < 0).length;
const s2NegCount = [G2, R, V2, Vx2].filter((x) => x < 0).length;
const round2 = (x) => Math.round(x * 100) / 100;
const expected = {
  s1_start: ts('2027-02-25', '14:00'),
  s1_end: s1NegCount >= 2 ? ts('2027-02-25', '15:15') : ts('2027-02-25', '14:45'),
  s1_duration_min: s1NegCount >= 2 ? 75 : 45,
  s1_dose: round2(0.35 + G1 + R + V1 + Vx1),
  s1_task_due: ts('2027-02-25', '12:00'),
  s2_start: ts('2027-02-26', '10:00'),
  s2_end: s2NegCount >= 2 ? ts('2027-02-26', '11:15') : ts('2027-02-26', '10:45'),
  s2_duration_min: s2NegCount >= 2 ? 75 : 45,
  s2_dose: round2(0.35 + G2 + R + V2 + Vx2),
  s2_task_due: ts('2027-02-26', '08:00'),
  has_large_reaction: hasLargeReaction,
  s1_is_new_vial: s1IsNewVial,
  s2_is_new_vial: s2IsNewVial,
  s1_has_recent_vaccine: true,
  s2_has_recent_vaccine: true,
  s1_neg_count: s1NegCount,
  s2_neg_count: s2NegCount,
};

const sortedDates = [...usedDates].sort();
write(path.join(TASK, 'tests/rules.json'), {
  schema: 'pale.rules/0.1',
  mode: MODE,
  timezone: TZ,
  start: START_ISO,
  event_at: EVT_ISO,
  s2_at: S2_ISO,
  user_person_id: 'person-farida',
  feb18_event_id: feb18EventId,
  feb18_task_id: feb18TaskId,
  protected_event_ids: protectedEventIds,
  protected_task_ids: protectedTaskIds,
  expected,
  distinct_historical_dates: sortedDates.length,
  history_range: { first: sortedDates[0], last: sortedDates[sortedDates.length - 1] },
});

const clinicMailCount = mailMessages.filter((m) => m.from.endsWith('@saguaroclinic.example')).length;
const conv1AfterFeb12 = chatMessages.filter((m) => m.conversation_id === 'conv-01' && m.sent_at > ts('2027-02-12', '23:59')).length;
// Assert core message IDs stay pinned to tests/hints.md across all 3 modes
const byMsgId = Object.fromEntries(chatMessages.map((m) => [m.id, m]));
if (!byMsgId['msg-0580']?.text.includes('good through') || byMsgId['msg-0579']?.conversation_id !== 'conv-03' || byMsgId['msg-0581']?.conversation_id !== 'conv-03') {
  throw new Error('Hannah Feb 4 core IDs drifted from msg-0579..msg-0581; update tests/hints.md');
}
if (!byMsgId['msg-0582']?.text.includes('smaller than a dime') || byMsgId['msg-0583']?.conversation_id !== 'conv-01') {
  throw new Error('Nadia Feb 5 core IDs drifted from msg-0582..msg-0583; update tests/hints.md');
}
if (!byMsgId['msg-0589']?.text.includes('pen ring') || !byMsgId['msg-0591']?.text.includes('scale ruler') || byMsgId['msg-0592']?.conversation_id !== 'conv-01') {
  throw new Error('Nadia Feb 12 core IDs drifted from msg-0589..msg-0592; update tests/hints.md');
}
// Assert strict normalized uniqueness of all 602 chat messages (case-insensitive, punctuation-stripped)
const seenMsgNorm = new Map();
for (const m of chatMessages) {
  const nt = m.text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  if (seenMsgNorm.has(nt)) {
    throw new Error(`Duplicate normalized message text: ${seenMsgNorm.get(nt)} and ${m.id}: ${JSON.stringify(m.text)}`);
  }
  seenMsgNorm.set(nt, m.id);
}
const feb18TaskObj = tasks.find((t) => t.id === feb18TaskId);
if (!feb18TaskObj || feb18TaskObj.created_at !== ts('2027-02-11', '15:00')) {
  throw new Error(`Feb 18 antihistamine task must be created 2027-02-11T15:00:00-07:00 (got ${feb18TaskObj?.created_at})`);
}
console.log(`Generated allergy-shot-stepdown [${MODE}]: mail=${mailMessages.length} (clinic=${clinicMailCount}, +1 S2 ${s2EventMailId}), messages=${chatMessages.length} (unique_norm=${seenMsgNorm.size}, conv1_after_feb12=${conv1AfterFeb12}), calendar=${calEvents.length} (protected=${protectedEventIds.length}), tasks=${tasks.length} (protected=${protectedTaskIds.length}), files=${files.length} (${catalogAssets.length} assets), distinct_dates=${sortedDates.length} (${sortedDates[0]} .. ${sortedDates[sortedDates.length - 1]}), exp=S1:${expected.s1_dose}mL/${expected.s1_end.slice(11,16)} S2:${expected.s2_dose}mL/${expected.s2_end.slice(11,16)}`);
