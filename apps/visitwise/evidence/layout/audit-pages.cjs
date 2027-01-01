'use strict';
// The pages rendered-text.py reads for the wording audit, one a line:
//
//   node apps/visitwise/evidence/layout/audit-pages.cjs [SEED.json] > paths.txt
//
// Every route of gui/src/router.js with a record of its own: all 72 specialties (page and search), the 25 clinicians with
// a listing of their own and three from public records in each city, the seed's visits with their actions, its practices,
// every insurer, every city, hospitals, a visit reason in seven, the help and about pages, and the links that are refused.
// "!hold" and "!out" are explained in rendered-text.py.
const fs = require('node:fs'), path = require('node:path');
const APP = path.join(__dirname, '..', '..'), read = f => JSON.parse(fs.readFileSync(path.join(APP, f), 'utf8'));
const seed = JSON.parse(fs.readFileSync(process.argv[2] || path.join(APP, 'seeds', 'default.json'), 'utf8')), index = read('data/catalog/index.json');
const metros = index.metros.map(m => ({...m, doc: read('data/catalog/' + m.file)}));
const out = ['/', '/specialties', '/doctors', '/practices', '/hospitals', '/insurance', '/locations', '/conditions', '/procedures', '/treatments', '/appointments', '/well-guide', '/care-team', '/care-team?show=saved', '/messages',
  ...['insurance', 'family', 'reviews', 'fees', 'profile', 'settings'].map(x => '/account/' + x), '/password?step=new', '/how-it-works', '/privacy-choices', '/help', '/help?q=insurance', '/help?q=zzz', '/about'];
const src = f => fs.readFileSync(path.join(APP, 'gui', 'src', f), 'utf8');
for (const t of ['booking', 'changes', 'insurance', 'account', 'reviews', 'how-search-works']) out.push('/help/' + t);
const about = new Set(); for (const f of ['links.js', 'map.js', 'shell.js', 'pages/info.js', 'pages/auth.js', 'pages/account.js', 'pages/provider.js']) for (const m of src(f).matchAll(/\/about\/([a-z-]+)/g)) about.add(m[1]);
for (const t of about) out.push('/about/' + t);
for (const s of read('data/specialties.json').specialties) out.push('/specialties/' + s.id, '/search?specialty=' + s.id);
out.push('/search?type=video', '/search?sort=rating', '/search?page=2', '/search?q=ear%20infection', '/search?q=zzzz');
for (const m of metros) {
  const own = m.doc.providers.filter(p => p.zocdoc_slug), rest = m.doc.providers.filter(p => !p.zocdoc_slug), step = Math.floor(rest.length / 3);
  for (const p of [...own, rest[0], rest[step], rest[2 * step]]) out.push('/doctor/' + p.id);
  out.push('/locations/' + m.id, '/practices/' + m.doc.practices[5].id);
}
const {hospitalId} = require(path.join(APP, 'src', 'store.cjs')), hospitals = new Set(metros.flatMap(m => m.doc.providers.flatMap(p => (p.hospital_affiliations || []).map(hospitalId))));
for (const h of [...hospitals].slice(0, 24)) out.push('/hospitals/' + encodeURIComponent(h));
for (const c of index.carriers) out.push('/insurance/' + c.id);
read('data/visit-reasons.json').reasons.forEach((r, i) => { if (i % 7 === 0) out.push('/conditions/' + r.id); });
const providers = new Map(metros.flatMap(m => m.doc.providers.map(p => [p.id, p])));
for (const p of new Set(seed.appointments.map(a => providers.get(a.provider_id).practice_id))) out.push('/practices/' + p);
for (const a of seed.appointments) out.push('/appointments/' + a.id);
for (const a of seed.appointments.filter(x => x.status === 'booked')) out.push('/appointments/' + a.id + '/reschedule', '/appointments/' + a.id + '/cancel');
for (const a of seed.appointments.filter(x => x.status === 'completed').slice(-4)) out.push('/appointments/' + a.id + '/review');
out.push('/doctor/prv-does-not-exist', '/book/hold-does-not-exist', '/appointments/appt-does-not-exist', '/specialties/no-such-specialty', '/practices/no-such-practice', '/hospitals/no-such-hospital', '/insurance/no-such-insurer', '/locations/no-such-city', '/conditions/no-such-reason', '/no-such-page',
  '/search?plan=no-such-plan', '/search?specialty=no-such-specialty', '/search?reason=no-such-reason', '/search?patient=no-such-patient', '/search?zip=99501', '/search?from=2026-12-19&to=2027-01-21', '/search?city=Glendale');
const after = ['!hold', '!out', '/', '/login', '/signup', '/password', '/appointments', '/care-team', '/account/insurance', '/doctor/prv-z12637'];
// The pages after "!out" are read a second time, as a visitor sees them.
process.stdout.write([...new Set(out), ...after].join('\n') + '\n');
