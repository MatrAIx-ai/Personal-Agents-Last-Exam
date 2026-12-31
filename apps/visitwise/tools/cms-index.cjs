#!/usr/bin/env node
'use strict';
// The CMS Doctors and Clinicians file (release 2026-12-04), Los Angeles County, indexed by NPI for the v2 join.
//
//   node tools/cms-index.cjs [--raw <raw>]     reads <raw>/cms/parsed.jsonl (written by version 2, git 73005727, tools/build-cms.cjs) and writes
//                                              <raw>/visitwise-work/cms-index.json
//   require('./cms-index.cjs').load(raw)       the index: {byNpi: Map, byName: Map, groups: Map}
//
// Everything in it is published by CMS (public domain): clinicians' names, NPIs, credentials, gender, specialties,
// telehealth, their groups (legal name, PAC id, size) and the group's practice addresses and phones. The file stays
// in the contributor's raw folder; version 2 took from it only the fields it joined; tools/leak-check.cjs reads it now.
// Node built-ins only.
const fs = require('node:fs');
const path = require('node:path');
const readline = require('node:readline');

const DEFAULT_RAW = path.join(__dirname, '..', '..', '..', '..', 'raw');
// The archived release in which a clinician is first listed in Los Angeles County, by release month.
const RELEASES = {'2025-01': '2025-01-16', '2025-04': '2025-04-17', '2025-07': '2025-07-30', '2025-10': '2025-10-23',
  '2026-01': '2026-01-28', '2026-04': '2026-04-16', '2026-07': '2026-07-16', '2026-10': '2026-10-15', '2026-12': '2026-12-04'};

const fold = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const nameKey = (last, first) => fold(last).replace(/ /g, '') + '|' + fold(first).split(' ')[0];

async function build(raw) {
  const src = path.join(raw, 'cms', 'parsed.jsonl');
  const byNpi = {};
  const rl = readline.createInterface({input: fs.createReadStream(src), crlfDelay: Infinity});
  for await (const line of rl) {
    if (!line) continue;
    const r = JSON.parse(line);
    if (r.kind !== 'providers') continue;
    const f = r.fields;
    if (!f.npi) continue;
    const c = byNpi[f.npi] || (byNpi[f.npi] = {npi: f.npi, first_name: f.first_name, middle_name: f.middle_name || null, last_name: f.last_name,
      suffix: f.suffix || null, credential: f.credential || null, gender: f.gender || null, pri_spec: f.pri_spec || null, sec_specs: f.sec_specs || [],
      telehealth: f.telehealth === true, listed_since: RELEASES[f.clinician_first_seen] || null, rows: []});
    const row = {org_pac_id: f.org_pac_id || null, group_name: f.practice_name || null, group_size: f.group_size || null, street: f.address_line_1 || null,
      suite: f.address_line_2 || null, city: f.city || null, state: f.state || null, zip: f.zip || null, phone: f.phone || null};
    const key = JSON.stringify(row);
    if (!c.rows.some(x => JSON.stringify(x) === key)) c.rows.push(row);
  }
  const out = path.join(raw, 'visitwise-work', 'cms-index.json');
  fs.mkdirSync(path.dirname(out), {recursive: true});
  const list = Object.values(byNpi).sort((a, b) => (a.npi < b.npi ? -1 : 1));
  fs.writeFileSync(out, JSON.stringify({source: 'cms-ndf-2026-12-04', built_from: 'cms/parsed.jsonl', clinicians: list}) + '\n');
  return {out, clinicians: list.length, rows: list.reduce((t, c) => t + c.rows.length, 0)};
}

function load(raw = DEFAULT_RAW) {
  const file = path.join(raw, 'visitwise-work', 'cms-index.json');
  const doc = JSON.parse(fs.readFileSync(file, 'utf8'));
  const byNpi = new Map(), byName = new Map();
  for (const c of doc.clinicians) {
    byNpi.set(c.npi, c);
    const k = nameKey(c.last_name, c.first_name);
    if (!byName.has(k)) byName.set(k, []);
    byName.get(k).push(c);
  }
  return {byNpi, byName, file};
}

module.exports = {build, load, fold, nameKey, RELEASES, DEFAULT_RAW};

if (require.main === module) {
  const args = process.argv.slice(2);
  const raw = args.includes('--raw') ? path.resolve(args[args.indexOf('--raw') + 1]) : DEFAULT_RAW;
  build(raw).then(r => console.log('wrote ' + r.out + ': ' + r.clinicians + ' clinicians, ' + r.rows + ' practice rows'), e => { console.error(e.message); process.exit(1); });
}
