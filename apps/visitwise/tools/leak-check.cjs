#!/usr/bin/env node
'use strict';
// Leak check: no real clinician name, NPI or other CMS identifier, practice (facility) name, street address or
// phone number from the local CMS parse may appear in the files given. Build time only; Node built-ins only.
//
//   node tools/leak-check.cjs --parsed <raw/cms/parsed.jsonl> [--report <file>] [--places <zcta.json>] [--show] <file or folder>...
//
// Terms come from raw/cms/parsed.jsonl (Los Angeles County rows, written by tools/build-cms.cjs):
//   name      first + last, first + middle + last, first + middle initial + last (each word at least 2 letters)
//   surname   a last name of 5+ letters that at most 2 clinicians nationally carry (a common surname is not a
//             leak), matched only when written with a capital, as a name is ("streams" in prose is a word)
//   id        NPI, individual and group PAC IDs, enrollment IDs
//   phone     the 10-digit practice phone
//   practice  the facility name as published, and without its legal suffix (Inc, LLC, A Medical Corp ...) when
//             what is left is not only generic words ("Family Medicine Inc" is matched only in full)
//   address   street line with its house number, street suffixes and directions folded (Boulevard = Blvd)
// A term that is exactly a Census place name (city or neighbourhood in data/zcta.json, or --places <json>) is
// skipped, e.g. the core of "Beverly Hills Inc"; the full name is still matched.
// Text is compared word by word after folding case, accents and punctuation, so "Dr. Ana  O'Neil-Ruiz" and
// "ana oneil ruiz" are the same words. JSON files are walked value by value (keys are not data); other text
// files line by line. A hit prints the file, the JSON path or line, the kind and a masked term (--show prints
// the term itself; never paste that output anywhere public). Exit 1 if anything is found.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const TEXT_EXT = new Set(['.json', '.jsonl', '.js', '.cjs', '.mjs', '.md', '.txt', '.html', '.htm', '.csv', '.svg', '.css', '.xml', '.yml', '.yaml']);
const SKIP_DIRS = new Set(['node_modules', '.git']);
const MAX_WORDS = 12;

// Legal forms, and the words that come with them in a legal tail ("a medical corporation", "md inc").
const FORMS = new Set(['inc', 'incorporated', 'llc', 'llp', 'lp', 'pc', 'apc', 'pllc', 'plc', 'corp', 'corporation', 'co',
  'company', 'ltd', 'limited', 'psc', 'sc']);
const LEGAL = new Set([...FORMS, 'a', 'professional', 'prof', 'medical', 'dental', 'optometric', 'podiatric', 'chiropractic',
  'psychological', 'nursing', 'md', 'mds', 'dds', 'od', 'dpm', 'dc', 'phd', 'psyd']);
// Language and nationality words that a few clinicians also carry as a surname ("Armenian"). Alone they are the
// App's language filter labels, not a name; a full name with them is still matched by the name rule.
const NOT_SURNAMES = new Set(['spanish', 'mandarin', 'cantonese', 'korean', 'tagalog', 'vietnamese', 'persian', 'farsi',
  'armenian', 'russian', 'japanese', 'hebrew', 'arabic', 'hindi', 'french', 'english', 'german', 'italian', 'portuguese',
  'punjabi', 'thai', 'urdu', 'gujarati', 'bengali', 'ukrainian', 'polish', 'greek', 'turkish', 'chinese', 'filipino']);
// A legal tail is a run of these words at the end of a name, e.g. "a medical corporation", "md inc", "a professional corp".
const GENERIC = new Set(['the', 'of', 'and', 'a', 'an', 'in', 'for', 'at', 'on', 'by', 'to', 'de', 'del', 'la', 'los', 'las', 'el',
  'medical', 'medicine', 'group', 'groups', 'center', 'centers', 'centre', 'clinic', 'clinics', 'health', 'healthcare', 'care',
  'associates', 'assoc', 'association', 'services', 'service', 'physicians', 'physician', 'doctors', 'doctor', 'partners', 'practice',
  'practices', 'family', 'pediatrics', 'pediatric', 'internal', 'surgery', 'surgical', 'surgeons', 'surgeon', 'orthopedic',
  'orthopedics', 'orthopaedic', 'orthopaedics', 'dental', 'dentistry', 'dentists', 'eye', 'eyes', 'vision', 'optometry',
  'optometric', 'therapy', 'therapies', 'physical', 'rehab', 'rehabilitation', 'wellness', 'institute', 'hospital', 'hospitals',
  'foundation', 'network', 'specialists', 'specialty', 'specialties', 'primary', 'urgent', 'community', 'management', 'women',
  'womens', 'children', 'childrens', 'mental', 'behavioral', 'counseling', 'psychology', 'psychiatry', 'psychiatric', 'neurology',
  'cardiology', 'dermatology', 'skin', 'heart', 'spine', 'sports', 'pain', 'foot', 'ankle', 'podiatry', 'chiropractic', 'allergy',
  'asthma', 'ent', 'ear', 'nose', 'throat', 'sleep', 'diabetes', 'endocrinology', 'gastroenterology', 'digestive', 'urology',
  'kidney', 'lung', 'pulmonary', 'rheumatology', 'arthritis', 'cancer', 'oncology', 'imaging', 'radiology', 'laboratory', 'lab',
  'pharmacy', 'home', 'hospice', 'senior', 'university', 'college', 'school', 'department', 'dept', 'county', 'city', 'state',
  'california', 'southern', 'socal', 'west', 'westside', 'los', 'angeles', 'american', 'national', 'united', 'pacific', 'general',
  'office', 'offices', 'professional', 'prof', 'integrated', 'integrative', 'comprehensive', 'advanced', 'premier', 'quality',
  'complete', 'total', 'new', 'life', 'living', 'body', 'mind', 'healing', 'recovery', 'treatment', 'consultants', 'consulting',
  'solutions', 'systems', 'partners', 'alliance', 'plus', 'first', 'best', 'better', 'my', 'your', 'our', 'center', 'inc', 'llc',
  'pc', 'apc', 'corp', 'corporation', 'company', 'co', 'ltd', 'md', 'dds', 'od', 'dpm', 'dc', 'phd', 'psyd', 'np', 'pa', 'lcsw',
  'mft', 'lmft', 'psc', 'pllc', 'llp', 'lp', 'smile', 'smiles', 'dentist', 'teeth', 'tooth', 'optical', 'optometrists', 'nurse',
  'nurses', 'practitioner', 'practitioners', 'therapist', 'therapists', 'counselor', 'counselors', 'social', 'work', 'worker']);
const ADDR = new Map(Object.entries({street: 'st', str: 'st', avenue: 'ave', av: 'ave', boulevard: 'blvd', blv: 'blvd', drive: 'dr',
  road: 'rd', place: 'pl', lane: 'ln', court: 'ct', parkway: 'pkwy', highway: 'hwy', terrace: 'ter', circle: 'cir', square: 'sq',
  plaza: 'plz', way: 'way', north: 'n', south: 's', east: 'e', west: 'w', suite: 'ste', floor: 'fl', building: 'bldg'}));
const UNIT = new Set(['ste', 'suite', 'unit', 'fl', 'floor', 'rm', 'room', 'bldg', 'building', 'apt', 'no', 'num']);

// Words with their case kept (a rare surname counts only when written like a name, with a capital).
function caseWords(s) {
  const f = String(s).normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .replace(/&/g, ' and ').replace(/['\u2019`]/g, '').replace(/[^A-Za-z0-9]+/g, ' ').trim();
  return f ? f.split(' ') : [];
}
const fold = s => caseWords(s).join(' ').toLowerCase();
const words = s => { const f = fold(s); return f ? f.split(' ') : []; };
const addrWords = s => words(s).map(w => ADDR.get(w) || w);

function stripLegal(ws) {
  let end = ws.length;
  while (end > 0 && LEGAL.has(ws[end - 1])) end--;
  return ws.slice(end).some(w => FORMS.has(w)) ? ws.slice(0, end) : ws;
}

// ---- terms -----------------------------------------------------------------------------------------------

function loadTerms(parsedFile, placeNames) {
  const plain = new Map(), addr = new Map(), common = new Set();
  const counts = {name: 0, surname: 0, id: 0, phone: 0, practice: 0, address: 0, skipped_place_names: 0};
  const places = new Set((placeNames || []).map(fold).filter(Boolean));
  const add = (map, kind, ws) => {
    if (!ws.length || ws.length > MAX_WORDS) return;
    const k = ws.join(' ');
    // A term that is exactly a Census place name ("Beverly Hills" for "Beverly Hills Inc") says nothing about a
    // real practice or person; the full name is still matched.
    if (places.has(k)) { counts.skipped_place_names++; return; }
    if (!map.has(k)) { map.set(k, kind); counts[kind]++; }
  };
  const addPractice = name => {
    if (!name) return;
    const ws = words(name);
    if (!ws.length) return;
    const core = stripLegal(ws);
    const distinctive = core.some(w => !GENERIC.has(w) && w.length >= 3 && !/^\d+$/.test(w));
    const legalTail = core.length < ws.length;
    const oneWordOk = w => w.length >= 4 && !common.has(w);
    if ((distinctive || legalTail) && (ws.length >= 2 ? true : oneWordOk(ws[0]))) add(plain, 'practice', ws);
    if (distinctive && core.length && (core.length >= 2 || oneWordOk(core[0]))) add(plain, 'practice', core);
  };
  const addAddress = line => {
    if (!line) return;
    const ws = addrWords(line);
    if (ws.length >= 2 && /^\d+[a-z]?$/.test(ws[0]) && !UNIT.has(ws[1])) {
      // House number and street; drop a trailing unit ("ste 200") so "123 Main St Ste 4" still matches "123 Main St".
      const u = ws.findIndex((w, i) => i > 1 && UNIT.has(w));
      const street = u > 0 ? ws.slice(0, u) : ws;
      // At least a number, a street word of 3+ letters and one more word ("1 N" alone is not an address).
      if (street.length >= 3 && street.slice(1).some(w => /[a-z]{3,}/.test(w))) add(addr, 'address', street);
    }
  };
  const text = fs.readFileSync(parsedFile, 'utf8');
  const sha256 = crypto.createHash('sha256').update(text).digest('hex');
  const rows = text.split('\n').filter(l => l.trim()).map(l => JSON.parse(l));
  // A one-word practice name that is also a common surname or first name ("Smith DDS Inc") is matched only in full.
  for (const r of rows) if (r.kind === 'providers') {
    const f = r.fields || {};
    if (f.last_name_national_npis > 2) for (const w of words(f.last_name)) common.add(w);
    for (const w of words(f.first_name)) common.add(w);
  }
  for (const r of rows) {
    const f = r.fields || {};
    if (r.kind === 'providers') {
      const first = words(f.first_name), last = words(f.last_name), middle = words(f.middle_name);
      if (first.length && last.length && first.every(w => w.length >= 2) && last.join('').length >= 2) {
        add(plain, 'name', [...first, ...last]);
        if (middle.length) {
          add(plain, 'name', [...first, ...middle, ...last]);
          add(plain, 'name', [...first, middle[0][0], ...last]);
        }
      }
      if (last.length && last.join('').length >= 5 && f.last_name_national_npis > 0 && f.last_name_national_npis <= 2 &&
        !NOT_SURNAMES.has(last.join(' '))) add(plain, 'surname', last);
      for (const id of [f.npi, f.ind_pac_id, f.org_pac_id, ...(f.ind_enrl_ids || [])]) if (id) add(plain, 'id', words(id));
      if (f.phone && /^\d{10}$/.test(f.phone)) add(plain, 'phone', [f.phone]);
      addPractice(f.practice_name);
      addAddress(f.address_line_1);
      addAddress(f.address_line_2);
    } else if (r.kind === 'practices') {
      addPractice(f.practice_name);
      if (f.org_pac_id) add(plain, 'id', words(f.org_pac_id));
    } else if (r.kind === 'locations') {
      addAddress(f.address_line_1);
      addAddress(f.address_line_2);
      for (const p of f.phones || []) if (/^\d{10}$/.test(p)) add(plain, 'phone', [p]);
    }
  }
  return {plain, addr, counts, sha256};
}

// ---- scanning --------------------------------------------------------------------------------------------

function scanString(s, terms, onHit) {
  const orig = caseWords(s);
  if (!orig.length) return;
  const p = orig.map(w => w.toLowerCase());
  const a = p.map(w => ADDR.get(w) || w);
  for (let i = 0; i < p.length; i++) {
    let k = '', ka = '';
    for (let n = 1; n <= MAX_WORDS && i + n <= p.length; n++) {
      k = n === 1 ? p[i] : k + ' ' + p[i + n - 1];
      ka = n === 1 ? a[i] : ka + ' ' + a[i + n - 1];
      const hit = terms.plain.get(k);
      if (hit && (hit !== 'surname' || /^[A-Z]/.test(orig[i]))) onHit(hit, k);
      const ah = terms.addr.get(ka);
      if (ah) onHit(ah, ka);
    }
    // Phone numbers written in groups: 310 555 0123, (310) 555-0123.
    if (/^\d{3}$/.test(p[i]) && /^\d{3}$/.test(p[i + 1] || '') && /^\d{4}$/.test(p[i + 2] || '')) {
      const ph = p[i] + p[i + 1] + p[i + 2];
      if (terms.plain.get(ph)) onHit(terms.plain.get(ph), ph);
    }
  }
}

function walkJson(v, at, visit) {
  if (typeof v === 'string' || typeof v === 'number') visit(String(v), at);
  else if (Array.isArray(v)) v.forEach((x, i) => walkJson(x, `${at}[${i}]`, visit));
  else if (v && typeof v === 'object') for (const k of Object.keys(v)) walkJson(v[k], /^[A-Za-z_$][\w$]*$/.test(k) ? `${at}.${k}` : `${at}[${JSON.stringify(k)}]`, visit);
}

function listFiles(p, out) {
  const st = fs.statSync(p);
  if (st.isDirectory()) {
    for (const e of fs.readdirSync(p).sort()) if (!SKIP_DIRS.has(e)) listFiles(path.join(p, e), out);
  } else if (st.isFile() && TEXT_EXT.has(path.extname(p).toLowerCase())) out.push(p);
  return out;
}

const mask = t => t.split(' ').map(w => (/^\d+$/.test(w) ? w.slice(0, 2) + '#'.repeat(Math.max(0, w.length - 2)) : w[0] + '*'.repeat(w.length - 1))).join(' ');

function scanFiles(files, terms) {
  const hits = [];
  for (const file of files) {
    const text = fs.readFileSync(file, 'utf8');
    const push = where => (kind, term) => hits.push({file, where, kind, term, masked: mask(term)});
    let json = null;
    if (file.endsWith('.json')) { try { json = JSON.parse(text); } catch { json = null; } }
    if (json !== null) walkJson(json, '$', (s, at) => scanString(s, terms, push(at)));
    else if (file.endsWith('.jsonl')) text.split('\n').forEach((l, i) => { if (l.trim()) walkJson(JSON.parse(l), `line ${i + 1}`, (s, at) => scanString(s, terms, push(at))); });
    else text.split('\n').forEach((l, i) => scanString(l, terms, push(`line ${i + 1}`)));
  }
  return hits;
}

function main() {
  const args = process.argv.slice(2);
  const take = name => { const i = args.indexOf(name); if (i < 0) return null; const v = args[i + 1]; args.splice(i, 2); return v; };
  const parsed = take('--parsed'), report = take('--report');
  const placesFile = take('--places') || path.join(__dirname, '..', 'data', 'zcta.json');
  const show = args.includes('--show');
  const targets = args.filter(a => a !== '--show');
  if (!parsed || !targets.length) { process.stderr.write('usage: leak-check.cjs --parsed <raw/cms/parsed.jsonl> [--report <file>] [--places <zcta.json>] [--show] <file or folder>...\n'); process.exit(2); }
  const zc = fs.existsSync(placesFile) ? JSON.parse(fs.readFileSync(placesFile, 'utf8')).zctas || [] : [];
  const terms = loadTerms(parsed, zc.flatMap(z => [z.city, z.neighborhood]).filter(Boolean));
  const files = targets.flatMap(t => listFiles(path.resolve(t), []));
  const hits = scanFiles(files, terms);
  const rel = f => path.relative(process.cwd(), f) || f;
  const out = masked => [
    'Visitwise leak check (tools/leak-check.cjs)',
    `terms from parsed.jsonl sha256 ${terms.sha256}: ` + Object.entries(terms.counts).map(([k, v]) => `${k} ${v}`).join(', '),
    `files scanned: ${files.length}`,
    ...files.map(f => `  ${rel(f)}  sha256 ${crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex')}`),
    `hits: ${hits.length}`,
    ...hits.slice(0, 200).map(h => `  ${rel(h.file)} ${h.where}: ${h.kind} "${masked ? h.masked : h.term}"`),
    ...(hits.length > 200 ? [`  ... ${hits.length - 200} more`] : [])
  ];
  process.stdout.write(out(!show).join('\n') + '\n');
  if (report) fs.writeFileSync(report, out(true).join('\n') + '\n'); // the report never shows a term
  process.exit(hits.length ? 1 : 0);
}

if (require.main === module) main();
module.exports = {fold, words, loadTerms, scanString};
