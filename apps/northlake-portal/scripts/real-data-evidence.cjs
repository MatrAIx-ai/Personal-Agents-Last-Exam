#!/usr/bin/env node
'use strict';
// Writes the real-data evidence the pale-env:env-real-data check reads: evidence/data/real-data.json (record kinds,
// selection, the hospital's own counts; the local-collection statistics and the leak scan are then filled in by the
// skill's collect_stats.py from the contributor's raw folder) and evidence/data/labels.json (one label per record ID).
//   node apps/northlake-portal/scripts/real-data-evidence.cjs
const fs = require('node:fs'), path = require('node:path');
const root = path.resolve(__dirname, '..'), out = path.join(root, 'evidence/data');
const dir = require('./directory.json'), SEEDS = ['fixtures/minimal.json', 'fixtures/profiles/diabetes.json', 'fixtures/profiles/fracture.json'];
const CHART = 'the patient\'s own chart; a health system never publishes it';
const priv = (kind, p, id, date, reason = CHART) => ({kind, path:p, id_field:id, date_field:date, public:false, reason});
const kinds = [
  {kind:'providers', path:'providers', id_field:'provider_id', date_field:null, public:true, catalogue:true, filters:['specialty', 'clinic_id'], distribution_fields:['specialty', 'credentials'],
    text_fields:['bio'], text_policy:'rewritten', people_fields:['name'], people:'invented', identifying_fields:['name', 'npi', 'phone', 'address']},
  // Clinics are a kind a health system does publish. They are listed with the uncollected kinds because the check has no
  // state for "published, but not lawfully collectable": the reason says so in full, and so does record-kinds.md.
  priv('clinics', 'clinics', 'clinic_id', null, 'published by a health system, but not collected: clinic names, hours and parking notes appear only on its own site, whose terms of use forbid automated access and limit copying to personal use; federal data carries practice addresses only, which must not ship. The three clinics are invented places of an invented health system'),
  priv('slots', 'slots', 'slot_id', 'start', 'generated availability on an invented calendar; no open source publishes a health system\'s open appointment times'),
  priv('appointments', 'appointments', 'appointment_id', 'start'), priv('waitlist', 'waitlist', 'waitlist_entry_id', 'earliest'), priv('threads', 'threads', 'thread_id', 'opened_at'),
  priv('claims', 'claims', 'claim_id', 'service_date'), priv('payments', 'payments', 'payment_id', 'at'), priv('statements', 'statements', 'statement_id', 'period_start'),
  priv('results', 'records.results', 'result_id', 'collected_at'), priv('medications', 'records.medications', 'medication_id', 'started_on'), priv('immunizations', 'records.immunizations', 'immunization_id', 'given_on')];
const seeds = SEEDS.map(f => JSON.parse(fs.readFileSync(path.join(root, f), 'utf8')));
const dig = (o, p) => p.split('.').reduce((x, k) => x == null ? x : x[k], o);
const fromDirectory = new Set(dir.providers.map(p => p.provider_id)), labels = {};
for (const seed of seeds) for (const k of kinds) for (const r of dig(seed, k.path) || []) {
  const id = r[k.id_field]; if (id == null) throw new Error(k.kind + ' record without ' + k.id_field);
  if (k.kind === 'providers' && fromDirectory.has(id)) labels[id] = {label:'mixed', source_id:'cms-doctors-and-clinicians', collected_at:dir.collected_at, page_sha256:dir.source_file.sha256,
    fields:['name', 'networks', 'rating', 'review_count', 'accepting_new_patients', 'languages', 'bio'], reason:'specialty, credentials, the years-in-practice band, the telehealth sentence and main campus or not are as published; the name is invented so the record cannot be traced to the clinician, and networks, ratings, languages, accepting new patients and the interest named in the bio are not in open data'};
  else if (k.kind === 'providers') labels[id] = {label:'synthetic', reason:'written for the patient\'s story: this provider appears in the chart\'s visits, messages, claims or prescriptions, so the record is authored with them'};
  else labels[id] = {label:'synthetic', reason:k.reason};
}
// The selection sentence is counted from the directory that ships, so it cannot describe another seed: every specialty holds the
// same number of directory providers, and every seed holds all of them.
const NUMBER = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const perGroup = {}; for (const p of dir.providers) perGroup[p.specialty] = (perGroup[p.specialty] || 0) + 1;
const perSpecialty = Object.values(perGroup)[0];
if (!NUMBER[perSpecialty] || Object.values(perGroup).some(n => n !== perSpecialty)) throw new Error('The directory does not hold the same number of providers per specialty: ' + JSON.stringify(perGroup));
for (const seed of seeds) if (seed.providers.filter(p => fromDirectory.has(p.provider_id)).length !== dir.providers.length) throw new Error('A seed does not hold every directory provider.');
const counts = dir.product_counts, manifest = {
  schema:'pale.real-data.v1', app:'northlake-portal', timezone:'America/Los_Angeles', product:'MyChart (patient portal of one health system)', seed_files:SEEDS, labels:'evidence/data/labels.json', kinds,
  local_collection:[], selection:NUMBER[perSpecialty].replace(/^./, c => c.toUpperCase()) + ' clinicians per specialty, ' + dir.providers.length + ' in all. Internal Medicine, Orthopedics and Cardiology are drawn from the ' + dir.hospital_affiliated_clinicians + ' clinicians CMS lists as affiliated with one hospital; Dermatology and Physical Therapy, where that list has one and none, from every clinician the same file lists in the four towns around it. Within a specialty the clinicians with a published credential and graduation year are ordered by a salted SHA-256 of their identifier and the first ' + NUMBER[perSpecialty] + ' are taken, so the pick follows no field. scripts/build-directory.cjs does all of it.',
  product_counts:Object.entries(counts).map(([s, c]) => ({kind:'providers', query:s + ' (' + (c.group === 'hospital' ? 'clinicians affiliated with the hospital' : 'clinicians in the four towns around the hospital') + ', CMS release of ' + dir.source_file.release + ')', count:c.clinicians, captured:dir.collected_at})),
  note:'Sources are declared once, in contribution/dataset.json. local_collection, local_distributions and leak_scan are written by the skill\'s collect_stats.py from the raw folder, which stays on the contributor\'s machine.',
  clocks:Object.fromEntries(SEEDS.map(f => [f, '2026-11-18T09:00:00-08:00'])), product_domains:[],
  pictures:{policy:'Provider portraits are vector drawings made for this package by scripts/gui-images; no photograph of a real clinician is used', licence:'CC0-1.0'}};
const file = path.join(out, 'real-data.json');
if (fs.existsSync(file)) {const old = JSON.parse(fs.readFileSync(file, 'utf8')); for (const k of ['local_collection', 'local_distributions', 'leak_scan']) if (old[k]) manifest[k] = old[k];}
fs.mkdirSync(out, {recursive:true});
fs.writeFileSync(file, JSON.stringify(manifest, null, 2) + '\n'); fs.writeFileSync(path.join(out, 'labels.json'), JSON.stringify(labels) + '\n');
const tally = {}; for (const v of Object.values(labels)) tally[v.label] = (tally[v.label] || 0) + 1;
console.log('labels ' + Object.keys(labels).length + ' ' + JSON.stringify(tally));
