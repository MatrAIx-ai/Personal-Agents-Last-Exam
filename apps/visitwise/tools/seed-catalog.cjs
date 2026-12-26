'use strict';
// The public half of the v2 seeds: Zocdoc-listed Los Angeles County providers as the saved pages show them
// (tools/zocdoc-parse.cjs records), joined to the CMS Doctors and Clinicians file (tools/cms-index.cjs) by NPI, or by
// name and ZIP where the page shows no NPI. Node built-ins only; deterministic for the same inputs.
//
//   buildCatalog({zocdocDir, cms, rewrites, geocodes, allowZipCentroid, zcta})  ->  {catalog, queue, report}
//
// What is copied as shown: names, credentials, specialty labels, offices (street, suite, city, ZIP, map point, phone),
// practice names, ratings and counts, review author labels, dates and stars, languages, gender, highlights, board
// certifications, hospitals, education, awards, visit reasons, the carriers and plans listed, and the photo. From CMS:
// the NPI where the page has none, the group's published name, PAC id and size, the office phone where Zocdoc shows
// none, the gender where the page has none, and the earliest archived release that lists the NPI. Review text and
// the "About" text are expression: they reach the seed only through the rewrite stage (`rewrites`, keyed by record
// id; text_policy "rewritten"). Nothing else is invented here; the synthetic records are tools/seed-synthetic.cjs.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const SM = require('./specialty-map.cjs');

const sha1 = s => crypto.createHash('sha1').update(s).digest('hex');
const sha256 = s => crypto.createHash('sha256').update(s).digest('hex');
const fold = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const slug = s => fold(s).replace(/ /g, '-') || 'x';
const pad = (n, w) => String(n).padStart(w, '0');
const uniq = list => [...new Set(list.filter(x => x !== null && x !== undefined && x !== ''))];
const readJsonl = file => (fs.existsSync(file) ? fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)) : []);
const round2 = x => (x === null || x === undefined ? null : Math.round(x * 100) / 100);

// ---------------------------------------------------------------------------------------------------------------
// Formatting that changes no fact: phone digits as (xxx) xxx-xxxx, CMS's capitalised legal names in title case.
function phoneOf(s) {
  const d = String(s || '').replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '');
  return d.length === 10 ? '(' + d.slice(0, 3) + ') ' + d.slice(3, 6) + '-' + d.slice(6) : null;
}
const UPPER = new Set(['LLC', 'LLP', 'PC', 'APC', 'PLLC', 'MD', 'DO', 'DDS', 'DMD', 'OD', 'DPM', 'PA', 'NP', 'INC', 'II', 'III', 'IV', 'USA', 'UCLA',
  'USC', 'LA', 'HIV', 'ENT', 'OB', 'GYN', 'MFT', 'LCSW', 'PT', 'DC', 'AMC', 'AMG', 'CHLA', 'MSO', 'IPA']);
const LOWER = new Set(['of', 'and', 'the', 'for', 'at', 'in', 'on', 'a', 'an', 'de', 'del', 'la', 'y']);
function titleCase(name) {
  if (!name) return null;
  if (name !== name.toUpperCase()) return name;   // already mixed case: as published
  return name.toLowerCase().split(/(\s+|-|\/)/).map((w, i) => {
    const u = w.toUpperCase().replace(/[.,]/g, '');
    if (UPPER.has(u) && u !== 'INC') return w.toUpperCase();
    if (u === 'INC') return 'Inc' + (w.endsWith('.') ? '.' : '');
    if (i > 0 && LOWER.has(w)) return w;
    return w.charAt(0).toUpperCase() + w.slice(1);
  }).join('');
}
const STREET_ABBR = {street: 'st', avenue: 'ave', av: 'ave', boulevard: 'blvd', drive: 'dr', place: 'pl', lane: 'ln', road: 'rd', suite: 'ste',
  south: 's', north: 'n', east: 'e', west: 'w', highway: 'hwy', parkway: 'pkwy', court: 'ct', circle: 'cir', plaza: 'plz', floor: 'fl'};
const streetKey = s => fold(s).split(' ').map(w => STREET_ABBR[w] || w).join(' ');
const streetNumber = s => (/^\s*(\d+)/.exec(s || '') || [])[1] || null;

// ---------------------------------------------------------------------------------------------------------------
// Rewrite stage. `rewrites` is a JSON file {schema, entries: {"<record id>|<field>": {source_sha256, text}}}. An
// entry is used only while its source hash matches the text on the page, so a re-saved page with a changed review
// goes back on the queue. A verbatim policy would replace this stage without reshaping anything.
// Office policy the provider's own About text states (for now the no-show fee, e.g. "No-shows will be subject to a
// $100.00 fee"). The practice's policy versions then use it instead of a generated fee, so the page and the rule agree.
function publishedPolicy(text) {
  const m = text && /no[- ]?shows?\b[^$]{0,60}\$\s?(\d{1,4})(?:\.(\d{2}))?/i.exec(text);
  return m ? {no_show_fee_cents: Number(m[1]) * 100 + Number(m[2] || 0), quote: m[0]} : null;
}
// A rewrite must say it in new words: it may share no run of REWRITE_MAX_RUN or more words with its own original
// (case and punctuation ignored). One that does is not used; it goes back on the queue with the shared run.
// Proper names are facts, not wording, and stay as written: a run of two or more capitalised words in the original
// (with of, and, at, in, the, for, de, del, la, los or y between them), such as "Drexel University College of
// Medicine" or "Dr. Alice Abrahamian", is left out of the comparison wherever it appears in either text (unless the
// original is written mostly in capitals, where capitals mark no names).
const REWRITE_MAX_RUN = 5;
const CONNECTORS = new Set(['of', 'and', 'at', 'in', 'the', 'for', 'de', 'del', 'la', 'los', 'las', 'y']);
const caseTokens = t => String(t).replace(/['\u2019]/g, '').split(/[^\p{L}\p{N}]+/u).filter(Boolean);
const runWords = t => caseTokens(t).map(w => w.toLowerCase());
function properNames(text) {
  const t = caseTokens(text), names = [];
  // Text written in capitals says nothing about names: nothing is left out.
  const words = t.filter(w => /\p{L}{2}/u.test(w));
  if (words.length && words.filter(w => w === w.toUpperCase()).length * 2 > words.length) return names;
  const cap = w => /^\p{Lu}/u.test(w);
  for (let i = 0; i < t.length; i++) {
    if (!cap(t[i])) continue;
    let j = i, caps = 1, last = i;
    while (j + 1 < t.length && (cap(t[j + 1]) || (CONNECTORS.has(t[j + 1].toLowerCase()) && j + 2 < t.length && cap(t[j + 2])))) { j++; if (cap(t[j])) { caps++; last = j; } }
    if (caps >= 2) names.push(t.slice(i, last + 1).map(w => w.toLowerCase()));
    i = last;
  }
  return names;
}
// Each word of a listed name becomes a placeholder that matches nothing.
function maskNames(words, names, side) {
  const out = words.slice();
  for (const n of names) for (let i = 0; i + n.length <= words.length; i++) if (n.every((w, k) => words[i + k] === w)) for (let k = 0; k < n.length; k++) out[i + k] = '\u0000' + side + (i + k);
  return out;
}
function sharedRun(a, b, {names = true} = {}) {
  const list = names ? properNames(a) : [];
  const x = maskNames(runWords(a), list, 'a'), y = maskNames(runWords(b), list, 'b');
  let best = 0, end = 0, prev = new Array(y.length + 1).fill(0);
  for (let i = 1; i <= x.length; i++) {
    const cur = new Array(y.length + 1).fill(0);
    for (let j = 1; j <= y.length; j++) if (x[i - 1] === y[j - 1]) { cur[j] = prev[j - 1] + 1; if (cur[j] > best) { best = cur[j]; end = i; } }
    prev = cur;
  }
  return {words: best, run: x.slice(end - best, end).join(' ')};
}
function rewriteStage(rewrites) {
  const entries = (rewrites && rewrites.entries) || {};
  const queue = [], used = new Set(), checked = {}, longest = {};
  return {
    apply(id, field, source, facts) {
      if (source === null || source === undefined || source === '') return null;
      const key = id + '|' + field, h = sha256(source), e = entries[key];
      if (e && e.source_sha256 === h && typeof e.text === 'string' && e.text.trim()) {
        const shared = sharedRun(source, e.text);
        checked[field] = (checked[field] || 0) + 1;
        if (shared.words < REWRITE_MAX_RUN) {
          longest[field] = Math.max(longest[field] || 0, shared.words);
          used.add(key);
          return e.text;
        }
        queue.push({key, id, field, source_sha256: h, stale: false, shared_run: shared.run, facts: facts || null, source});
        return null;
      }
      queue.push({key, id, field, source_sha256: h, stale: !!e, facts: facts || null, source});
      return null;
    },
    queue, used,
    // How many rewrites were compared with their originals, per field, and the longest run of words any used one shares.
    overlap: () => ({max_shared_run: REWRITE_MAX_RUN - 1, checked: {...checked}, longest_shared_run: {...longest},
      refused: queue.filter(q => q.shared_run).map(q => ({key: q.key, words: runWords(q.shared_run).length}))}),
    unused: () => Object.keys(entries).filter(k => !used.has(k)).sort()
  };
}

// ---------------------------------------------------------------------------------------------------------------
// Zocdoc records

function loadZocdoc(dir) {
  const pages = readJsonl(path.join(dir, 'pages.jsonl'));
  if (!pages.length) throw new Error('No parsed Zocdoc pages in ' + dir + ' (run npm run zocdoc:parse)');
  return {dir, pages, specialties: readJsonl(path.join(dir, 'specialties.jsonl')), listings: readJsonl(path.join(dir, 'listings.jsonl')),
    profiles: readJsonl(path.join(dir, 'profiles.jsonl'))};
}

// One entry per Zocdoc slug: its listing rows (page order) and its latest profile page.
function groupBySlug(z) {
  const by = new Map();
  const get = s => { if (!by.has(s)) by.set(s, {slug: s, zocdoc_id: null, rows: [], profile: null}); return by.get(s); };
  const order = r => [r.source.saved_at, r.source.file, String(r.position || 0).padStart(4, '0')].join('|');
  for (const r of [...z.listings].sort((a, b) => (order(a) < order(b) ? -1 : 1))) {
    if (!r.slug) continue;
    const g = get(r.slug); g.zocdoc_id = g.zocdoc_id || r.zocdoc_id; g.rows.push(r);
  }
  for (const p of z.profiles) {
    if (!p.slug) continue;
    const g = get(p.slug); g.zocdoc_id = g.zocdoc_id || p.zocdoc_id;
    if (!g.profile || p.source.saved_at > g.profile.source.saved_at) g.profile = p;
  }
  return [...by.values()].sort((a, b) => (a.slug < b.slug ? -1 : 1));
}

const mainRow = g => g.rows.find(r => !r.sponsored) || g.rows[0] || null;
const officesOf = g => {
  if (g.profile && g.profile.locations.length) {
    return g.profile.locations.map(l => ({name: l.name || null, street: l.street, suite: l.suite || null, city: l.city, state: l.state || 'CA', zip: l.zip,
      lat: l.lat, lng: l.lng, phone: phoneOf(l.phone), coord: l.lat !== null && l.lng !== null ? 'zocdoc' : null, source: g.profile.source}));
  }
  const out = [];
  for (const r of g.rows) {
    if (!r.address || !r.address.street) continue;
    const a = r.address, key = streetKey(a.street) + '|' + fold(a.suite) + '|' + a.zip;
    let o = out.find(x => x.key === key);
    if (!o) { o = {key, name: null, street: a.street, suite: a.suite || null, city: a.city, state: a.state || 'CA', zip: a.zip, lat: null, lng: null, phone: null, coord: null, source: r.source}; out.push(o); }
    if (!o.name && r.location_name) o.name = r.location_name;
    if (o.lat === null && r.coords) { o.lat = r.coords.lat; o.lng = r.coords.lng; o.coord = 'zocdoc'; }
  }
  return out.map(({key, ...o}) => o);
};

// ---------------------------------------------------------------------------------------------------------------
// CMS join

function cmsMatch(cms, g, name, offices) {
  const npi = g.profile && g.profile.npi;
  if (npi) {
    const c = cms.byNpi.get(npi) || null;
    return {clinician: c, method: c ? 'npi' : 'npi-not-in-cms', npi};
  }
  if (!name.person || !name.last || !name.first) return {clinician: null, method: 'not-a-clinician', npi: null};
  const zips = new Set(offices.map(o => o.zip));
  const key = fold(name.last).replace(/ /g, '') + '|' + fold(name.first).split(' ')[0];
  const cands = (cms.byName.get(key) || []).filter(c => c.rows.some(r => r.zip && zips.has(String(r.zip).slice(0, 5))));
  if (cands.length === 1) return {clinician: cands[0], method: 'name+zip', npi: cands[0].npi};
  if (cands.length > 1) {
    // Several clinicians of that name in the office's ZIP: the credential and middle initial decide, else no join.
    const cred = (name.credentials[0] || '').replace(/\W/g, '').toUpperCase();
    const mid = fold(name.middle).charAt(0);
    const narrowed = cands.filter(c => (!cred || String(c.credential || '').replace(/\W/g, '').toUpperCase() === cred) && (!mid || fold(c.middle_name).charAt(0) === mid));
    if (narrowed.length === 1) return {clinician: narrowed[0], method: 'name+zip+credential', npi: narrowed[0].npi};
    return {clinician: null, method: 'ambiguous', npi: null, candidates: cands.length};
  }
  return {clinician: null, method: 'no-match', npi: null};
}
// The CMS practice rows at one office: same ZIP, the same street number first.
function cmsRowsAt(c, office) {
  if (!c) return [];
  const zipRows = c.rows.filter(r => String(r.zip || '').slice(0, 5) === office.zip);
  const n = streetNumber(office.street);
  const same = zipRows.filter(r => streetNumber(r.street) === n);
  return same.length ? same : zipRows;
}

// ---------------------------------------------------------------------------------------------------------------
// Carriers, plans

const PLAN_TYPES = [[/medi-?cal|medicaid/i, 'Medi-Cal'], [/medicare/i, 'Medicare Advantage'], [/\bppo\b/i, 'PPO'], [/\bhmo\b/i, 'HMO'], [/\bepo\b/i, 'EPO'],
  [/\bpos\b/i, 'POS']];
const planType = name => (PLAN_TYPES.find(([re]) => re.test(name)) || [null, null])[1];
const carrierId = name => slug(name);
function markOf(name, salt) {
  const words = String(name).replace(/[^A-Za-z' -]/g, ' ').split(/\s+/).filter(w => w && !['of', 'and', 'the', '&'].includes(w.toLowerCase()));
  const initials = ((words[0] || 'V')[0] + (words[1] ? words[1][0] : '')).toUpperCase().replace(/[^A-Z]/g, '') || 'V';
  const h = parseInt(sha1(salt + ':' + name).slice(0, 8), 16);
  return {initials, shape: ['circle', 'square', 'rounded', 'hexagon', 'shield', 'diamond'][h % 6], hue: Math.floor(h / 6) % 360};
}

// ---------------------------------------------------------------------------------------------------------------
// Visit reasons

const NOT_NEW = /follow.?up|results|patient history|discharge|post.?op|established/i;
const NOT_VIDEO = /physical|check.?up|well.?baby|well.?child|immuniz|vaccin|shot\b|removal|exam\b|urinalysis|x-ray|cleaning|filling|injection|biopsy|test(ing)?\b|screening|ultrasound|mri|ct scan|mammogra|procedure|surgery|splinter|stitches/i;
const reasonId = label => slug(label);

// v1 specialty ids to the v2 (Zocdoc) slugs, for the Visitwise reasons kept where Zocdoc has none saved yet.
const V1_SPECIALTY = {
  'family-medicine': ['family-physicians', 'primary-care-doctors'], 'internal-medicine': ['internists', 'primary-care-doctors'], pediatrics: ['pediatricians'],
  obgyn: ['obgyns', 'midwives'], dermatology: ['dermatologists'],
  dentistry: ['dentists', 'cosmetic-dentists', 'pediatric-dentists', 'endodontists', 'periodontists', 'prosthodontists', 'oral-surgeons', 'orthodontists'],
  psychiatry: ['psychiatrists'], psychology: ['psychologists'], 'therapy-counseling': ['therapist-counselors', 'marriage-and-family-therapists', 'psychotherapists'],
  ophthalmology: ['ophthalmologists', 'eye-doctors'], optometry: ['optometrists', 'eye-doctors'], cardiology: ['cardiologists'],
  orthopedics: ['orthopedic-surgeons', 'hand-surgeons', 'sports-medicine-specialists'], ent: ['ear-nose-throat-doctors'], gastroenterology: ['gastroenterologists'],
  podiatry: ['podiatrists'], urology: ['urologists'], neurology: ['neurologists'], 'allergy-immunology': ['allergists'], endocrinology: ['endocrinologists'],
  rheumatology: ['rheumatologists'], pulmonology: ['pulmonologists'], 'physical-therapy': ['physical-therapists'], chiropractic: ['chiropractors'],
  'nurse-practitioner': ['nurse-practitioners', 'physician-assistants']
};
const V1_OF = {};
for (const [v1, list] of Object.entries(V1_SPECIALTY)) for (const s of list) if (!V1_OF[s]) V1_OF[s] = v1;
// The GUI's specialty icons are named after the v1 ids.
const ICON = s => V1_OF[s] || ({'urgent-care': 'family-medicine', 'immediate-care-clinics': 'family-medicine', 'pediatric-immediate-care-clinics': 'pediatrics',
  'retail-clinics': 'family-medicine', 'travel-medicine-specialists': 'family-medicine', 'emergency-medicine-physicians': 'family-medicine',
  'orthopedic-immediate-care-clinics': 'orthopedics', 'physiatrists': 'physical-therapy', 'speech-language-pathologists': 'physical-therapy',
  'sleep-medicine-specialists': 'pulmonology', 'neurosurgeons': 'neurology', 'pain-management-specialists': 'orthopedics'}[s] || null);

function packageSpecialties(z, v1Specialties) {
  const dir = new Map(z.specialties.map((s, i) => [s.slug, {label: s.label, order: i + 1}]));
  const v1 = new Map((v1Specialties || []).map(s => [s.id, s]));
  return SM.SPECIALTIES.map((s, i) => {
    const d = dir.get(s.slug), old = v1.get(V1_OF[s.slug]);
    return {id: s.slug, label: s.label, plural: d ? d.label : s.label + 's', icon: ICON(s.slug), cms_pri_spec: s.cms,
      aliases: uniq([...s.card_labels, ...(old && V1_SPECIALTY[old.id][0] === s.slug ? old.aliases : [])]), facility: s.facility,
      order: d ? d.order : 100 + i};
  });
}

// ---------------------------------------------------------------------------------------------------------------
// The catalogue

function buildCatalog(opt) {
  const z = loadZocdoc(opt.zocdocDir), cms = opt.cms, zcta = opt.zcta;
  const rw = rewriteStage(opt.rewrites);
  const geocodes = opt.geocodes || {};
  const report = {pages: z.pages.map(p => ({file: p.file, kind: p.kind, sha256: p.sha256, saved_at: p.saved_at, url: p.url, records: p.records})),
    excluded: [], merged: [], joins: {}, coords: {}, gender_checks: {agree: 0, differ: [], cms_only: 0, page_only: 0, none: 0}, specialty_unmapped: []};
  const inCounty = zip => zcta.has(String(zip || '').slice(0, 5));
  const groups = groupBySlug(z);

  // 1. Provider candidates with their offices and CMS match.
  const cands = [];
  for (const g of groups) {
    const row = mainRow(g), prof = g.profile;
    const name = prof ? prof.name : row.name;
    const offices = officesOf(g);
    const virtualOnly = !offices.length;
    const labels = uniq([prof && prof.specialty_label, ...g.rows.map(r => r.specialty_label)]);
    const specs = uniq(labels.map(SM.slugOfLabel));
    if (!specs.length) {
      const q = g.rows.map(r => r.query.specialty_slug).find(Boolean);
      if (q) specs.push(q);
    }
    const c = {g, row, prof, name, offices, virtualOnly, labels, specs, zid: g.zocdoc_id, video: g.rows.some(r => r.video) || !!(prof && prof.video) || g.rows.some(r => r.virtual_tag)};
    c.match = cmsMatch(cms, g, name, offices);
    cands.push(c);
  }
  // 2. A clinician with a second, video-only listing: merge it into the in-person one (same NPI, else the same name
  // as shown and the same specialty).
  const kept = [];
  for (const c of cands) {
    if (!c.virtualOnly) { kept.push(c); continue; }
    const twin = cands.find(o => !o.virtualOnly && o !== c && ((c.match.npi && o.match.npi === c.match.npi) ||
      (o.name.display === c.name.display && o.specs[0] === c.specs[0])));
    if (twin) { twin.video = true; (twin.twins = twin.twins || []).push(c); report.merged.push({slug: c.g.slug, into: twin.g.slug, by: c.match.npi && twin.match.npi === c.match.npi ? 'npi' : 'name+specialty'}); continue; }
    report.excluded.push({slug: c.g.slug, reason: 'video-only listing without an office address'});
  }
  const providers0 = [];
  for (const c of kept) {
    if (!c.offices.some(o => inCounty(o.zip))) { report.excluded.push({slug: c.g.slug, reason: 'no office in Los Angeles County', zip: c.offices[0].zip}); continue; }
    if (!c.specs.length || !c.specs.every(s => SM.SPECIALTIES.some(x => x.slug === s))) {
      report.excluded.push({slug: c.g.slug, reason: 'specialty label not among the 72', labels: c.labels}); report.specialty_unmapped.push(...c.labels); continue;
    }
    // Offices in LA County first (the seed region is the first one's); out-of-county offices are kept after them.
    c.offices = [...c.offices.filter(o => inCounty(o.zip)), ...c.offices.filter(o => !inCounty(o.zip))];
    providers0.push(c);
    report.joins[c.match.method] = (report.joins[c.match.method] || 0) + 1;
  }

  // 3. Practices: the Zocdoc practice of the profile, else the CMS group of the matched clinician at the first office,
  // else the office name shown on a results row, else the clinician's own office (named after the clinician as shown).
  const pacToZoc = new Map();
  for (const c of providers0) {
    const zp = c.prof && c.prof.practices[0];
    const row = cmsRowsAt(c.match.clinician, c.offices[0]).find(r => r.org_pac_id);
    c.cmsRow = row || cmsRowsAt(c.match.clinician, c.offices[0])[0] || null;
    if (zp && row) pacToZoc.set(row.org_pac_id, 'z:' + zp.practice_id);
  }
  const practices = new Map();
  for (const c of providers0) {
    const zp = c.prof && (c.prof.practices[0] || (c.prof.practice_names[0] ? {name: c.prof.practice_names[0], practice_id: null} : null));
    const row = c.cmsRow && c.cmsRow.org_pac_id ? c.cmsRow : null;
    let key, name, basis;
    if (!c.name.person) { key = 'fac:' + c.zid; name = c.name.display; basis = 'facility'; }
    else if (zp && zp.practice_id) { key = 'z:' + zp.practice_id; name = zp.name; basis = 'zocdoc'; }
    else if (zp) { key = 'zn:' + fold(zp.name); name = zp.name; basis = 'zocdoc'; }
    else if (row && pacToZoc.has(row.org_pac_id)) { key = pacToZoc.get(row.org_pac_id); name = null; basis = 'zocdoc'; }
    else if (row) { key = 'pac:' + row.org_pac_id; name = titleCase(row.group_name); basis = 'cms'; }
    else if (c.offices[0].name) { key = 'on:' + fold(c.offices[0].name) + '|' + c.offices[0].zip; name = c.offices[0].name; basis = 'zocdoc-office'; }
    else { key = 'solo:' + c.zid; name = c.name.display.replace(/^Dr\.\s+/, ''); basis = 'clinician'; }
    if (!practices.has(key)) practices.set(key, {key, name, basis, zocdoc_practice_id: key.startsWith('z:') ? key.slice(2) : null, cms: null, members: []});
    const pr = practices.get(key);
    if (!pr.name && name) pr.name = name;
    if (row && !pr.cms) pr.cms = row;
    pr.members.push(c);
    c.practice = pr;
  }
  // Ids from the name; a second practice of the same name gets -2 (ordered by PAC id, then key).
  const byIdBase = new Map();
  for (const pr of practices.values()) {
    const base = 'prac-' + slug(pr.name).slice(0, 48).replace(/-+$/, '');
    if (!byIdBase.has(base)) byIdBase.set(base, []);
    byIdBase.get(base).push(pr);
  }
  for (const [base, list] of byIdBase) {
    list.sort((a, b) => String(a.cms ? a.cms.org_pac_id : '~' + a.key).localeCompare(String(b.cms ? b.cms.org_pac_id : '~' + b.key)));
    list.forEach((pr, i) => { pr.id = i ? base + '-' + (i + 1) : base; });
  }

  // 4. Locations (offices) per practice.
  const locations = new Map();
  for (const c of providers0) {
    c.location_ids = [];
    for (const o of c.offices) {
      // Letters only (each hex digit as a to p), so no ID reads as a phone number or other digit run.
      const id = 'loc-' + sha1([c.practice.id, streetKey(o.street), fold(o.suite), o.zip].join('|')).slice(0, 10).replace(/[0-9a-f]/g, h => String.fromCharCode(97 + parseInt(h, 16)));
      if (!locations.has(id)) {
        const cmsRow = cmsRowsAt(c.match.clinician, o).find(r => r.phone);
        let lat = o.lat, lng = o.lng, coordSource = o.coord;
        const gkey = [o.street, o.city, o.state, o.zip].join(', ');
        if (lat === null && geocodes[gkey]) { lat = geocodes[gkey].lat; lng = geocodes[gkey].lng; coordSource = 'census-geocoder'; }
        if (lat === null && opt.allowZipCentroid && zcta.get(o.zip)) { lat = zcta.get(o.zip).lat; lng = zcta.get(o.zip).lng; coordSource = 'zip-centroid'; }
        locations.set(id, {id, practice: c.practice, name: o.name, street: o.street, suite: o.suite, city: o.city, state: o.state, zip: o.zip, lat, lng,
          coord_source: coordSource, phone: o.phone || (cmsRow ? phoneOf(cmsRow.phone) : null), phone_source: o.phone ? 'zocdoc' : cmsRow && cmsRow.phone ? 'cms' : null,
          geocode_key: gkey, in_county: inCounty(o.zip), source: o.source});
      } else {
        const l = locations.get(id);
        if (l.lat === null && o.lat !== null) { l.lat = o.lat; l.lng = o.lng; l.coord_source = o.coord; }
        if (!l.name && o.name) l.name = o.name;
        if (!l.phone && o.phone) { l.phone = o.phone; l.phone_source = 'zocdoc'; }
      }
      if (!c.location_ids.includes(id)) c.location_ids.push(id);
    }
  }
  for (const l of locations.values()) report.coords[l.coord_source || 'none'] = (report.coords[l.coord_source || 'none'] || 0) + 1;

  // 5. Carriers and plans as listed.
  const carriers = new Map(), plans = new Map();
  const carrier = (name, zid) => {
    const id = carrierId(name);
    if (!carriers.has(id)) carriers.set(id, {id, name, zocdoc_id: zid || null, mark: markOf(name, 'carrier')});
    if (zid && !carriers.get(id).zocdoc_id) carriers.get(id).zocdoc_id = zid;
    return id;
  };
  const planOf = (carrierName, planName, carrierZid, planZid) => {
    const cid = carrier(carrierName, carrierZid);
    const full = planName.toLowerCase().startsWith(carrierName.toLowerCase()) ? planName : carrierName + ' ' + planName;
    const id = slug(full);
    if (!plans.has(id)) plans.set(id, {id, carrier_id: cid, name: full, zocdoc_id: planZid || null, type: planType(full)});
    return id;
  };
  // "Aetna - PPO" in the search box: carrier "Aetna", plan "PPO".
  const queryPlan = q => {
    if (!q || !q.insurance_label || !q.plan_id) return null;
    const [cn, ...rest] = q.insurance_label.split(/\s+-\s+/);
    return rest.length ? planOf(cn.trim(), rest.join(' - ').trim(), q.carrier_id, q.plan_id) : null;
  };

  // 6. Package visit reasons from the saved profiles (labels and ids as shown).
  const reasons = new Map();
  const addReason = (label, zid, specs) => {
    const id = reasonId(label);
    if (!reasons.has(id)) reasons.set(id, {id, label, zocdoc_id: zid || null, specialty_ids: [], new_patient_ok: !NOT_NEW.test(label), video_ok: !NOT_VIDEO.test(label), source: 'zocdoc'});
    const r = reasons.get(id);
    for (const s of specs) if (!r.specialty_ids.includes(s)) r.specialty_ids.push(s);
    return id;
  };

  // 7. Providers.
  const reviews = [];
  const providers = [];
  for (const c of providers0) {
    const zid = c.zid, id = 'prv-z' + zid, prof = c.prof, rows = c.g.rows, cl = c.match.clinician;
    const fields = [];   // provenance: fields not as shown on a Zocdoc page
    // Gender: the page's "Provider's gender", checked against CMS.
    const pageGender = prof && prof.gender ? prof.gender.toLowerCase() : null;
    const cmsGender = cl && cl.gender ? cl.gender.toLowerCase() : null;
    let gender = pageGender || cmsGender || null;
    if (pageGender && cmsGender) { if (pageGender === cmsGender) report.gender_checks.agree++; else report.gender_checks.differ.push(id); }
    else if (cmsGender) { report.gender_checks.cms_only++; fields.push('gender'); } else if (pageGender) report.gender_checks.page_only++; else report.gender_checks.none++;
    if (gender !== 'female' && gender !== 'male') gender = null;
    // Ratings as shown.
    let summary;
    if (prof && prof.rating && prof.rating.overall) {
      summary = {count: prof.review_count || 0, overall: prof.rating.overall.shown, bedside: prof.rating.bedside_manner ? prof.rating.bedside_manner.shown : null,
        wait: prof.rating.wait_time ? prof.rating.wait_time.shown : null};
    } else {
      const r = rows.find(x => x.rating !== null && x.review_count !== null) || rows.find(x => x.rating !== null);
      summary = r && r.review_count ? {count: r.review_count, overall: round2(r.rating), bedside: null, wait: null} : {count: 0, overall: null, bedside: null, wait: null};
    }
    // Carriers and plans: the profile's expanded list when saved; otherwise the carriers named on the page and, for a
    // results page searched by plan, that plan. Plans are then partial (provenance), never filled in.
    const acceptedPlans = [], acceptedCarriers = [];
    let moreCount = null, plansComplete = false;
    const addCarrier = n => { const cid = carrier(n); if (!acceptedCarriers.includes(cid)) acceptedCarriers.push(cid); };
    if (prof && prof.plans.expanded && prof.plans.list.length) {
      plansComplete = true;
      for (const p of prof.plans.list) if (p.carrier && p.plan) { const pid = planOf(p.carrier, p.plan, p.carrier_id, p.plan_id); if (!acceptedPlans.includes(pid)) acceptedPlans.push(pid); addCarrier(p.carrier); }
    }
    if (prof) { for (const n of prof.plans.header_carriers) addCarrier(n); if (prof.plans.more_count !== null) moreCount = prof.plans.more_count; }
    for (const r of rows) {
      for (const n of r.insurance.accepts) addCarrier(n);
      if (!prof && r.insurance.more_count !== null && moreCount === null) moreCount = r.insurance.more_count;
      if (r.insurance.in_network === true) { const pid = queryPlan(r.query); if (pid && !acceptedPlans.includes(pid)) acceptedPlans.push(pid); if (r.insurance.carrier) addCarrier(r.insurance.carrier); }
    }
    // Visit reasons as shown on the profile; discovery-only rows have none (the App offers its specialty's reasons).
    const primary = c.specs[0];
    const visitReasonIds = prof ? uniq(prof.visit_reasons.map(r => addReason(r.label, r.id, [primary]))) : [];
    const popular = prof ? uniq(prof.popular_visit_reasons.map(l => (reasons.has(reasonId(l)) ? reasonId(l) : null))) : [];
    // Highlights as shown (titles), the page's own wording.
    const highlights = prof ? uniq(prof.highlights.map(h => h.title)) : uniq((mainRow(c.g) || rows[0]).highlights.filter(h => !/spo-credentials|search-top-practice/.test(h.key)).map(h => h.text));
    const acceptingShown = prof ? prof.accepting_new === true : rows.some(r => r.accepting_new);
    // Text through the rewrite stage.
    const aboutSource = prof && prof.about ? prof.about : (rows.find(r => r.bio_snippet) || {}).bio_snippet || null;
    const bioFacts = prof ? {board_certifications: prof.board_certifications, education: prof.education, hospital_affiliations: prof.hospital_affiliations,
      languages: prof.languages, specialty: prof.specialty_label} : {specialty: c.labels[0], truncated: true};
    const bio = rw.apply(id, 'bio', aboutSource, bioFacts);
    if (aboutSource) fields.push('bio');
    // Photo: the profile portrait, else the listing picture (never the silhouette).
    const photos = [prof && prof.photo, ...rows.map(r => r.photo), ...(c.twins || []).flatMap(t => t.g.rows.map(r => r.photo))].filter(p => p && p.file && !p.is_default);
    const photo = photos[0] || null;
    const rec = {
      id, zocdoc_slug: c.g.slug, npi: c.match.npi || null, kind: c.name.person ? 'clinician' : 'facility',
      first_name: c.name.person ? c.name.first : null, middle_name: c.name.person ? c.name.middle || null : null, last_name: c.name.person ? c.name.last : null,
      suffix: c.name.suffix || null, display_name: c.name.display, credential: c.name.credentials[0] || null, credentials: [...c.name.credentials],
      gender, specialty_ids: c.specs, primary_specialty_id: primary, specialty_label: c.labels[0] || null,
      telehealth: c.video, visit_types: c.video ? ['in_person', 'video'] : ['in_person'],
      languages: prof ? [...prof.languages] : [], photo: null, bio,
      practice_id: c.practice.id, location_ids: c.location_ids, visit_reason_ids: visitReasonIds, popular_visit_reason_ids: popular,
      accepting_new: [{from: null, accepting: acceptingShown}], accepted_plans: acceptedPlans.map(p => ({plan_id: p, from: null, to: null})),
      // The listing's carrier line only where the plan list is partial (BACKEND's rule): with a full plan list the
      // "Accepts" line comes from the plans. The carriers shown stay in _carriers_shown for the provenance.
      ...(!plansComplete && (acceptedCarriers.length || moreCount !== null)
        ? {accepted_carriers: acceptedCarriers.map(cid => ({carrier_id: cid, from: null, to: null})), insurance_more_count: moreCount} : {}),
      plans_complete: plansComplete, _carriers_shown: [...acceptedCarriers], _more_count_shown: moreCount,
      fill_rate: null, listed_since: cl ? cl.listed_since : null, review_summary: summary,
      highlights, board_certifications: prof ? [...prof.board_certifications] : [], hospital_affiliations: prof ? [...prof.hospital_affiliations] : [],
      education: prof ? [...prof.education] : [], awards: prof ? [...prof.awards] : [], discovery_only: !prof,
      provenance: null
    };
    rec._photoSource = photo;
    rec._availability = [prof && prof.availability, ...rows.map(r => r.availability)].filter(a => a && a.days.length);
    rec._sources = uniq([prof && prof.source.sha256, ...rows.map(r => r.source.sha256)]);
    rec._cms = cl ? {npi: cl.npi, pri_spec: cl.pri_spec, method: c.match.method, cross_check: SM.slugOfCms(cl.pri_spec)} : {method: c.match.method};
    // From the CMS file, not a Zocdoc page: the NPI when the profile shows none, and the first release listing the clinician.
    if (rec.npi && !(prof && prof.npi)) fields.push('npi');
    if (rec.listed_since) fields.push('listed_since');
    rec._fields = fields;
    rec._policy = publishedPolicy(aboutSource);
    providers.push(rec);
    // Reviews: every review the profile shows, in the page's order. (A results-page snippet has no stars and often
    // no name or date: it is not a review record.)
    if (prof) {
      prof.reviews.forEach((r, i) => {
        const rid = 'rev-z' + zid + '-' + pad(i + 1, 3);
        reviews.push({id: rid, provider_id: id, author_label: r.author_label, verified: r.verified, visit_type: r.visit_label && /video/i.test(r.visit_label) ? 'video' : null,
          date_label: r.date_label, submitted_at: r.date_published || null, ratings: {overall: r.rating, bedside: null, wait: null},
          text: rw.apply(rid, 'text', r.text, {rating: r.rating, date_label: r.date_label}), _source: prof.source.sha256});
      });
    }
  }
  providers.sort((a, b) => (a.id < b.id ? -1 : 1));

  // Practice records (public part; policies and intake questions are added by the synthetic stage).
  const practiceRecs = [...practices.values()].map(pr => {
    const locs = [...locations.values()].filter(l => l.practice === pr);
    const size = pr.cms && pr.cms.group_size ? pr.cms.group_size : null;
    return {id: pr.id, name: pr.name, name_basis: pr.basis, zocdoc_practice_id: pr.zocdoc_practice_id, cms_group_name: pr.cms ? pr.cms.group_name : null,
      org_pac_id: pr.cms ? pr.cms.org_pac_id : null, size_band: size === null ? null : size <= 1 ? '1' : size <= 5 ? '2-5' : size <= 20 ? '6-20' : size <= 100 ? '21-100' : '100+',
      phone: (locs.find(l => l.phone) || {}).phone || (pr.cms ? phoneOf(pr.cms.phone) : null), location_ids: locs.map(l => l.id), mark: markOf(pr.name, 'practice:' + pr.id)};
  }).sort((a, b) => (a.id < b.id ? -1 : 1));
  const locationRecs = [...locations.values()].map(l => ({id: l.id, practice_id: l.practice.id, name: l.name || null, street: l.street, suite: l.suite || null,
    city: l.city, state: l.state, zip: l.zip, lat: l.lat, lng: l.lng, coord_source: l.coord_source, phone: l.phone, _phone_source: l.phone_source,
    _geocode_key: l.geocode_key, _in_county: l.in_county})).sort((a, b) => (a.id < b.id ? -1 : 1));

  return {
    catalog: {carriers: [...carriers.values()].sort((a, b) => (a.id < b.id ? -1 : 1)), plans: [...plans.values()].sort((a, b) => (a.id < b.id ? -1 : 1)),
      practices: practiceRecs, locations: locationRecs, providers, reviews: reviews.sort((a, b) => (a.id < b.id ? -1 : 1)),
      reasons: [...reasons.values()], specialties: packageSpecialties(z, opt.v1Specialties), pages: z.pages},
    queue: rw.queue, unusedRewrites: rw.unused(), rewriteOverlap: rw.overlap(), report
  };
}

// Package visit reasons: Zocdoc's (as shown on saved profiles) first; v1's Visitwise reasons, mapped to the v2
// specialties, only where Zocdoc's list has no reason of that id. Every specialty gets at least "General
// Consultation" (a Zocdoc reason), so a discovery-only provider can be booked.
function packageReasons(zocdocReasons, v1Reasons, specialties) {
  const out = new Map(zocdocReasons.map(r => [r.id, {...r, specialty_ids: [...r.specialty_ids]}]));
  for (const r of v1Reasons || []) {
    const specs = uniq(r.specialty_ids.flatMap(s => V1_SPECIALTY[s] || []));
    if (out.has(r.id)) { const x = out.get(r.id); for (const s of specs) if (!x.specialty_ids.includes(s)) x.specialty_ids.push(s); continue; }
    out.set(r.id, {id: r.id, label: r.label, zocdoc_id: null, specialty_ids: specs, new_patient_ok: r.new_patient_ok, video_ok: r.video_ok, source: 'visitwise'});
  }
  const general = out.get('general-consultation') ||
    (out.set('general-consultation', {id: 'general-consultation', label: 'General Consultation', zocdoc_id: null, specialty_ids: [], new_patient_ok: true, video_ok: true, source: 'visitwise'}), out.get('general-consultation'));
  for (const s of specialties) if (![...out.values()].some(r => r.specialty_ids.includes(s.id))) general.specialty_ids.push(s.id);
  const order = new Map(specialties.map(s => [s.id, s.order]));
  for (const r of out.values()) r.specialty_ids.sort((a, b) => (order.get(a) || 999) - (order.get(b) || 999) || (a < b ? -1 : 1));
  return [...out.values()].sort((a, b) => (a.id < b.id ? -1 : 1));
}

module.exports = {buildCatalog, packageReasons, rewriteStage, sharedRun, REWRITE_MAX_RUN, publishedPolicy, phoneOf, titleCase, fold, slug, streetKey, V1_SPECIALTY, V1_OF, sha256};
