'use strict';
// Local step 2 of the v3 catalogue: which clinicians of the pool (tools/catalog-extract.cjs) are considered, in what
// order. Pure functions over the pool files; tools/build-catalog.cjs applies the map points and writes the package.
//
// The rule, per city:
//   1. A clinician of the CMS file belongs to the city with most of their CMS office rows (a tie goes to the first city
//      in tools/metros.cjs); one CMS lacks belongs to the city of their NPPES practice location.
//   2. Considered: a full name, gender, a known credential other than an academic degree, a phone and a street address;
//      for CMS also a graduation year. An NPPES record must have been updated since 2020 and hold a licence of the city's
//      state. Records on the HHS exclusion list or inactive in CMS's National Provider Directory are left out.
//      Workplaces only: a clinician who registered a home as the practice address must not reach the catalogue. An
//      address counts when (a) CMS's National Provider Directory publishes it for that clinician (the directory withholds
//      addresses marked as residential) and (b) it has a suite, floor or room, or another person or an organisation of
//      the full NPPES or CMS file is at the same street address. An organisation named after the clinician, or whose
//      authorized official has the clinician's last name, does not count; an apartment or unit number is not a suite.
//      Addresses that fail are dropped, and the clinician when none is left.
//   3. Order inside a specialty: the city's ZIP codes in turn, one clinician per ZIP and round, alternating between
//      women and men; within a ZIP by a hash of the NPI. Nothing about a clinician's quality enters.
//   4. The first QUOTA of that order whose office has a map point inside the city are kept.
//   5. Then a second look, which only adds. (a) Video: in the specialties people see by video most (VIDEO_FOR), the order is
//      continued with clinicians whose own CMS record has the telehealth flag, until VIDEO_TARGET of them are in or the
//      file has no more. (b) Care sites: where a kind of care site has fewer than its quota, sites whose legal name does
//      not say what they are but whose published other name does ("Somagen Healthcare Inc", "AFC Urgent Care San Diego").
const crypto = require('node:crypto');
const path = require('node:path');
const X = require('./catalog-extract.cjs');
const SM = require('./specialty-map.cjs');
const {TAXONOMY, FACILITY} = require('./taxonomy-map.cjs');
const {METROS} = require('./metros.cjs');
const T = require('./catalog-text.cjs');

const sha1 = s => crypto.createHash('sha1').update(s).digest('hex');
const poolDir = raw => path.join(raw, 'visitwise-v3', 'pool');

// How many per specialty and city. The common reasons to open a booking site get more.
const MANY = 22, SOME = 13, FEW = 7;
const QUOTA = {};
for (const s of SM.SPECIALTIES) QUOTA[s.slug] = s.facility ? 6 : FEW;
for (const s of ['family-physicians', 'internists', 'pediatricians', 'obgyns', 'dermatologists', 'dentists', 'psychiatrists', 'psychologists', 'therapist-counselors', 'ophthalmologists', 'optometrists',
  'nurse-practitioners', 'physical-therapists', 'cardiologists', 'orthopedic-surgeons']) QUOTA[s] = MANY;
for (const s of ['ear-nose-throat-doctors', 'gastroenterologists', 'podiatrists', 'urologists', 'neurologists', 'allergists', 'endocrinologists', 'chiropractors', 'marriage-and-family-therapists', 'physician-assistants',
  'rheumatologists', 'pulmonologists', 'plastic-surgeons']) QUOTA[s] = SOME;

// Broader search entries a specialty also files under: the reference lists one clinician under several of its entries.
const ALSO = {'family-physicians': ['primary-care-doctors'], internists: ['primary-care-doctors'], optometrists: ['eye-doctors'], ophthalmologists: ['eye-doctors'], prosthodontists: ['cosmetic-dentists'],
  audiologists: ['hearing-specialist'], 'therapist-counselors': ['psychotherapists'], 'marriage-and-family-therapists': ['psychotherapists'], psychologists: ['psychotherapists'], dietitians: ['nutritionists'],
  'infectious-disease-specialists': ['travel-medicine-specialists'], 'urgent-care': ['immediate-care-clinics'], 'pediatric-immediate-care-clinics': ['urgent-care', 'immediate-care-clinics'],
  'orthopedic-immediate-care-clinics': ['urgent-care', 'immediate-care-clinics'], 'retail-clinics': ['immediate-care-clinics']};
const VIDEO_FOR = ['therapist-counselors', 'marriage-and-family-therapists', 'psychologists', 'psychiatrists', 'family-physicians', 'internists'], VIDEO_TARGET = 8;
// Primary care: everyone whose primary specialty (the first id) is family medicine, and every internist without a
// subspecialty. A cardiologist who also names family medicine is found under family physicians, not under primary care.
const GENERAL = new Set(['internists', 'family-physicians', 'primary-care-doctors', 'pediatricians', 'nurse-practitioners', 'physician-assistants', 'travel-medicine-specialists']);
function primaryCare(ids) {
  const is = ids[0] === 'family-physicians' || ((ids.includes('internists') || ids.includes('family-physicians')) && ids.every(s => GENERAL.has(s) || (s === 'emergency-medicine-physicians' && ids[0] === 'internists'))), rest = ids.filter(s => s !== 'primary-care-doctors');
  return is ? [...rest.slice(0, 1), 'primary-care-doctors', ...rest.slice(1)] : rest;
}
// "Sees children" only from a pediatric specialty: the one the clinician is listed under, or a registered taxonomy.
const PEDIATRIC_SPECIALTY = new Set(['pediatricians', 'pediatric-dentists', 'pediatric-immediate-care-clinics']), PEDIATRIC_LABEL = /^(Pediatric|Child|Adolescent|Developmental) |Pediatrician/;
const seesChildren = (sp, tax) => (sp.ids.some(s => PEDIATRIC_SPECIALTY.has(s)) || PEDIATRIC_LABEL.test(sp.label) || tax.some(c => TAXONOMY[c] && (PEDIATRIC_SPECIALTY.has(TAXONOMY[c][0]) || PEDIATRIC_LABEL.test(TAXONOMY[c][1]))) ? true : null);
const CMS_LABEL = {'GERIATRIC MEDICINE': 'Geriatrician', 'GENERAL PRACTICE': 'General Practitioner', 'INTERVENTIONAL CARDIOLOGY': 'Interventional Cardiologist', 'CARDIAC ELECTROPHYSIOLOGY': 'Cardiac Electrophysiologist',
  'ADVANCED HEART FAILURE AND TRANSPLANT CARDIOLOGY': 'Heart Failure Cardiologist', 'MICROGRAPHIC DERMATOLOGIC SURGERY (MDS)': 'Mohs Surgeon', 'GYNECOLOGICAL ONCOLOGY': 'Gynecologic Oncologist', 'MEDICAL ONCOLOGY': 'Medical Oncologist',
  'RADIATION ONCOLOGY': 'Radiation Oncologist', 'SURGICAL ONCOLOGY': 'Surgical Oncologist', 'HEMATOLOGY/ONCOLOGY': 'Hematologist / Oncologist', 'INTERVENTIONAL PAIN MANAGEMENT': 'Interventional Pain Specialist',
  'GERIATRIC PSYCHIATRY': 'Geriatric Psychiatrist', 'ADDICTION MEDICINE': 'Addiction Medicine Physician', 'CRITICAL CARE (INTENSIVISTS)': 'Critical Care Physician', 'INTERVENTIONAL RADIOLOGY': 'Interventional Radiologist',
  'DIAGNOSTIC RADIOLOGY': 'Diagnostic Radiologist', 'NUCLEAR MEDICINE': 'Nuclear Medicine Physician', 'COLORECTAL SURGERY (PROCTOLOGY)': 'Colorectal Surgeon', 'VASCULAR SURGERY': 'Vascular Surgeon', 'THORACIC SURGERY': 'Thoracic Surgeon',
  'CARDIAC SURGERY': 'Cardiac Surgeon', 'GENERAL SURGERY': 'General Surgeon', 'CLINICAL PSYCHOLOGIST': 'Clinical Psychologist', 'CLINICAL SOCIAL WORKER': 'Licensed Clinical Social Worker', 'MENTAL HEALTH COUNSELOR': 'Mental Health Counselor',
  'CERTIFIED NURSE MIDWIFE (CNM)': 'Certified Nurse Midwife', 'CERTIFIED CLINICAL NURSE SPECIALIST (CNS)': 'Clinical Nurse Specialist', 'MAXILLOFACIAL SURGERY': 'Oral and Maxillofacial Surgeon', EPILEPTOLOGISTS: 'Epilepsy Specialist', DENTIST: 'Dentist',
  'REGISTERED DIETITIAN OR NUTRITION PROFESSIONAL': 'Registered Dietitian'};
const LABEL = new Map(SM.SPECIALTIES.map(s => [s.slug, s.label]));
// Taxonomies whose meaning refines the CMS specialty of a pediatrician (CMS has one value for all of pediatrics).
const PEDIATRIC = /^2080P0|^2084N0402X$/;

// The specialty, card label and further search entries of a CMS clinician. NPPES refines the label when it agrees
// with CMS on the specialty, and names a pediatric subspecialty.
function specialtyOfCms(c, np) {
  let slug = SM.slugOfCms(c.spec), label;
  const t = np && np.tax.length ? TAXONOMY[np.tax[0]] : null;
  if (!slug) return null;
  if (c.spec === 'PEDIATRIC MEDICINE' && t && PEDIATRIC.test(np.tax[0])) [slug, label] = t;
  else label = t && t[0] === slug ? t[1] : CMS_LABEL[c.spec] || LABEL.get(slug);
  const more = c.spec === 'PEDIATRIC MEDICINE' ? [] : c.sec.map(SM.slugOfCms);
  return {slug, label, ids: primaryCare([...new Set([slug, ...(ALSO[slug] || []), ...more.filter(Boolean)])]).slice(0, 6)};
}
const IMAGING = [['mri-facilities', /\bM\.?R\.?I\b|MAGNETIC/], ['ct-scan-facilities', /\bC\.?T\b|TOMOGRAPH|\bCAT SCAN/], ['ultrasound-facilities', /ULTRA ?SOUND|SONOGRA/], ['mammography-facilities', /MAMMO|BREAST/], ['x-ray-facilities', /X-? ?RAY|RADIOLOG/]];
// A care site's own name must say what it is; many NPPES organisation records are holding companies.
const SAYS = {imaging: /IMAG|RADIOLOGY (CENTER|CLINIC)|\bM\.?R\.?I\b|SCAN|X-? ?RAY|DIAGNOSTIC (CENTER|CLINIC)|MAMMO|BREAST|ULTRA ?SOUND|SONOGRA/, urgent: /URGENT|IMMEDIATE|WALK.?IN|EXPRESS CARE|CITYMD|CONCENTRA|NEXTCARE|FASTMED|CARENOW|MINUTE ?CLINIC|LITTLE CLINIC|WALGREEN|\bCVS\b|WALMART|TARGET|KROGER|REDICLINIC/};
const NOT_A_SITE = /TELERAD|CONSULTANT|PROFESSIONAL|PHYSICIANS|HOLDING|MANAGEMENT|MOBILE|STAFFING|BILLING|LEASING|EQUIPMENT/;
const otherName = r => (/^<|^NONE$|^N\/A$/i.test(r.other) ? '' : r.other);
// The care site's kind by its legal name, or by one of its other names when that is given.
function facilityOf(r, alias) {
  const name = (alias || r.org + ' ' + otherName(r)).toUpperCase(), f = FACILITY.find(x => x.codes.some(c => r.tax.includes(c)) && x.name.test(name));
  if (!f || !SAYS[['radiology', 'mri-facilities', 'mammography-facilities'].includes(f.slug) ? 'imaging' : 'urgent'].test(name) || NOT_A_SITE.test(name)) return null;
  if (!['radiology', 'mri-facilities', 'mammography-facilities'].includes(f.slug)) return {slug: f.slug, label: f.label, ids: [f.slug, ...(ALSO[f.slug] || [])]};
  // An imaging centre files under the scans its taxonomy or its own name states.
  const ids = new Set(f.slug === 'radiology' ? [] : [f.slug]);
  if (r.tax.includes('261QM1200X')) ids.add('mri-facilities');
  if (r.tax.includes('261QR0206X') || r.tax.includes('261QR0207X')) ids.add('mammography-facilities');
  if (r.tax.includes('261QR0200X')) ids.add('x-ray-facilities');
  for (const [slug, re] of IMAGING) if (re.test(name)) ids.add(slug);
  const order = ['ct-scan-facilities', 'ultrasound-facilities', 'mammography-facilities', 'mri-facilities', 'x-ray-facilities'], list = order.filter(s => ids.has(s));
  return {slug: list[0], label: f.label, ids: list};
}

const STREET = /^\s*\d+[A-Z]?(?:-\d+)?\s+\S/i, NOT_OFFICE = /\b(APT|APARTMENT|P\.? ?O\.? BOX|PMB|MOBILE|HOME)\b/i, SUITE = /\b(STE|SUITE|FL|FLOOR|RM|ROOM|OFC|OFFICE|DEPT)\b/i;
const officeKey = (a1, zip) => T.geocodeStreet(a1) + '|' + zip;
const named = r => /\p{L}{2}/u.test(r.first) && /\p{L}{2}/u.test(r.last), licensed = creds => creds.some(c => !T.DEGREE.has(c));
const addressOk = r => STREET.test(r.a1) && !NOT_OFFICE.test(r.a1 + ' ' + r.a2) && T.phone(r.phone) && T.collapse(r.a2).length <= 40;

// The whole pool: per metro, the eligible records, the counts before eligibility and why records fell out.
function loadPool(raw) {
  const dir = poolDir(raw), read = f => X.readLines(path.join(dir, f)), join = new Map(read('nppes-join.jsonl').map(r => [r.npi, r]));
  const aff = new Map(read('affiliations.jsonl').map(r => [r.npi, r.ccn])), listed = new Map(read('directory.jsonl').map(r => [r.npi, r])), aliases = new Map(read('facility-names.jsonl').map(r => [r.npi, r.names]));
  const cms = new Map(), home = new Map();
  for (const m of METROS) { const list = read('cms-' + m.id + '.jsonl'); cms.set(m.id, list); for (const c of list) { const h = home.get(c.npi); if (!h || c.rows.length > h.n) home.set(c.npi, {id: m.id, n: c.rows.length}); } }
  const metros = new Map(), number = s => (/^\s*(\d+)/.exec(s) || [])[1];
  for (const m of METROS) {
    const nppes = read('nppes-' + m.id + '.jsonl'), sites = new Map(read('sites-' + m.id + '.jsonl').map(r => [r.at, r])), people = [], more = [], all = {cms: {}, nppes: {}}, dropped = {cms: {}, nppes: {}};
    const bump = (o, k) => { o[k] = (o[k] || 0) + 1; };
    const published = (npi, r) => { const d = listed.get(npi); return Boolean(d) && d.at.some(([line, zip]) => zip === r.zip && number(line) === number(r.a1)); };
    const shared = (npi, last, r) => { const s = sites.get(officeKey(r.a1, r.zip)), L = last.toUpperCase(); return Boolean(s) && (s.p.some(x => x !== npi) || s.o.some(([org, by]) => by !== L && !(' ' + org.toUpperCase().replace(/[^A-Z0-9]+/g, ' ') + ' ').includes(' ' + L.replace(/[^A-Z0-9]+/g, ' ').trim() + ' '))); };
    // Why a clinician is left out, or their usable office rows.
    const screen = (source, npi, r, rows, creds, ok) => {
      const d = listed.get(npi), out = why => { bump(dropped[source], why); return null; };
      if (!named(r) || !/^[FM]$/.test(r.gender) || !licensed(creds) || !ok) return out('incomplete, out of date or licensed elsewhere');
      if (d && (d.excluded || d.inactive)) return out('excluded or inactive');
      const good = rows.filter(addressOk);
      if (!good.length) return out('no street address or phone');
      const pub = good.filter(x => published(npi, x));
      if (!pub.length) return out('address not published by the National Provider Directory');
      const work = pub.filter(x => SUITE.test(x.a1 + ' ' + x.a2) || shared(npi, r.last, x));
      return work.length ? work : out('no sign of a workplace at the address');
    };
    for (const c of cms.get(m.id)) {
      if (home.get(c.npi).id !== m.id) continue;
      const np = join.get(c.npi), sp = specialtyOfCms(c, np);
      if (!sp) { bump(all.cms, 'not offered: ' + c.spec); continue; }
      bump(all.cms, sp.slug);
      const counselor = sp.slug === 'therapist-counselors', creds = T.credentialsOf(c.cred, {counselor}).concat(np ? T.credentialsOf(np.cred, {counselor}) : []);
      const rows = screen('cms', c.npi, c, c.rows, creds, /^\d{4}$/.test(c.grad));
      if (!rows) continue;
      people.push({source: 'cms', npi: c.npi, children: seesChildren(sp, np ? np.tax : []), first: c.first, middle: c.middle, last: c.last, suffix: c.suffix, gender: c.gender, creds: T.tidyCredentials(creds), sp, rows: officesOf(rows), telehealth: c.telehealth, assign: c.assign,
        school: c.school, grad: Number(c.grad), since: np ? np.since : null, ccn: aff.get(c.npi) || []});
    }
    for (const r of nppes) {
      const row = {org: '', pac: '', size: null, a1: r.a1, a2: r.a2, city: r.city, state: r.state, zip: r.zip, phone: r.phone}, fresh = Number(r.updated.slice(6)) >= 2020;
      if (r.type === 2) {
        const own = facilityOf(r), named = own ? null : (aliases.get(r.npi) || []).map(name => ({name, sp: facilityOf(r, name)})).find(x => x.sp), sp = own || (named && named.sp);
        if (!sp) continue;
        bump(all.nppes, sp.slug);
        if (addressOk(r) && fresh) (own ? people : more).push({source: 'nppes', npi: r.npi, children: seesChildren(sp, []), facility: true, name: own ? otherName(r) || r.org : named.name, legal: r.org, sp, rows: [row], since: r.since, gender: null, ccn: []});
        continue;
      }
      if (home.has(r.npi)) continue;
      const [slug, label] = TAXONOMY[r.tax[0]];
      bump(all.nppes, slug);
      const creds = T.credentialsOf(r.cred, {counselor: slug === 'therapist-counselors'});
      const ids = primaryCare([...new Set([slug, ...(ALSO[slug] || []), ...(slug === 'pediatricians' ? [] : r.tax.slice(1).map(c => TAXONOMY[c] && TAXONOMY[c][0]).filter(Boolean))])]).slice(0, 6);
      const sp = {slug, label, ids};
      if (!screen('nppes', r.npi, r, [row], creds, fresh && r.lic === m.state && r.state === m.state)) continue;
      people.push({source: 'nppes', npi: r.npi, children: seesChildren(sp, r.tax), first: r.first, middle: r.middle, last: r.last, suffix: r.suffix, gender: r.gender, creds: T.tidyCredentials(creds), sp, rows: [row], telehealth: false, assign: null, school: null, grad: null, since: r.since, ccn: []});
    }
    metros.set(m.id, {people, more, all, dropped});
  }
  return metros;
}
// A CMS clinician's offices at one practice: the group with most of their city rows (then the lowest PAC id), at most
// three different addresses, in the file's order.
function officesOf(rows) {
  const by = new Map();
  for (const r of rows) { if (!by.has(r.pac)) by.set(r.pac, []); by.get(r.pac).push(r); }
  const [, list] = [...by].sort((a, b) => Number(!!b[0]) - Number(!!a[0]) || b[1].length - a[1].length || (a[0] < b[0] ? -1 : 1))[0], out = [];
  for (const r of list) if (!out.some(x => officeKey(x.a1, x.zip) === officeKey(r.a1, r.zip))) out.push(r);
  return out.slice(0, 3);
}

// The order of rule 3, per specialty.
function ranked(metroId, people) {
  const by = new Map();
  for (const p of people) { if (!by.has(p.sp.slug)) by.set(p.sp.slug, []); by.get(p.sp.slug).push(p); }
  const out = new Map();
  for (const [slug, list] of [...by].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
    const zips = new Map();
    for (const p of list) { const z = p.rows[0].zip; if (!zips.has(z)) zips.set(z, {F: [], M: []}); zips.get(z)[p.gender || 'F'].push(p); }
    const order = [...zips].map(([z, q]) => { for (const k of ['F', 'M']) q[k].sort((a, b) => (sha1(a.npi) < sha1(b.npi) ? -1 : 1)); return {k: sha1(metroId + slug + z), q}; }).sort((a, b) => (a.k < b.k ? -1 : 1));
    const seq = [], n = {F: 0, M: 0};
    while (seq.length < list.length) for (const {q} of order) {
      const g = !q.F.length ? 'M' : !q.M.length ? 'F' : n.F <= n.M ? 'F' : 'M';
      if (q[g].length) { seq.push(q[g].shift()); n[g]++; }
    }
    out.set(slug, seq);
  }
  return out;
}
// The second look of rule 5: for each list, who counts toward its target and who can still be added, in order.
const SPARES = 24;
function second(metroId, {people, more}) {
  const order = ranked(metroId, people), sites = ranked(metroId, more);
  return [...VIDEO_FOR.map(slug => ({slug, target: VIDEO_TARGET, counts: p => p.telehealth === true, list: (order.get(slug) || []).filter(p => p.telehealth).slice(0, SPARES)})),
    ...SM.SPECIALTIES.filter(x => x.facility).map(x => ({slug: x.slug, target: QUOTA[x.slug], counts: () => true, list: (sites.get(x.slug) || []).slice(0, SPARES)}))];
}
module.exports = {loadPool, ranked, second, primaryCare, seesChildren, QUOTA, ALSO, VIDEO_FOR, VIDEO_TARGET, officeKey, sha1};
