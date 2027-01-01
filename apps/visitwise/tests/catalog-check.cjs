#!/usr/bin/env node
'use strict';
// Checks a catalog folder in the shape of data/catalog/: both schemas, every id and reference, dates and spans, file
// hashes, and that no id is in two cities. checkCatalog(dir) throws on the first problem and returns the counts.
//   node tests/catalog-check.cjs [dir]      (default data/catalog)
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const {compile} = require('./schema-validator.cjs');
const {hospitalId} = require('../src/store.cjs');
const {isDate, minutesOf, slug} = require('../src/common.cjs');

const root = path.resolve(__dirname, '..');
const schema = name => compile(JSON.parse(fs.readFileSync(path.join(root, 'schemas', name), 'utf8')), path.join(root, 'schemas'));
const packageJson = name => JSON.parse(fs.readFileSync(path.join(root, 'data', name), 'utf8'));

function checkFiles({index, metros}, {hashes = null} = {}) {
  const fail = message => { throw Error('Catalog: ' + message); };
  const need = (ok, message) => { if (!ok) fail(message); };
  const validIndex = schema('catalog-index.schema.json'), validMetro = schema('catalog.schema.json');
  const specialties = new Set(packageJson('specialties.json').specialties.map(s => s.id)), reasons = new Map(packageJson('visit-reasons.json').reasons.map(r => [r.id, r]));
  need(validIndex(index), 'index.json does not match its schema');
  const unique = (list, label) => { const seen = new Set(); for (const id of list) { need(!seen.has(id), label + ' ' + id + ' is listed twice'); seen.add(id); } return seen; };
  const carriers = unique(index.carriers.map(c => c.id), 'carrier'), plans = unique(index.plans.map(p => p.id), 'plan');
  unique(index.metros.map(m => m.id), 'metro');
  for (const p of index.plans) need(carriers.has(p.carrier_id), 'plan ' + p.id + ' has an unknown carrier');
  const owner = new Map(), hospitals = new Map(), totals = {practices: 0, locations: 0, providers: 0, templates: 0, exceptions: 0, reviews: 0};
  const date = (d, label) => need(isDate(d), label + ' is not a calendar date');
  const span = (r, label) => { if (r.from !== null) date(r.from, label); if (r.to !== null) { date(r.to, label); need(r.from === null || r.from < r.to, label + ' ends before it starts'); } };
  const blocks = (list, label) => { for (const b of list || []) need(minutesOf(b.start) < minutesOf(b.end), label + ' has a block that ends before it starts'); };
  for (const m of index.metros) {
    const file = metros[m.id], at = m.id + ': ';
    need(file && file.metro_id === m.id, at + 'its file names another metro');
    need(validMetro(file), at + m.file + ' does not match its schema');
    if (hashes) need(hashes[m.id] === m.sha256, at + 'the file does not match its sha256 in index.json');
    for (const k of Object.keys(totals)) totals[k] += file[k].length;
    for (const [k, n] of Object.entries(m.counts)) need(!Array.isArray(file[k]) || file[k].length === n, at + 'counts.' + k + ' is not the number of ' + k);
    for (const k of Object.keys(totals)) for (const r of file[k]) {
      need(!owner.has(r.id), at + k + ' ' + r.id + ' is also in ' + owner.get(r.id));
      owner.set(r.id, m.id);
    }
    const locations = new Map(file.locations.map(l => [l.id, l])), practices = new Map(file.practices.map(p => [p.id, p])), providers = new Map(file.providers.map(p => [p.id, p]));
    for (const p of file.practices) {
      for (const id of p.location_ids) need(locations.get(id)?.practice_id === p.id, at + 'practice ' + p.id + ' lists an office of another practice');
      unique(p.policy_versions.map(v => v.version), at + p.id + ' policy version');
      unique(p.intake_questions.map(q => q.id), at + p.id + ' intake question');
      for (const q of p.intake_questions) {
        need((q.kind === 'choice') === Array.isArray(q.options), at + q.id + ': only choice questions have options');
        for (const s of q.specialty_ids || []) need(specialties.has(s), at + q.id + ' names an unknown specialty ' + s);
      }
    }
    const stateOf = new Map();
    for (const l of file.locations) {
      // One name, one state: a city listed under two is a wrong row, and its name would no longer find one place.
      need(!stateOf.has(l.city) || stateOf.get(l.city) === l.state, at + 'office ' + l.id + ' puts ' + l.city + ' in ' + l.state + ', other offices in ' + stateOf.get(l.city));
      stateOf.set(l.city, l.state);
      need(l.tz === m.tz, at + 'office ' + l.id + ' is in another zone than its city');
      need(practices.get(l.practice_id)?.location_ids.includes(l.id), at + 'office ' + l.id + ' is not listed by its practice');
    }
    for (const p of file.providers) {
      const label = at + 'provider ' + p.id, practice = practices.get(p.practice_id);
      need(practice, label + ' has an unknown practice');
      for (const id of p.location_ids) need(practice.location_ids.includes(id), label + ' lists an office outside its practice');
      for (const s of p.specialty_ids) need(specialties.has(s), label + ' has an unknown specialty ' + s);
      need(p.specialty_ids.includes(p.primary_specialty_id), label + ': the primary specialty must be one of its specialties');
      for (const id of p.visit_reason_ids) need(reasons.get(id)?.specialty_ids.some(s => p.specialty_ids.includes(s)), label + ' has a visit reason that is unknown or not for its specialties: ' + id);
      for (const id of p.popular_visit_reason_ids || []) need(reasons.has(id), label + ' has an unknown popular visit reason ' + id);
      p.accepting_new.forEach((e, i) => {
        if (e.from !== null) date(e.from, label + ' accepting_new');
        const prior = i ? p.accepting_new[i - 1].from : null;
        need(e.from === null ? i === 0 : prior === null || e.from > prior, label + ': accepting_new must ascend by date (a null from first)');
      });
      for (const a of p.accepted_plans) { need(plans.has(a.plan_id), label + ' accepts an unknown plan ' + a.plan_id); span(a, label + ' plan ' + a.plan_id); }
      for (const a of p.accepted_carriers || []) { need(carriers.has(a.carrier_id), label + ' accepts an unknown carrier ' + a.carrier_id); span(a, label + ' carrier'); }
      need(p.insurance_more_count == null || p.accepted_carriers, label + ': insurance_more_count needs accepted_carriers');
      const s = p.review_summary;
      need(s === null || (s.count === 0 ? s.overall === null && s.bedside === null && s.wait === null : s.overall !== null), label + ': review_summary averages do not fit its count');
      for (const name of p.hospital_affiliations || []) {
        const id = hospitalId(name), known = hospitals.get(id);
        need(slug(name) && (known === undefined || known === name), label + ': the hospitals "' + known + '" and "' + name + '" share the id ' + id);
        hospitals.set(id, name);
      }
    }
    const owns = (p, id) => p && p.location_ids.includes(id);
    for (const t of file.templates) {
      const p = providers.get(t.provider_id), label = at + 'template ' + t.id;
      need(owns(p, t.location_id), label + ' needs a provider at that office');
      need(p.visit_types.includes(t.visit_type), label + ': the provider does not offer ' + t.visit_type + ' visits');
      blocks(t.blocks, label); span(t, label);
    }
    for (const e of file.exceptions) {
      const p = providers.get(e.provider_id), label = at + 'exception ' + e.id;
      need(e.provider_id === null ? e.kind === 'closed' && e.location_id === null : p && (e.location_id === null || owns(p, e.location_id)), label + ' needs a provider at that office, or neither');
      date(e.date, label); blocks(e.blocks, label);
      need(e.kind !== 'extra' || p.visit_types.includes(e.visit_type), label + ': the provider does not offer ' + e.visit_type + ' visits');
    }
    for (const r of file.reviews) {
      need(providers.has(r.provider_id), at + 'review ' + r.id + ' has an unknown provider');
      need(r.submitted_at === null || isDate(r.submitted_at), at + 'review ' + r.id + ' has no valid submitted_at');
    }
  }
  return {metros: index.metros.length, carriers: carriers.size, plans: plans.size, hospitals: hospitals.size, ...totals};
}
function readCatalog(dir) {
  const index = JSON.parse(fs.readFileSync(path.join(dir, 'index.json'), 'utf8')), metros = {}, hashes = {};
  for (const m of index.metros) {
    const text = fs.readFileSync(path.join(dir, m.file));
    metros[m.id] = JSON.parse(text);
    hashes[m.id] = crypto.createHash('sha256').update(text).digest('hex');
  }
  return {index, metros, hashes};
}
const checkCatalog = dir => { const c = readCatalog(dir); return checkFiles(c, {hashes: c.hashes}); };
module.exports = {checkCatalog, checkFiles, readCatalog};
if (require.main === module) {
  try { console.log('PASS ' + JSON.stringify(checkCatalog(path.resolve(process.argv[2] || path.join(root, 'data', 'catalog'))))); }
  catch (e) { console.error(e.message); process.exitCode = 1; }
}
