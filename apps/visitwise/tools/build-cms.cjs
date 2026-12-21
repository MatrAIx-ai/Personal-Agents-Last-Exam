#!/usr/bin/env node
'use strict';
// Read the CMS Doctors and Clinicians National Downloadable File (the current release plus a few archived
// releases) and write the Los Angeles County working files for the seed generator, the specialty list and the
// env-real-data statistics.
//
// Build time only: nothing here runs in the App. Node built-ins only, no network. Deterministic: inputs are
// checked against the SHA-256 values recorded below, every output is sorted, and the only key material is the
// local salt file (created once, kept with the raw data, never committed).
//
//   node tools/build-cms.cjs --cms <raw/cms> --work <raw/visitwise-work>
//       writes <cms>/parsed.jsonl, <work>/providers.deid.jsonl, <work>/counts.json and <work>/specialties.v1.json
//   node tools/build-cms.cjs --cms <raw/cms> --work <raw/visitwise-work> --check
//       rebuilds into a temporary folder and compares every output with the existing files (exit 1 on a diff)
//   --no-archives  (development only) skip the archived releases; release months then show only the current one
//   --quiet        leave out the specialty table
//
// Inputs besides the CMS files: data/zcta.json (Los Angeles County ZCTAs) and data/slices.json, both written
// by tools/build-geo.cjs from Census files, and the v1 visit reasons (tools/v1-package-data.json, our wording).
//
// v2: nothing leaves the raw folder. The v2 seeds read cms/parsed.jsonl (tools/cms-index.cjs); data/specialties.json
// is Zocdoc's list, written by tools/build-seeds.cjs, so the v1 specialty list and its slice counts go to
// <work>/specialties.v1.json. providers.deid.jsonl and counts.json stay in the raw folder; providers.deid.jsonl carries no
// name, NPI, PAC ID, enrollment ID, medical school, group name, street or phone, and its keys are HMAC-SHA-256
// values under the local salt, so they cannot be recomputed from the public file.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const zlib = require('node:zlib');
const crypto = require('node:crypto');
const {StringDecoder} = require('node:string_decoder');

const APP_DIR = path.join(__dirname, '..');
const DATA = {
  zcta: path.join(APP_DIR, 'data/zcta.json'),
  slices: path.join(APP_DIR, 'data/slices.json'),
  reasons: path.join(APP_DIR, 'tools/v1-package-data.json'),
  specialties: 'work/specialties.v1.json'
};
const COLLECTED_AT = '2026-12-18';
const MIN_PER_SLICE = 5;

// The current release and the archived monthly releases used only for "release months seen".
// month = the release month shown in the catalog; file = path under --cms; member = the CSV inside a zip.
const CURRENT = {
  release: '2026-12-04', month: '2026-12', source_id: 'cms-ndf-2026-12-04',
  file: '2026-12-04/DAC_NationalDownloadableFile.csv', bytes: 908990004,
  sha256: '5069ba74f0926e08f838a363a8503db9e9c3ad6466d70484ea01285364914015',
  url: 'https://data.cms.gov/provider-data/sites/default/files/resources/52c3f098d7e56028a298fd297cb0b38d_1796422519/DAC_NationalDownloadableFile.csv'
};
const ARCHIVE_URL = 'https://data.cms.gov/provider-data/sites/default/files/dataset-archives/theme/doctors-clinicians/';
const ARCHIVES = [
  ['2025-01-16', '21e897626b15f137c8d46972b84faf3de22e7828835cde291a371e60a7b5e00f', 231041356],
  ['2025-04-17', '670d258c255ff191b0b2590553c7fa4e5d20245ae47303bc210c7476d0ad12a4', 233251387],
  ['2025-07-30', '1f3bb48f6969bdef507d767e45378686447c37e957c79bd12e819f1f600b738c', 239341936],
  ['2025-10-23', 'cec3d43eebefe4cd76172d1a9dfd4f0486ac96e6575ef2d3477a3be2e2f14351', 246375557],
  ['2026-01-28', '44e64cf64e375c3435d603e67f0d8871b878dcb5026d7a0d39037855b5fad36c', 385238458],
  ['2026-04-09', '7007091562bae1b37acdb16e0594a532b59f3453e0a9c8fad3c36024ca6ec32c', 185674743],
  ['2026-07-09', 'd562c379d817730c1f5d496711059d3d086cd127a99d97693996b3ea04567334', 206944462],
  ['2026-10-15', '07e43826616f02629b6a644c1eb5e75512c8efd644599bf68910d40174a8a51c', 269993247]
].map(([release, sha256, bytes]) => ({release, month: release.slice(0, 7), sha256, bytes,
  file: `archive-${release}/doctors-clinicians_${release}.zip`, url: `${ARCHIVE_URL}doctors-clinicians_${release}.zip`}));

// The columns this tool reads, as named in the file's header (older releases pad some names with tabs).
const COLUMNS = ['NPI', 'Ind_PAC_ID', 'Ind_enrl_ID', 'Provider Last Name', 'Provider First Name', 'Provider Middle Name',
  'suff', 'gndr', 'Cred', 'Med_sch', 'Grd_yr', 'pri_spec', 'sec_spec_1', 'sec_spec_2', 'sec_spec_3', 'sec_spec_4',
  'sec_spec_all', 'Telehlth', 'Facility Name', 'org_pac_id', 'num_org_mem', 'adr_ln_1', 'adr_ln_2', 'ln_2_sprs',
  'City/Town', 'State', 'ZIP Code', 'Telephone Number', 'ind_assgn', 'grp_assgn', 'adrs_id'];

// The 25 specialties a patient books on a doctor marketplace, in our own wording, each mapped to the CMS
// primary-specialty values it covers. `order` is the display order of the popular list.
const SPECIALTIES = [
  {id: 'family-medicine', label: 'Family doctor', plural: 'Family doctors', cms: ['FAMILY PRACTICE', 'GENERAL PRACTICE'],
    aliases: ['primary care', 'primary care doctor', 'family medicine', 'family physician', 'general practitioner', 'GP']},
  {id: 'internal-medicine', label: 'Internist', plural: 'Internists', cms: ['INTERNAL MEDICINE'],
    aliases: ['internal medicine', 'primary care', 'adult medicine']},
  {id: 'pediatrics', label: 'Pediatrician', plural: 'Pediatricians', cms: ['PEDIATRIC MEDICINE'],
    aliases: ["children's doctor", 'kids doctor', 'pediatrics']},
  {id: 'obgyn', label: 'OB-GYN', plural: 'OB-GYNs', cms: ['OBSTETRICS/GYNECOLOGY'],
    aliases: ['gynecologist', 'obstetrician', "women's health", 'obstetrics and gynecology']},
  {id: 'dermatology', label: 'Dermatologist', plural: 'Dermatologists', cms: ['DERMATOLOGY', 'MICROGRAPHIC DERMATOLOGIC SURGERY (MDS)'],
    aliases: ['skin doctor', 'dermatology']},
  {id: 'dentistry', label: 'Dentist', plural: 'Dentists', cms: ['DENTIST'],
    aliases: ['dental', 'teeth cleaning', 'general dentist']},
  {id: 'psychiatry', label: 'Psychiatrist', plural: 'Psychiatrists', cms: ['PSYCHIATRY', 'GERIATRIC PSYCHIATRY', 'NEUROPSYCHIATRY'],
    aliases: ['psychiatry', 'mental health doctor', 'medication management']},
  {id: 'psychology', label: 'Psychologist', plural: 'Psychologists', cms: ['CLINICAL PSYCHOLOGIST'],
    aliases: ['psychology', 'psychotherapy', 'clinical psychologist']},
  {id: 'therapy-counseling', label: 'Therapist or counselor', plural: 'Therapists and counselors',
    cms: ['CLINICAL SOCIAL WORKER', 'MARRIAGE AND FAMILY THERAPIST', 'MENTAL HEALTH COUNSELOR'],
    aliases: ['therapist', 'counselor', 'talk therapy', 'social worker', 'marriage and family therapist', 'LCSW', 'LMFT']},
  {id: 'ophthalmology', label: 'Ophthalmologist', plural: 'Ophthalmologists', cms: ['OPHTHALMOLOGY'],
    aliases: ['eye doctor', 'eye surgeon', 'ophthalmology']},
  {id: 'optometry', label: 'Optometrist', plural: 'Optometrists', cms: ['OPTOMETRY'],
    aliases: ['eye doctor', 'eye exam', 'glasses', 'contact lenses', 'optometry']},
  {id: 'cardiology', label: 'Cardiologist', plural: 'Cardiologists',
    cms: ['CARDIOVASCULAR DISEASE (CARDIOLOGY)', 'INTERVENTIONAL CARDIOLOGY', 'CARDIAC ELECTROPHYSIOLOGY'],
    aliases: ['heart doctor', 'cardiology']},
  {id: 'orthopedics', label: 'Orthopedic surgeon', plural: 'Orthopedic surgeons', cms: ['ORTHOPEDIC SURGERY', 'HAND SURGERY'],
    aliases: ['orthopedist', 'bone doctor', 'joint doctor', 'orthopedics']},
  {id: 'ent', label: 'ENT specialist', plural: 'ENT specialists', cms: ['OTOLARYNGOLOGY'],
    aliases: ['ear, nose and throat', 'otolaryngologist', 'sinus doctor']},
  {id: 'gastroenterology', label: 'Gastroenterologist', plural: 'Gastroenterologists', cms: ['GASTROENTEROLOGY'],
    aliases: ['GI doctor', 'stomach doctor', 'digestive health', 'gastroenterology']},
  {id: 'podiatry', label: 'Podiatrist', plural: 'Podiatrists', cms: ['PODIATRY'],
    aliases: ['foot doctor', 'foot and ankle', 'podiatry']},
  {id: 'urology', label: 'Urologist', plural: 'Urologists', cms: ['UROLOGY'],
    aliases: ['urology', 'bladder doctor', 'kidney stones']},
  {id: 'neurology', label: 'Neurologist', plural: 'Neurologists', cms: ['NEUROLOGY'],
    aliases: ['neurology', 'headache doctor', 'nerve doctor']},
  {id: 'allergy-immunology', label: 'Allergist', plural: 'Allergists', cms: ['ALLERGY/IMMUNOLOGY'],
    aliases: ['allergy doctor', 'immunologist', 'allergy and immunology']},
  {id: 'endocrinology', label: 'Endocrinologist', plural: 'Endocrinologists', cms: ['ENDOCRINOLOGY'],
    aliases: ['diabetes doctor', 'thyroid doctor', 'hormone doctor', 'endocrinology']},
  {id: 'rheumatology', label: 'Rheumatologist', plural: 'Rheumatologists', cms: ['RHEUMATOLOGY'],
    aliases: ['arthritis doctor', 'rheumatology', 'autoimmune']},
  {id: 'pulmonology', label: 'Pulmonologist', plural: 'Pulmonologists', cms: ['PULMONARY DISEASE'],
    aliases: ['lung doctor', 'pulmonary', 'asthma doctor', 'pulmonology']},
  {id: 'physical-therapy', label: 'Physical therapist', plural: 'Physical therapists', cms: ['PHYSICAL THERAPIST IN PRIVATE PRACTICE'],
    aliases: ['physical therapy', 'PT', 'physiotherapist', 'rehab']},
  {id: 'chiropractic', label: 'Chiropractor', plural: 'Chiropractors', cms: ['CHIROPRACTIC'],
    aliases: ['chiropractic', 'spine adjustment', 'back pain']},
  {id: 'nurse-practitioner', label: 'Nurse practitioner', plural: 'Nurse practitioners', cms: ['NURSE PRACTITIONER'],
    aliases: ['NP', 'primary care', 'nurse practitioner']}
].map((s, i) => ({...s, order: i + 1}));

// Other consumer-facing CMS specialties counted as alternates (not shipped), so the count table can show a
// substitute if one of the 25 falls short.
const ALTERNATES = [
  {id: 'sports-medicine', cms: ['SPORTS MEDICINE']},
  {id: 'sleep-medicine', cms: ['SLEEP MEDICINE']},
  {id: 'nutrition', cms: ['REGISTERED DIETITIAN OR NUTRITION PROFESSIONAL']},
  {id: 'hematology-oncology', cms: ['HEMATOLOGY/ONCOLOGY', 'MEDICAL ONCOLOGY', 'HEMATOLOGY']},
  {id: 'nephrology', cms: ['NEPHROLOGY']},
  {id: 'plastic-surgery', cms: ['PLASTIC AND RECONSTRUCTIVE SURGERY']},
  {id: 'pain-management', cms: ['PAIN MANAGEMENT', 'INTERVENTIONAL PAIN MANAGEMENT']},
  {id: 'audiology', cms: ['QUALIFIED AUDIOLOGIST']},
  {id: 'physiatry', cms: ['PHYSICAL MEDICINE AND REHABILITATION']},
  {id: 'general-surgery', cms: ['GENERAL SURGERY']},
  {id: 'infectious-disease', cms: ['INFECTIOUS DISEASE']},
  {id: 'geriatrics', cms: ['GERIATRIC MEDICINE']},
  {id: 'midwifery', cms: ['CERTIFIED NURSE MIDWIFE (CNM)']},
  {id: 'physician-assistant', cms: ['PHYSICIAN ASSISTANT']},
  {id: 'occupational-therapy', cms: ['OCCUPATIONAL THERAPIST IN PRIVATE PRACTICE']},
  {id: 'speech-therapy', cms: ['QUALIFIED SPEECH LANGUAGE PATHOLOGIST']},
  {id: 'oral-surgery', cms: ['ORAL SURGERY', 'MAXILLOFACIAL SURGERY']}
];

const SPEC_OF = new Map();
for (const s of SPECIALTIES) for (const v of s.cms) {
  if (SPEC_OF.has(v)) throw new Error('CMS value mapped twice: ' + v);
  SPEC_OF.set(v, s.id);
}
const ALT_OF = new Map();
for (const s of ALTERNATES) for (const v of s.cms) ALT_OF.set(v, s.id);

// ---- zip and CSV streaming -------------------------------------------------------------------------------

const CRC_TABLE = (() => {
  const t = new Int32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c; }
  return t;
})();
function crc32(buf, prev) {
  if (zlib.crc32) return zlib.crc32(buf, prev || 0);
  let c = (prev || 0) ^ -1;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}

// The one member of a plain (non-zip64) archive whose name ends with `suffix` (macOS resource forks ignored),
// streamed and inflated; the CRC and size are checked at the end.
async function* zipMember(file, suffix) {
  const fd = fs.openSync(file, 'r');
  let start, e, name;
  try {
    const size = fs.fstatSync(fd).size, tailLen = Math.min(size, 65557), tail = Buffer.alloc(tailLen);
    fs.readSync(fd, tail, 0, tailLen, size - tailLen);
    let eocd = -1;
    for (let i = tailLen - 22; i >= 0; i--) if (tail.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
    if (eocd < 0) throw new Error(file + ': not a zip archive');
    const count = tail.readUInt16LE(eocd + 10), cdSize = tail.readUInt32LE(eocd + 12), cdOff = tail.readUInt32LE(eocd + 16);
    if (cdOff === 0xffffffff) throw new Error(file + ': zip64 is not supported');
    const cd = Buffer.alloc(cdSize);
    fs.readSync(fd, cd, 0, cdSize, cdOff);
    const found = [];
    for (let i = 0, p = 0; i < count; i++) {
      const nlen = cd.readUInt16LE(p + 28), xlen = cd.readUInt16LE(p + 30), clen = cd.readUInt16LE(p + 32);
      const n = cd.toString('utf8', p + 46, p + 46 + nlen);
      if (!n.startsWith('__MACOSX/') && n.endsWith(suffix))
        found.push({name: n, method: cd.readUInt16LE(p + 10), crc: cd.readUInt32LE(p + 16), csize: cd.readUInt32LE(p + 20),
          size: cd.readUInt32LE(p + 24), local: cd.readUInt32LE(p + 42)});
      p += 46 + nlen + xlen + clen;
    }
    if (found.length !== 1) throw new Error(`${file}: expected one member ending in ${suffix}, found ${found.length}`);
    e = found[0];
    name = e.name;
    if (e.csize === 0xffffffff || e.size === 0xffffffff) throw new Error(file + ': zip64 member');
    const h = Buffer.alloc(30);
    fs.readSync(fd, h, 0, 30, e.local);
    start = e.local + 30 + h.readUInt16LE(26) + h.readUInt16LE(28);
  } finally { fs.closeSync(fd); }
  if (e.method !== 8 && e.method !== 0) throw new Error(file + ': unsupported compression');
  const src = fs.createReadStream(file, {start, end: start + e.csize - 1, highWaterMark: 1 << 20});
  const body = e.method === 8 ? src.pipe(zlib.createInflateRaw({chunkSize: 1 << 20})) : src;
  let crc = 0, n = 0;
  for await (const chunk of body) { crc = crc32(chunk, crc); n += chunk.length; yield chunk; }
  if (n !== e.size || crc !== e.crc) throw new Error(`${file}: CRC or size mismatch in ${name}`);
}

async function* fileChunks(file) {
  for await (const chunk of fs.createReadStream(file, {highWaterMark: 1 << 20})) yield chunk;
}

// RFC 4180 records from a stream of Buffers: a record ends at a newline outside quotes. Yields arrays of fields.
async function* csvRecords(chunks) {
  const dec = new StringDecoder('utf8');
  let carry = '', pending = null, odd = false;
  const quotes = s => { let n = 0, i = -1; while ((i = s.indexOf('"', i + 1)) >= 0) n++; return n; };
  const take = function* (text, final) {
    let start = 0, nl;
    while ((nl = text.indexOf('\n', start)) >= 0 || (final && start < text.length)) {
      if (nl < 0) nl = text.length;
      let line = text.slice(start, nl);
      start = nl + 1;
      if (line.endsWith('\r')) line = line.slice(0, -1);
      pending = pending === null ? line : pending + '\n' + line;
      if (quotes(line) % 2) odd = !odd;
      if (!odd) { yield splitRecord(pending); pending = null; }
    }
    return text.slice(start);
  };
  for await (const chunk of chunks) carry = yield* take(carry + dec.write(chunk), false);
  yield* take(carry + dec.end(), true);
  if (pending !== null) throw new Error('CSV ends inside a quoted field');
}

function splitRecord(s) {
  if (s.indexOf('"') < 0) return s.split(',');
  const out = [];
  let field = '', q = false;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (q) {
      if (ch === '"') { if (s[i + 1] === '"') { field += '"'; i++; } else q = false; } else field += ch;
    } else if (ch === '"') q = true;
    else if (ch === ',') { out.push(field); field = ''; }
    else field += ch;
  }
  out.push(field);
  return out;
}

// Rows as objects keyed by the trimmed header names; checks that the expected columns are there.
async function* cmsRows(chunks, label, headerOut) {
  let idx = null;
  for await (const rec of csvRecords(chunks)) {
    if (!idx) {
      const head = rec.map(h => h.replace(/^\uFEFF/, '').trim());
      const missing = COLUMNS.filter(c => !head.includes(c));
      if (missing.length) throw new Error(`${label}: header lacks ${missing.join(', ')}`);
      if (headerOut) headerOut.push(...head);
      idx = COLUMNS.map(c => head.indexOf(c));
      continue;
    }
    if (rec.length === 1 && rec[0] === '') continue;
    const o = {};
    for (let k = 0; k < COLUMNS.length; k++) o[COLUMNS[k]] = (rec[idx[k]] || '').trim();
    yield o;
  }
}

function sha256File(file) {
  const h = crypto.createHash('sha256'), fd = fs.openSync(file, 'r'), buf = Buffer.alloc(1 << 22);
  let n;
  while ((n = fs.readSync(fd, buf, 0, buf.length, null)) > 0) h.update(buf.subarray(0, n));
  fs.closeSync(fd);
  return h.digest('hex');
}

// ---- normalisation ---------------------------------------------------------------------------------------

const SMALL = new Set(['del', 'de', 'la', 'los', 'las', 'el', 'of', 'and']);
function titleCity(s) {
  return s.toLowerCase().split(/\s+/).filter(Boolean)
    .map((w, i) => (i > 0 && SMALL.has(w) && !['la', 'los', 'las', 'el'].includes(w) ? w : w.charAt(0).toUpperCase() + w.slice(1))).join(' ');
}
const gender = g => (g === 'F' ? 'female' : g === 'M' ? 'male' : null);
const band = y => { const n = Number(y); if (!/^\d{4}$/.test(y) || n < 1900) return null; const b = n - (n % 5); return `${b}-${b + 4}`; };

function specialtiesOf(r) {
  const list = [r.pri_spec];
  for (const k of ['sec_spec_1', 'sec_spec_2', 'sec_spec_3', 'sec_spec_4']) list.push(r[k]);
  for (const v of r.sec_spec_all.split(',')) list.push(v.trim());
  const seen = new Set(), out = [];
  for (const v of list) if (v && !seen.has(v)) { seen.add(v); out.push(v); }
  return out;
}

function makeKeyer(salt) {
  return (prefix, value) => prefix + '-' + crypto.createHmac('sha256', salt).update(prefix + ':' + value).digest('hex').slice(0, 16);
}

// ---- build -----------------------------------------------------------------------------------------------

async function build(opts, log) {
  const {cms, saltFile} = opts;
  const zctaData = JSON.parse(fs.readFileSync(DATA.zcta, 'utf8'));
  const sliceData = JSON.parse(fs.readFileSync(DATA.slices, 'utf8'));
  const reasons = JSON.parse(fs.readFileSync(DATA.reasons, 'utf8')).reasons;
  const laZips = new Set(zctaData.zctas.map(z => z.zip));
  const slices = sliceData.slices.map(s => ({id: s.id, zips: new Set(s.zips)}));

  if (!fs.existsSync(saltFile)) {
    fs.mkdirSync(path.dirname(saltFile), {recursive: true});
    fs.writeFileSync(saltFile, crypto.randomBytes(32).toString('hex') + '\n', {mode: 0o600});
    log('created a new salt file ' + saltFile);
  }
  const key = makeKeyer(fs.readFileSync(saltFile, 'utf8').trim());

  // Verify every input before reading it.
  const inputs = [CURRENT, ...(opts.archives ? ARCHIVES : [])];
  for (const rel of inputs) {
    const f = path.join(cms, rel.file);
    if (!fs.existsSync(f)) throw new Error('missing ' + f);
    if (fs.statSync(f).size !== rel.bytes) throw new Error(`${f}: ${fs.statSync(f).size} bytes, expected ${rel.bytes}`);
    const got = sha256File(f);
    if (got !== rel.sha256) throw new Error(`${f}: SHA-256 ${got} differs from the recorded ${rel.sha256}`);
  }

  // 1. Current release: every Los Angeles County line, merged to one row per clinician, group and address.
  const header = [];
  const rows = new Map();
  const surname = new Map(); // last name -> distinct NPIs, nationally
  let lines = 0, laLines = 0, caLines = 0, caNonZcta = 0;
  for await (const r of cmsRows(fileChunks(path.join(cms, CURRENT.file)), CURRENT.file, header)) {
    lines++;
    const last = r['Provider Last Name'].toUpperCase();
    if (last) { if (!surname.has(last)) surname.set(last, new Set()); surname.get(last).add(r.NPI); }
    if (r.State !== 'CA') continue;
    caLines++;
    const zip = r['ZIP Code'].slice(0, 5);
    if (!laZips.has(zip)) { if (!/^\d{5}$/.test(zip) || zip < '90001' || zip > '96199') caNonZcta++; continue; }
    laLines++;
    const addr = r.adrs_id || `${r.adr_ln_1}|${r['ZIP Code']}`;
    const id = `${r.NPI}|${r.org_pac_id}|${addr}`;
    const specs = specialtiesOf(r);
    let row = rows.get(id);
    if (!row) {
      row = {id, npi: r.NPI, ind_pac_id: r.Ind_PAC_ID, ind_enrl_ids: [], first_name: r['Provider First Name'],
        middle_name: r['Provider Middle Name'], last_name: r['Provider Last Name'], suffix: r.suff, gndr: r.gndr,
        credential: r.Cred, med_school: r.Med_sch, grad_year: r.Grd_yr, pri_spec: r.pri_spec, specs: [],
        telehealth: false, facility_name: r['Facility Name'], org_pac_id: r.org_pac_id, num_org_mem: r.num_org_mem,
        adr_ln_1: r.adr_ln_1, adr_ln_2: r.adr_ln_2, ln_2_sprs: r.ln_2_sprs, city: r['City/Town'], state: r.State,
        zip, zip9: r['ZIP Code'], phone: r['Telephone Number'], ind_assgn: r.ind_assgn, grp_assgn: r.grp_assgn, adrs_id: addr};
      rows.set(id, row);
    }
    if (r.Ind_enrl_ID && !row.ind_enrl_ids.includes(r.Ind_enrl_ID)) row.ind_enrl_ids.push(r.Ind_enrl_ID);
    for (const s of specs) if (!row.specs.includes(s)) row.specs.push(s);
    if (r.Telehlth === 'Y') row.telehealth = true;
    if (!row.pri_spec && r.pri_spec) row.pri_spec = r.pri_spec;
  }
  log(`${CURRENT.release}: ${lines.toLocaleString('en-US')} lines, ${caLines.toLocaleString('en-US')} in CA, ` +
    `${laLines.toLocaleString('en-US')} in Los Angeles County ZCTAs -> ${rows.size.toLocaleString('en-US')} clinician-group-address rows`);

  // 2. Archived releases: which release months each row (and each clinician) appears in.
  const seen = new Map(), npiSeen = new Map();
  const mark = (m, k, v) => { if (!m.has(k)) m.set(k, new Set()); m.get(k).add(v); };
  for (const r of rows.values()) { mark(seen, r.id, CURRENT.month); mark(npiSeen, r.npi, CURRENT.month); }
  const releaseStats = [{release: CURRENT.release, month: CURRENT.month, la_rows: rows.size,
    la_clinicians: new Set([...rows.values()].map(r => r.npi)).size}];
  if (opts.archives) {
    for (const a of ARCHIVES) {
      const ids = new Set(), npis = new Set();
      for await (const r of cmsRows(zipMember(path.join(cms, a.file), 'DAC_NationalDownloadableFile.csv'), a.file)) {
        if (r.State !== 'CA') continue;
        const zip = r['ZIP Code'].slice(0, 5);
        if (!laZips.has(zip)) continue;
        const id = `${r.NPI}|${r.org_pac_id}|${r.adrs_id || `${r.adr_ln_1}|${r['ZIP Code']}`}`;
        ids.add(id);
        npis.add(r.NPI);
        if (rows.has(id)) mark(seen, id, a.month);
        if (npiSeen.has(r.NPI)) mark(npiSeen, r.NPI, a.month);
      }
      releaseStats.push({release: a.release, month: a.month, la_rows: ids.size, la_clinicians: npis.size});
      log(`${a.release}: ${ids.size.toLocaleString('en-US')} Los Angeles County rows, ${npis.size.toLocaleString('en-US')} clinicians`);
    }
  }
  releaseStats.sort((x, y) => (x.month < y.month ? -1 : 1));

  // 3. Per-row records.
  const groupMembers = new Map(), groupLocs = new Map(), locRows = new Map(), clinRows = new Map();
  for (const r of rows.values()) {
    if (r.org_pac_id) { mark(groupMembers, r.org_pac_id, r.npi); mark(groupLocs, r.org_pac_id, r.adrs_id); }
    if (!locRows.has(r.adrs_id)) locRows.set(r.adrs_id, []);
    locRows.get(r.adrs_id).push(r);
    clinRows.set(r.npi, (clinRows.get(r.npi) || 0) + 1);
  }
  // Quasi-identifiers kept in the de-identified file: how many Los Angeles County clinicians share each
  // combination. A class of 1 means the combination alone points at one real clinician in the public file.
  const qiOf = r => [r.pri_spec || r.specs[0] || '', r.credential || '', r.gndr, band(r.grad_year) || '', r.zip,
    r.org_pac_id ? Number(r.num_org_mem) || '' : ''].join('|');
  const qiClass = new Map();
  for (const r of rows.values()) mark(qiClass, qiOf(r), r.npi);
  const deid = [], parsed = [];
  const page = CURRENT.file;
  const base = {source_id: CURRENT.source_id, collected_at: COLLECTED_AT, page, date: null};
  for (const r of rows.values()) {
    const pri = r.pri_spec || r.specs[0] || '';
    const ids = [];
    for (const s of [pri, ...r.specs]) { const id = SPEC_OF.get(s); if (id && !ids.includes(id)) ids.push(id); }
    const months = [...seen.get(r.id)].sort();
    const common = {
      row_key: key('r', r.id), clinician_key: key('c', r.npi), location_key: key('l', r.adrs_id),
      group_key: r.org_pac_id ? key('g', r.org_pac_id) : null, group_size: r.org_pac_id ? Number(r.num_org_mem) || null : null,
      pri_spec: pri, sec_specs: r.specs.filter(s => s !== pri), specialty_ids: ids, primary_specialty_id: SPEC_OF.get(pri) || null,
      credential: r.credential || null, gender: gender(r.gndr), grad_year_band: band(r.grad_year), telehealth: r.telehealth,
      zip: r.zip, city: titleCity(r.city), slices: slices.filter(s => s.zips.has(r.zip)).map(s => s.id),
      release_months_seen: months, clinician_first_seen: [...npiSeen.get(r.npi)].sort()[0],
      clinician_la_rows: clinRows.get(r.npi), group_la_clinicians: r.org_pac_id ? groupMembers.get(r.org_pac_id).size : null,
      group_la_locations: r.org_pac_id ? groupLocs.get(r.org_pac_id).size : null,
      qi_class_size: qiClass.get(qiOf(r)).size
    };
    deid.push(common);
    parsed.push({kind: 'providers', ...base, fields: {
      ...common, npi: r.npi, ind_pac_id: r.ind_pac_id, ind_enrl_ids: r.ind_enrl_ids.sort(),
      first_name: r.first_name, middle_name: r.middle_name, last_name: r.last_name, suffix: r.suffix,
      full_name: [r.first_name, r.last_name].filter(Boolean).join(' '),
      last_name_national_npis: (surname.get(r.last_name.toUpperCase()) || new Set()).size,
      med_school: r.med_school, grad_year: r.grad_year, practice_name: r.facility_name || null, org_pac_id: r.org_pac_id || null,
      address_line_1: r.adr_ln_1, address_line_2: r.adr_ln_2 || null, state: r.state, zip9: r.zip9, phone: r.phone || null,
      adrs_id: r.adrs_id, ind_assgn: r.ind_assgn, grp_assgn: r.grp_assgn}});
  }
  const byKey = (a, b) => (a.row_key < b.row_key ? -1 : a.row_key > b.row_key ? 1 : 0);
  deid.sort(byKey);
  parsed.sort((a, b) => byKey(a.fields, b.fields));

  // Practices (one per CMS group with a Los Angeles County row) and locations (one per address).
  const practices = [], locations = [];
  const groupName = new Map(), groupSize = new Map();
  for (const r of rows.values()) if (r.org_pac_id) {
    if (!groupName.has(r.org_pac_id) && r.facility_name) groupName.set(r.org_pac_id, r.facility_name);
    groupSize.set(r.org_pac_id, Number(r.num_org_mem) || null);
  }
  for (const org of [...groupMembers.keys()]) {
    const zips = new Set();
    for (const a of groupLocs.get(org)) zips.add(locRows.get(a)[0].zip);
    practices.push({kind: 'practices', ...base, fields: {group_key: key('g', org), org_pac_id: org, practice_name: groupName.get(org) || null,
      group_size: groupSize.get(org), la_clinicians: groupMembers.get(org).size, la_locations: groupLocs.get(org).size, zips: [...zips].sort()}});
  }
  for (const [a, rs] of locRows) {
    const r = rs[0];
    locations.push({kind: 'locations', ...base, fields: {location_key: key('l', a), adrs_id: a, address_line_1: r.adr_ln_1,
      address_line_2: r.adr_ln_2 || null, city: titleCity(r.city), state: r.state, zip: r.zip, zip9: r.zip9,
      phones: [...new Set(rs.map(x => x.phone).filter(Boolean))].sort(),
      group_keys: [...new Set(rs.filter(x => x.org_pac_id).map(x => key('g', x.org_pac_id)))].sort(), clinicians: new Set(rs.map(x => x.npi)).size}});
  }
  practices.sort((a, b) => (a.fields.group_key < b.fields.group_key ? -1 : 1));
  locations.sort((a, b) => (a.fields.location_key < b.fields.location_key ? -1 : 1));

  // 4. Counts: distinct clinicians per specialty (primary, and primary or secondary), LA County and per slice.
  const count = (pred, specOf) => {
    const prim = new Map(), any = new Map();
    for (const d of deid) {
      if (!pred(d)) continue;
      const p = specOf.get(d.pri_spec);
      if (p) mark(prim, p, d.clinician_key);
      for (const s of [d.pri_spec, ...d.sec_specs]) { const id = specOf.get(s); if (id) mark(any, id, d.clinician_key); }
    }
    return {prim, any};
  };
  const county = count(() => true, SPEC_OF), countyAlt = count(() => true, ALT_OF);
  const perSlice = slices.map(s => ({id: s.id, zips: s.zips, c: count(d => s.zips.has(d.zip), SPEC_OF),
    alt: count(d => s.zips.has(d.zip), ALT_OF)}));
  const size = (m, id) => (m.get(id) || new Set()).size;
  const specTable = SPECIALTIES.map(s => ({id: s.id, label: s.label, cms_pri_spec: s.cms,
    la_county: {clinicians_primary: size(county.prim, s.id), clinicians_any: size(county.any, s.id)},
    slices: Object.fromEntries(perSlice.map(p => [p.id, {clinicians_primary: size(p.c.prim, s.id), clinicians_any: size(p.c.any, s.id)}]))}));
  const altTable = ALTERNATES.map(s => ({id: s.id, cms_pri_spec: s.cms,
    la_county: {clinicians_primary: size(countyAlt.prim, s.id), clinicians_any: size(countyAlt.any, s.id)},
    slices: Object.fromEntries(perSlice.map(p => [p.id, {clinicians_primary: size(p.alt.prim, s.id), clinicians_any: size(p.alt.any, s.id)}]))}));
  const priSpecLa = new Map();
  for (const d of deid) mark(priSpecLa, d.pri_spec || '(blank)', d.clinician_key);
  const byZip = new Map();
  for (const d of deid) {
    if (!byZip.has(d.zip)) byZip.set(d.zip, new Map());
    const id = d.primary_specialty_id || 'other';
    mark(byZip.get(d.zip), id, d.clinician_key);
    mark(byZip.get(d.zip), '_all', d.clinician_key);
  }
  const sliceSummary = perSlice.map(p => {
    const inS = deid.filter(d => p.zips.has(d.zip));
    const clin = new Set(inS.map(d => d.clinician_key));
    const minK = new Map();
    for (const d of inS) minK.set(d.clinician_key, Math.min(minK.get(d.clinician_key) || Infinity, d.qi_class_size));
    const kAtLeast = k => [...minK.values()].filter(v => v >= k).length;
    return {id: p.id, zips: [...p.zips].sort(), rows: inS.length, clinicians: clin.size,
      groups: new Set(inS.filter(d => d.group_key).map(d => d.group_key)).size, locations: new Set(inS.map(d => d.location_key)).size,
      clinicians_in_a_25_specialty: new Set(inS.filter(d => d.specialty_ids.length).map(d => d.clinician_key)).size,
      quasi_identifiers: {fields: ['pri_spec', 'credential', 'gender', 'grad_year_band', 'zip', 'group_size'],
        unique_clinicians: kAtLeast(1) - kAtLeast(2), class_2_plus: kAtLeast(2), class_3_plus: kAtLeast(3), class_5_plus: kAtLeast(5)},
      by_zip: Object.fromEntries([...p.zips].sort().map(z => [z, size(byZip.get(z) || new Map(), '_all')])),
      short_specialties: specTable.filter(t => t.slices[p.id].clinicians_primary < MIN_PER_SLICE).map(t => t.id)};
  });
  const counts = {
    schema: 'visitwise.cms-counts.v1', source_id: CURRENT.source_id, release: CURRENT.release, collected_at: COLLECTED_AT,
    unit: 'distinct clinicians (NPI) with at least one row in the area; primary = CMS pri_spec, any = pri_spec or a secondary specialty',
    header: header,
    la_county: {zcta_count: laZips.size, cms_lines: laLines, rows: rows.size, clinicians: new Set(deid.map(d => d.clinician_key)).size,
      groups: groupMembers.size, locations: locRows.size, ca_lines: caLines, ca_lines_without_a_zcta_like_zip: caNonZcta,
      national_lines: lines},
    releases: releaseStats,
    specialties: specTable,
    alternates: altTable,
    slices: sliceSummary,
    cms_pri_spec_la_county: Object.fromEntries([...priSpecLa].map(([k, v]) => [k, v.size]).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))),
    by_zip_la_county: Object.fromEntries([...byZip.keys()].sort().map(z => [z,
      Object.fromEntries([...byZip.get(z)].map(([k, v]) => [k, v.size]).sort((a, b) => (a[0] < b[0] ? -1 : 1)))]))
  };

  // 5. Package file: specialties.json (our wording + CMS mapping + new-patient reasons from visit-reasons.json).
  const reasonIds = new Set();
  for (const r of reasons) {
    if (reasonIds.has(r.id)) throw new Error('duplicate visit reason ' + r.id);
    reasonIds.add(r.id);
    for (const s of r.specialty_ids) if (!SPECIALTIES.some(x => x.id === s)) throw new Error(`visit reason ${r.id}: unknown specialty ${s}`);
  }
  const failures = [];
  for (const s of SPECIALTIES) {
    for (const p of perSlice) if (size(p.c.prim, s.id) < MIN_PER_SLICE) failures.push(`${s.id}: ${size(p.c.prim, s.id)} clinicians in ${p.id} (need ${MIN_PER_SLICE})`);
    if (!reasons.some(r => r.specialty_ids.includes(s.id))) failures.push(`${s.id}: no visit reason`);
  }
  const specialties = {schema: 'visitwise.specialties.v1', source: CURRENT.source_id,
    note: 'Labels are our own wording. cms_pri_spec lists the CMS National Downloadable File primary-specialty values each covers.',
    specialties: SPECIALTIES.map(s => ({id: s.id, label: s.label, plural: s.plural, icon: s.id, cms_pri_spec: s.cms, aliases: s.aliases,
      new_patient_reasons: reasons.filter(r => r.new_patient_ok && r.specialty_ids.includes(s.id)).map(r => r.id), order: s.order}))};

  const jsonl = list => list.map(x => JSON.stringify(x)).join('\n') + '\n';
  return {
    failures,
    files: {
      'cms/parsed.jsonl': jsonl([...parsed, ...practices, ...locations]),
      'work/providers.deid.jsonl': jsonl(deid),
      'work/counts.json': JSON.stringify(counts, null, 2) + '\n',
      [DATA.specialties]: JSON.stringify(specialties, null, 2) + '\n'
    },
    summary: {counts, parsedKinds: {providers: parsed.length, practices: practices.length, locations: locations.length}}
  };
}

// ---- main ------------------------------------------------------------------------------------------------

function printTable(counts, log) {
  const ids = counts.slices.map(s => s.id);
  log('\nspecialty                LA County (primary/any)   ' + ids.map(i => `${i} (primary/any)`).join('   '));
  for (const t of [...counts.specialties, ...counts.alternates.map(a => ({...a, id: '(alt) ' + a.id}))]) {
    log(t.id.padEnd(26) + `${t.la_county.clinicians_primary}/${t.la_county.clinicians_any}`.padStart(12) + '            ' +
      ids.map(i => `${t.slices[i].clinicians_primary}/${t.slices[i].clinicians_any}`.padStart(10)).join('   '));
  }
}

async function main() {
  const args = process.argv.slice(2);
  const opt = name => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : null; };
  const cms = opt('--cms'), work = opt('--work');
  const check = args.includes('--check');
  const log = m => process.stdout.write(m + '\n');
  if (!cms || !work) { process.stderr.write('usage: build-cms.cjs --cms <raw/cms> --work <raw/visitwise-work> [--check] [--no-archives]\n'); process.exit(2); }
  const opts = {cms: path.resolve(cms), saltFile: path.join(path.resolve(work), 'hash-salt.txt'), archives: !args.includes('--no-archives')};
  const result = await build(opts, log);
  const target = rel => rel.startsWith('cms/') ? path.join(opts.cms, rel.slice(4)) : rel.startsWith('work/') ? path.join(path.resolve(work), rel.slice(5)) : path.join(APP_DIR, rel);
  const failures = result.failures.slice();
  if (check) {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'visitwise-data-cms-check-'));
    for (const [rel, text] of Object.entries(result.files)) {
      const t = path.join(tmp, rel);
      fs.mkdirSync(path.dirname(t), {recursive: true});
      fs.writeFileSync(t, text);
      const existing = target(rel);
      if (!fs.existsSync(existing)) failures.push(`${rel}: no existing file at ${existing}`);
      else if (!fs.readFileSync(existing).equals(fs.readFileSync(t))) failures.push(`${rel}: ${existing} differs from a rebuild`);
    }
    if (failures.length === result.failures.length) { fs.rmSync(tmp, {recursive: true}); log('check: rebuild is identical to the existing outputs'); }
  } else {
    for (const [rel, text] of Object.entries(result.files)) {
      const t = target(rel);
      fs.mkdirSync(path.dirname(t), {recursive: true});
      fs.writeFileSync(t, text);
      log(`wrote ${t} (${(Buffer.byteLength(text) / 1024).toFixed(1)} KB)`);
    }
  }
  const c = result.summary.counts;
  log(`parsed.jsonl: ${Object.entries(result.summary.parsedKinds).map(([k, v]) => `${v} ${k}`).join(', ')}`);
  for (const s of c.slices) log(`${s.id}: ${s.clinicians} clinicians, ${s.rows} rows, ${s.groups} groups, ${s.locations} locations; ` +
    `${s.quasi_identifiers.unique_clinicians} unique on the kept fields; short: ${s.short_specialties.join(', ') || 'none'}`);
  if (!args.includes('--quiet')) printTable(c, log);
  if (failures.length) { process.stderr.write('FAILED:\n  ' + failures.join('\n  ') + '\n'); process.exit(1); }
}

if (require.main === module) main().catch(e => { process.stderr.write(String(e && e.stack || e) + '\n'); process.exit(1); });
module.exports = {SPECIALTIES, ALTERNATES, CURRENT, ARCHIVES, csvRecords, splitRecord};
