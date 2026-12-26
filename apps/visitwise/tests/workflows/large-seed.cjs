'use strict';
// A deterministic large seed for speed tests, about the size of a full Visitwise seed (~320 providers, ~450 weekly
// templates, ~900 exceptions, ~1,200 reviews, ~1.1 MB). It is built in memory (or written to /tmp by tests/perf.cjs)
// and never committed. Names and addresses are placeholders ("Sample Provider 0001", "100 Sample St").
const packageData = require('../../src/data.cjs');
const {fnv1a32, addDays} = require('../../src/common.cjs');

const SPECIALTIES = ['family-physicians', 'internists', 'pediatricians', 'dermatologists', 'obgyns', 'dentists', 'psychiatrists',
  'ophthalmologists', 'cardiologists', 'orthopedic-surgeons', 'nurse-practitioners', 'ear-nose-throat-doctors'];
const pick = (list, key) => list[fnv1a32(key) % list.length];
const pad = (n, w = 4) => String(n).padStart(w, '0');

function largeSeed({providers: nProviders = 320, reviews: nReviews = 1200, exceptions: nExceptions = 900} = {}) {
  const base = structuredClone(require('../../fixtures/minimal.json'));
  const data = packageData.get();
  // Westside metro with the package ZIP centroids (data/zcta.json).
  const zips = ['90024', '90025', '90034', '90035', '90049', '90064', '90066', '90067', '90073', '90094', '90230', '90232', '90291',
    '90292', '90401', '90402', '90403', '90404', '90405'].filter(z => data.zcta.get(z)?.city);
  const metro = {...base.metro, zips: zips.map(z => { const c = data.zcta.get(z); return {zip: z, city: c.city, neighborhood: c.neighborhood ?? null, lat: c.lat, lng: c.lng}; })};
  if (!metro.zips.some(z => z.zip === metro.home_zip)) metro.home_zip = metro.zips[0].zip;

  const practices = [], locations = [], providers = [], templates = [], exceptions = [], reviews = [];
  const nPractices = Math.round(nProviders / 2.6);
  for (let i = 1; i <= nPractices; i++) {
    const id = 'prac-' + pad(i), locs = [];
    const count = i % 3 === 0 ? 2 : 1;
    for (let k = 0; k < count; k++) {
      const lid = 'loc-' + pad(locations.length + 1), z = pick(metro.zips, lid);
      const jitter = s => ((fnv1a32(lid + s) % 2000) - 1000) / 100000;
      locations.push({id: lid, practice_id: id, street: (100 + locations.length) + ' Sample St', city: z.city, state: 'CA', zip: z.zip,
        lat: Math.round((z.lat + jitter('a')) * 1e5) / 1e5, lng: Math.round((z.lng + jitter('o')) * 1e5) / 1e5, phone: '(310) 555-01' + pad(locations.length % 100, 2)});
      locs.push(lid);
    }
    practices.push({id, name: 'Sample Practice ' + pad(i), mark: {initials: 'SP', shape: 'rounded', hue: (i * 37) % 360}, location_ids: locs,
      phone: '(310) 555-01' + pad(i % 100, 2),
      policy_versions: [{version: 1, from: '2025-02-01T00:00:00-08:00', cancel_window_hours: 24, late_cancel_fee_cents: 2500, no_show_fee_cents: 4000, intake_cutoff_hours: 12}],
      intake_questions: [{id: 'q-' + id + '-a', label: 'Does the patient have any medication allergies?', kind: 'yes_no', required: true}]});
  }
  const plans = base.plans.map(p => p.id);
  for (let i = 1; i <= nProviders; i++) {
    const id = 'prv-' + pad(i), practice = practices[(i - 1) % practices.length], specialty = pick(SPECIALTIES, id);
    const reasons = data.reasons.filter(r => r.specialty_ids.includes(specialty)).slice(0, 6).map(r => r.id);
    const video = fnv1a32(id + 'v') % 3 === 0;
    providers.push({id, first_name: 'Sample', last_name: 'Provider ' + pad(i), display_name: 'Dr. Sample Provider ' + pad(i), credential: 'MD',
      gender: i % 2 ? 'female' : 'male', specialty_ids: [specialty], primary_specialty_id: specialty,
      telehealth: video, visit_types: video ? ['in_person', 'video'] : ['in_person'], languages: i % 4 ? ['English'] : ['English', 'Spanish'],
      bio: 'Placeholder biography for a generated provider used only in speed tests. '.repeat(2).trim(), practice_id: practice.id,
      location_ids: [...practice.location_ids], visit_reason_ids: reasons,
      accepting_new: [{from: '2025-02-01', accepting: true}, ...(i % 9 === 0 ? [{from: '2027-01-01', accepting: false}] : [])],
      accepted_plans: plans.filter((p, k) => fnv1a32(id + p) % 3 !== 0 || k === 0).map(p => ({plan_id: p, from: '2025-02-01', to: null})),
      fill_rate: Math.round((0.3 + (fnv1a32(id + 'f') % 50) / 100) * 100) / 100, listed_since: '2025-02-01',
      review_summary: {count: 20, overall: 4.5, bedside: 4.6, wait: 4.2}});
  }
  // ~1.4 templates per provider: one in-person week pattern, a second location or a video block for some.
  for (const p of providers) {
    const n = Number(p.id.slice(4));
    templates.push({id: 'tpl-' + pad(templates.length + 1), provider_id: p.id, location_id: p.location_ids[0], visit_type: 'in_person',
      weekdays: n % 2 ? [1, 2, 3, 4, 5] : [1, 3, 5], blocks: [{start: '08:30', end: '12:00'}, {start: '13:00', end: '17:00'}],
      slot_minutes: n % 3 ? 30 : 20, from: '2025-02-01', to: null});
    if (p.visit_types.includes('video') || p.location_ids.length > 1) {
      const loc = p.location_ids[p.location_ids.length - 1], type = p.visit_types.includes('video') ? 'video' : 'in_person';
      templates.push({id: 'tpl-' + pad(templates.length + 1), provider_id: p.id, location_id: loc, visit_type: type, weekdays: [2, 4, 6],
        blocks: [{start: '17:00', end: '19:00'}], slot_minutes: 15, from: '2025-02-01', to: null});
    }
  }
  for (let i = 1; i <= nExceptions; i++) {
    const p = providers[fnv1a32('x' + i) % providers.length], d = addDays('2026-12-19', fnv1a32('d' + i) % 60);
    exceptions.push(i % 4 ? {id: 'exc-' + pad(i), provider_id: p.id, location_id: null, date: d, kind: 'closed', blocks: [{start: '13:00', end: '15:00'}], reason: 'training'}
      : {id: 'exc-' + pad(i), provider_id: p.id, location_id: p.location_ids[0], date: d, kind: 'extra', visit_type: 'in_person', slot_minutes: 30,
        blocks: [{start: '17:00', end: '18:00'}], reason: 'extra_clinic'});
  }
  for (let i = 1; i <= nReviews; i++) {
    const p = providers[fnv1a32('r' + i) % providers.length], month = 1 + (i % 10);
    reviews.push({id: 'rev-' + pad(i), provider_id: p.id, author_label: 'Verified patient', verified: true,
      submitted_at: '2026-' + pad(month, 2) + '-20', date_label: 'Month ' + month + ', 2026', ratings: {overall: 3 + (i % 3), bedside: null, wait: null},
      text: 'Placeholder review text for speed tests only. The visit was on time and the questions were answered. '.repeat(2).trim()});
  }
  // Keep the minimal household; its appointments, notices and fees point at minimal-fixture providers, so start fresh.
  const household = {...base.household, saved_provider_ids: ['prv-0001', 'prv-0002']};
  return {...base, seed_id: 'perf-large', metro, practices, locations, providers, templates, exceptions, reviews, household,
    appointments: [], fees: [], notices: [], holds: [], slot_overrides: []};
}

module.exports = {largeSeed};
