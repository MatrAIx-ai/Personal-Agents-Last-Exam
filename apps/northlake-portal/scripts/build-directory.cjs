#!/usr/bin/env node
'use strict';
// Builds scripts/directory.json, the part of the provider directory that is drawn from open US government data.
// Run on the contributor's machine; the raw files stay there and are never committed.
//   node apps/northlake-portal/scripts/build-directory.cjs --raw <folder>
// <folder> holds the CMS Doctors and Clinicians national file (DAC_NationalDownloadableFile.csv, release of 2026-10-30)
// and the CMS Facility Affiliation rows of one hospital (affiliation-*.json, as the Provider Data Catalog API returns them).
// What is kept from a real clinician: primary specialty, credential, whether telehealth is offered, years in practice in
// five-year bands, and whether the practice is in the hospital's own town (it decides the clinic). Everything that could
// point back to the person (name, NPI, address, phone, school, exact graduation year, group practice) is dropped, and a
// name is invented. Also writes <folder>/parsed.jsonl, the local record list the real-data statistics are counted from.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'), readline = require('node:readline');
const arg = k => {const i = process.argv.indexOf(k); return i < 0 ? null : process.argv[i + 1];};
const RAW = arg('--raw'); if (!RAW) {console.error('Usage: build-directory.cjs --raw <folder>'); process.exit(2);}
const CSV = path.join(RAW, 'DAC_NationalDownloadableFile.csv'), OUT = path.resolve(__dirname, 'directory.json');
const sha = s => crypto.createHash('sha256').update(s).digest('hex');
const PER_SPECIALTY = 10, COLLECTED = '2026-12-14', TOWNS = new Set(['BELLEVUE', 'ISSAQUAH', 'KIRKLAND', 'REDMOND']), HOME = 'BELLEVUE';
// Our specialty, the federal file's label for it, and the group it is drawn from: the hospital's own affiliated
// clinicians, or (where the hospital lists fewer than five) every clinician the file lists in the four towns around it.
const SPECIALTIES = [
  {specialty:'Internal Medicine', cms:'INTERNAL MEDICINE', group:'hospital', cred:['MD', 'DO']},
  {specialty:'Orthopedics', cms:'ORTHOPEDIC SURGERY', group:'hospital', cred:['MD', 'DO']},
  {specialty:'Cardiology', cms:'CARDIOVASCULAR DISEASE (CARDIOLOGY)', group:'hospital', cred:['MD', 'DO']},
  {specialty:'Dermatology', cms:'DERMATOLOGY', group:'towns', cred:['MD', 'DO']},
  {specialty:'Physical Therapy', cms:'PHYSICAL THERAPIST IN PRIVATE PRACTICE', group:'towns', cred:['PT']}];
const FIRST = ['Amara', 'Bram', 'Calista', 'Dov', 'Elspeth', 'Farid', 'Greta', 'Hollis', 'Imani', 'Joaquin', 'Katya', 'Leif', 'Marisol', 'Nikhil', 'Odalys', 'Pavel', 'Quinn', 'Rania', 'Soren', 'Tamsin', 'Ugo', 'Valentina', 'Wendell', 'Xiomara', 'Yusuf', 'Zora', 'Anselm', 'Beatriz', 'Caspian', 'Delphine', 'Emeka', 'Fenna', 'Gideon', 'Hyun-woo', 'Ines', 'Jarrah', 'Kalinda', 'Lorcan', 'Mirela', 'Naveed', 'Ottilie', 'Piotr', 'Roswitha', 'Sunniva', 'Tobias', 'Ulrike', 'Vikram', 'Wilhelmina', 'Xavier', 'Yael', 'Zdenek', 'Aurelio', 'Brigid', 'Cormac', 'Dagny', 'Esperanza'];
const LAST = ['Abernathy-Cruz', 'Balakrishnan', 'Czerwinski', 'Dalgaard', 'Eriksdottir', 'Fairweather', 'Gallardo-Reyes', 'Hakimi', 'Ivanenko', 'Jorgensen-Lau', 'Kealoha', 'Lindholm', 'Mbeki', 'Novakova', 'Oyelaran', 'Papadakis', 'Quintanilla', 'Rasmussen-Ito', 'Szymanski', 'Tavakoli', 'Udoka', 'Vanterpool', 'Wojcik', 'Xuereb', 'Yamaguchi-Stern', 'Zielinski', 'Achterberg', 'Bellweather', 'Castellucci', 'Dragomir', 'Etxeberria', 'Fitzwilliam', 'Gunawardena', 'Halvorsen', 'Iyengar', 'Jablonski', 'Kowalczyk-Rao', 'Lachapelle', 'Montenegro', 'Nwachukwu', 'Ostrowski', 'Pemberton-Oyelowo', 'Rautio', 'Soderquist', 'Thorvaldsen', 'Uzoma-Fields', 'Villanueva-Cho', 'Wickramasinghe', 'Yarborough', 'Zamfirescu', 'Arkwright', 'Bergstrom-Diaz', 'Chakravarti', 'Delacroix-Hahn', 'Engelbrecht', 'Featherstonehaugh', 'Grzybowski', 'Hollingsworth-Abe'];
const INTEREST = {
  'Internal Medicine':['preventive care and annual physicals', 'blood pressure and cholesterol management', 'care for adults with several long-term conditions', 'women\'s health in primary care', 'care for older adults', 'diabetes prevention and weight management', 'same-week visits for new concerns', 'thyroid and metabolic conditions'],
  'Orthopedics':['shoulder and elbow problems', 'knee injuries and arthritis', 'hip and knee replacement', 'hand and wrist conditions', 'foot and ankle problems', 'sports injuries', 'fracture care', 'spine and back pain'],
  'Cardiology':['preventive heart care', 'heart rhythm concerns', 'heart failure management', 'high blood pressure that is hard to control', 'chest pain evaluation', 'heart care for women', 'cholesterol disorders', 'follow-up after a heart procedure'],
  'Dermatology':['skin cancer screening', 'acne and rosacea', 'eczema and psoriasis', 'mole checks and removal', 'rashes and skin allergies', 'hair and nail conditions', 'skin care for older adults', 'minor skin surgery'],
  'Physical Therapy':['shoulder and neck rehabilitation', 'recovery after joint replacement', 'low back pain', 'knee and running injuries', 'balance and fall prevention', 'hand and wrist rehabilitation', 'return to sport after injury', 'posture and desk-work pain']};
const LANGS = ['Spanish', 'Mandarin', 'Vietnamese', 'Korean', 'Russian', 'Hindi', 'Tagalog', 'French', 'Arabic', 'Portuguese', 'Japanese', 'Amharic'];

function splitCsv(line) {
  const out = []; let cur = '', q = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (q) {if (ch === '"') {if (line[i + 1] === '"') {cur += '"'; i++;} else q = false;} else cur += ch;}
    else if (ch === '"') q = true; else if (ch === ',') {out.push(cur); cur = '';} else cur += ch;
  }
  out.push(cur); return out;
}
(async () => {
  const affiliated = new Set();
  for (const f of fs.readdirSync(RAW).filter(f => /^affiliation-.*\.json$/.test(f)).sort()) for (const r of JSON.parse(fs.readFileSync(path.join(RAW, f), 'utf8')).results) affiliated.add(r.npi);
  const wanted = new Set(SPECIALTIES.map(s => s.cms)), people = new Map(), realNames = new Set(), realLast = new Set();
  let header = null, rows = 0;
  for await (const line of readline.createInterface({input:fs.createReadStream(CSV, 'utf8'), crlfDelay:Infinity})) {
    if (!header) {header = splitCsv(line.replace(/^﻿/, '')); continue;}
    rows++;
    const v = splitCsv(line), r = Object.fromEntries(header.map((h, i) => [h, v[i] || '']));
    const hosp = affiliated.has(r.NPI), town = r.State === 'WA' && TOWNS.has(r['City/Town']);
    if (!hosp && !town) continue;
    realNames.add((r['Provider First Name'] + ' ' + r['Provider Last Name']).toLowerCase()); realLast.add(r['Provider Last Name'].toLowerCase());
    if (!wanted.has(r.pri_spec)) continue;
    const p = people.get(r.NPI) || {npi:r.NPI, pri_spec:r.pri_spec, cred:r.Cred, tele:false, grad:r.Grd_yr, hospital:hosp, towns:{}, name:r['Provider First Name'] + ' ' + r['Provider Last Name'], phones:new Set(), addresses:new Set()};
    if (r['Telephone Number']) p.phones.add(r['Telephone Number']); if (r.adr_ln_1) p.addresses.add(r.adr_ln_1);
    p.tele = p.tele || r.Telehlth === 'Y'; if (town) p.towns[r['City/Town']] = (p.towns[r['City/Town']] || 0) + 1; if (town) p.inTowns = true;
    people.set(r.NPI, p);
  }
  const band = grad => {const y = 2026 - Number(grad); return !grad || !Number.isFinite(y) ? null : y < 5 ? 0 : Math.min(40, Math.floor(y / 5) * 5);};
  const parsed = [], chosen = [], counts = {};
  for (const s of SPECIALTIES) {
    const group = [...people.values()].filter(p => p.pri_spec === s.cms && (s.group === 'hospital' ? p.hospital : p.inTowns));
    counts[s.specialty] = {group:s.group, clinicians:group.length};
    for (const p of group) parsed.push({kind:'providers', source_id:'cms-doctors-and-clinicians', collected_at:COLLECTED, page:'DAC_NationalDownloadableFile.csv', date:null,
      fields:{name:p.name, npi:p.npi, phone:[...p.phones], address:[...p.addresses], specialty:s.specialty, credentials:p.cred || '(none published)', telehealth:p.tele, group:s.group}});
    const eligible = group.filter(p => s.cred.includes(p.cred) && band(p.grad) !== null).sort((a, b) => sha('northlake-directory|' + a.npi).localeCompare(sha('northlake-directory|' + b.npi)));
    for (const p of eligible.slice(0, PER_SPECIALTY)) chosen.push({s, p});
  }
  // Invented names: a fixed shuffle of the two pools; none may equal a real clinician's name in the local collection.
  const order = (list, salt) => list.map((x, i) => [sha(salt + i), x]).sort((a, b) => a[0].localeCompare(b[0])).map(x => x[1]);
  const firsts = order(FIRST, 'first'), lasts = order(LAST, 'last').filter(l => !realLast.has(l.toLowerCase()));
  if (lasts.length < chosen.length) throw new Error('Not enough invented family names clear of the local collection.');
  const providers = chosen.map(({s, p}, i) => {
    const h = n => parseInt(sha('field|' + i + '|' + n).slice(0, 8), 16) / 4294967296;
    const first = firsts[i % firsts.length], last = lasts[i], doctor = ['MD', 'DO'].includes(p.cred), years = band(p.grad);
    if (realNames.has((first + ' ' + last).toLowerCase())) throw new Error('An invented name equals a real one: position ' + i);
    const home = (Object.entries(p.towns).sort((a, b) => b[1] - a[1])[0] || [null])[0] === HOME;
    const clinic = s.specialty === 'Physical Therapy' ? 'clinic-westhills' : home ? 'clinic-northlake-main' : 'clinic-eastbank';
    const unrated = h('unrated') < 0.08, second = h('lang') < 0.4 ? [LANGS[Math.floor(h('which') * LANGS.length)]] : [];
    const cascade = h('net') < 0.2 ? 'out_of_network' : 'in_network', evergreen = h('net2') < 0.12 ? 'out_of_network' : 'in_network';
    const bio = (doctor ? s.specialty + ' physician' : 'Physical therapist') + ' with an interest in ' + INTEREST[s.specialty][i % 8] + '. ' + (years === 0 ? 'In practice for less than five years.' : 'In practice for more than ' + years + ' years.') + (p.tele ? ' Offers telehealth visits.' : '');
    return {provider_id:'prov-' + last.toLowerCase().replace(/[^a-z]+/g, '-'), name:(doctor ? 'Dr. ' : '') + first + ' ' + last, credentials:p.cred, specialty:s.specialty, clinic_id:clinic,
      networks:[{plan_id:'plan-cascade-ppo-silver', status:cascade}, {plan_id:'plan-evergreen-hmo', status:evergreen}],
      rating:unrated ? null : Math.round((3.9 + h('rating') * 1.1) * 10) / 10, review_count:unrated ? 0 : 12 + Math.floor(h('reviews') * 380), accepting_new_patients:h('accepting') < 0.8,
      languages:['English', ...second], bio, schedule_days:[1 + Math.floor(h('d1') * 5)].flatMap(d => [d, 1 + (d + 1 + Math.floor(h('d2') * 3)) % 5]).sort(), schedule_times:[['08:00', '13:30'], ['09:00', '14:30'], ['10:00', '15:00'], ['08:30', '11:30']][Math.floor(h('t') * 4)]};
  });
  const out = {note:'Written by scripts/build-directory.cjs from open US government data; see contribution/dataset.json (cms-doctors-and-clinicians, cms-facility-affiliation). Real per provider: specialty, credentials, the years-in-practice band and the telehealth sentence in the bio, and whether the clinic is the main campus (the practice is in the hospital\'s own town). Invented: name, clinic address, networks, rating, review count, accepting new patients, languages and the interest named in the bio.',
    collected_at:COLLECTED, source_file:{name:'DAC_NationalDownloadableFile.csv', release:'2026-10-30', rows, sha256:await new Promise(res => {const hh = crypto.createHash('sha256'); fs.createReadStream(CSV).on('data', d => hh.update(d)).on('end', () => res(hh.digest('hex')));})},
    hospital_affiliated_clinicians:affiliated.size, product_counts:counts, real_fields:['specialty', 'credentials', 'bio (years in practice, telehealth)', 'clinic_id (main campus or not)'],
    invented_fields:['name', 'networks', 'rating', 'review_count', 'accepting_new_patients', 'languages', 'bio (interest)'], providers};
  fs.writeFileSync(OUT, JSON.stringify(out, null, 2) + '\n');
  // Local only: which real row each directory record came from, for the side-by-side example pictures (scripts/real-data-examples.cjs).
  fs.writeFileSync(path.join(RAW, 'chosen-map.json'), JSON.stringify(Object.fromEntries(chosen.map(({p}, i) => [providers[i].provider_id, {npi:p.npi, name:p.name, pri_spec:p.pri_spec, cred:p.cred, grad:p.grad, tele:p.tele, towns:p.towns, hospital:p.hospital}])), null, 1) + '\n');
  fs.writeFileSync(path.join(RAW, 'parsed.jsonl'), parsed.map(x => JSON.stringify(x)).join('\n') + '\n');
  console.log('rows read ' + rows + '; groups ' + JSON.stringify(counts) + '; chosen ' + providers.length + '; parsed.jsonl ' + parsed.length + ' records');
  const by = k => providers.reduce((m, p) => (m[p[k]] = (m[p[k]] || 0) + 1, m), {}); console.log(JSON.stringify(by('specialty')), JSON.stringify(by('clinic_id')), JSON.stringify(by('credentials')));
})();
