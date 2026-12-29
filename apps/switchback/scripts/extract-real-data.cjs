#!/usr/bin/env node
'use strict';
// Builds the real-data extract that fixtures/generate.cjs turns into
// the high-country and desert-rivers catalogues (facilities, sites, fees,
// seasons, policies, alerts), and the provenance file that lists every source.
//
//   node scripts/extract-real-data.cjs --raw <dir>          writes fixtures/real/extract.json and provenance.json
//   node scripts/extract-real-data.cjs --raw <dir> --check  fails if the committed files differ from a fresh run
//
// <dir> holds the raw downloads, which stay outside the repository
// (docs/gui-standard.md): the RIDB full export (ridb/*.csv, ridb/sha256.txt,
// ridb/headers.txt, ridb/download-finished.txt), the agency pages fetched for
// seasons, fees, rules and alerts (agency/*.html with agency/manifest.tsv), and
// selection.json, which maps each sampled campground to the record ID that
// carries its data and holds the facts transcribed by hand from the agency
// pages. Default <dir>: ~/dev/PersonalAgentEval/gui-raw/switchback/data-r7.
//
// Public facts are kept exactly as published (docs/submission-evidence.md,
// "Public facts and private fields"): campground, recreation area, loop and site
// names, coordinates, listing links, attributes, fees, dates, seasons and rule
// terms. Descriptions and alert text are written in our own words. No person is
// named. Only the record IDs are the App's own; they are older than the names.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');

const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'fixtures/real');
const arg = name => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : null; };
const RAW = path.resolve(arg('--raw') || path.join(os.homedir(), 'dev/PersonalAgentEval/gui-raw/switchback/data-r7'));
const sha256 = buf => crypto.createHash('sha256').update(buf).digest('hex');

// ---- CSV ---------------------------------------------------------------------
// RFC 4180: quoted fields may hold commas, quotes ("") and newlines.
function* csvRows(text) {
  let i = 0, field = '', row = [], quoted = false;
  const n = text.length;
  while (i < n) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"') { if (text[i + 1] === '"') { field += '"'; i += 2; continue; } quoted = false; i++; continue; }
      field += ch; i++; continue;
    }
    if (ch === '"') { quoted = true; i++; continue; }
    if (ch === ',') { row.push(field); field = ''; i++; continue; }
    if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(field); field = ''; yield row; row = []; i++; continue;
    }
    field += ch; i++;
  }
  if (field || row.length) { row.push(field); yield row; }
}
function readCsv(file, keep) {
  const rows = csvRows(fs.readFileSync(file, 'utf8'));
  const head = rows.next().value.map(h => h.replace(/^﻿/, ''));
  const out = [];
  for (const r of rows) {
    const o = Object.fromEntries(head.map((h, k) => [h, r[k] ?? '']));
    if (keep(o)) out.push(o);
  }
  return out;
}

// ---- Attribute parsing -----------------------------------------------------------
const intOrNull = v => { const m = /\d+/.exec(String(v || '')); return m ? Number(m[0]) : null; };
const maxAmps = v => { const all = String(v || '').match(/\d+/g); return all ? Math.max(...all.map(Number)) : null; };
// A site's own code is the last token of its name ("site #12" -> 12, "B02" -> 2,
// "31A" -> 31 with suffix A); used to sort sites, never to rename them.
const code = name => { const m = /(\d+)([A-Za-z]*)\s*$/.exec(name.trim()); if (!m) throw Error('No site number in ' + name); return {num: Number(m[1]), suffix: m[2].toUpperCase()}; };
const number = name => code(name).num;
// The public page of a campground on the reservation service.
const LISTING = 'https://www.recreation.gov/camping/campgrounds/';

// Facts that no sampled source publishes but the approved proposal's filter
// checks need: an explicit "pets not allowed", and unknown accessibility and
// pet values where the sample has none. Each is applied to a handful of sites
// and labelled mixed with its reason.
const OVERRIDES = {
  'high-country': {pets_false: [['bridger-flats', 6], ['coldwater-spring', 3]], ada_null: [['fir-ridge', 2], ['dutch-creek', 2]]},
  'desert-rivers': {pets_false: [['agave-wash', 6], ['falcon-point', 3]], ada_null: [['falcon-point', 2], ['blue-mesa', 2]], pets_null: [['blue-mesa', 3]]},
};

// A list of local page names ("a.html, b.html", or "ridb") as source IDs.
function sourceIds(list, manifest) {
  const out = new Set();
  for (const name of String(list || '').split(',').map(x => x.trim()).filter(Boolean)) {
    if (name === 'ridb') { out.add('ridb-full-export'); continue; }
    if (name === 'recgov-rules') { out.add(name); continue; }
    const m = manifest[name];
    if (!m) throw Error('Unknown source page ' + name);
    const uri = m.uri.replace(/^https:\/\/web\.archive\.org\/web\/\d+id_\//, '');
    out.add(GROUPS.find(g => g.host.test(uri)).source_id);
  }
  return [...out].sort();
}
function readManifest() {
  const latest = {};
  for (const l of fs.readFileSync(path.join(RAW, 'agency/manifest.tsv'), 'utf8').trim().split('\n')) {
    const [file, uri, collected_at, status, hash] = l.split('\t');
    latest[file] = {file, uri, collected_at, status: Number(status), sha256: hash};  // a refetched file keeps its last line
  }
  return latest;
}

function extract() {
  const selection = JSON.parse(fs.readFileSync(path.join(RAW, 'selection.json'), 'utf8'));
  const manifest = readManifest();
  const wanted = new Set(Object.values(selection.fixtures).flat().map(f => f.ridb));
  const D = path.join(RAW, 'ridb');
  const facilities = Object.fromEntries(readCsv(path.join(D, 'Facilities_API_v1.csv'), r => wanted.has(r.FacilityID)).map(r => [r.FacilityID, r]));
  const campsites = readCsv(path.join(D, 'Campsites_API_v1.csv'), r => wanted.has(r.FacilityID) && r.TypeOfUse === 'Overnight');
  const siteIds = new Set(campsites.map(s => s.CampsiteID));
  const recAreas = Object.fromEntries(readCsv(path.join(D, 'RecAreas_API_v1.csv'), () => true).map(r => [r.RecAreaID, r.RecAreaName.trim()]));
  // The managing agency of each recreation area, by the organization RIDB names as its parent.
  const orgNames = Object.fromEntries(readCsv(path.join(D, 'Organizations_API_v1.csv'), () => true).map(r => [r.OrgID, r.OrgName.trim()]));
  const agencyOf = Object.fromEntries(readCsv(path.join(D, 'RecAreas_API_v1.csv'), () => true).map(r => [r.RecAreaID, orgNames[r.ParentOrgID] || null]));
  const attrs = {};
  for (const a of readCsv(path.join(D, 'CampsiteAttributes_API_v1.csv'), r => siteIds.has(r.EntityID))) (attrs[a.EntityID] ||= {})[a.AttributeName] = a.AttributeValue.trim();

  const out = {fixtures: {}};
  for (const [fixture, list] of Object.entries(selection.fixtures)) {
    const fxOut = [];
    for (const sel of list) {
      const f = facilities[sel.ridb];
      if (!f) throw Error(`RIDB facility missing for ${sel.slot}`);
      // The sort key of a published loop: it keeps every site at its place, so site IDs stay stable.
      const keyOf = loop => sel.loops['*'] || sel.loops[loop];
      const rows = campsites.filter(s => s.FacilityID === sel.ridb && s.CampsiteType !== 'MANAGEMENT' && !/host|scan and pay/i.test(s.CampsiteName))
        .map(s => ({s, a: attrs[s.CampsiteID] || {}}))
        .filter(({s, a}) => { const ppl = intOrNull(a['Max Num of People']); return ppl !== null && ppl <= 50 && (sel.include !== 'odd' || number(s.CampsiteName) % 2 === 1); });
      const sites = rows.map(({s, a}) => {
        const loop = s.Loop.trim();
        if (!keyOf(loop)) throw Error(`${sel.slot}: unmapped loop ${s.Loop}`);
        const ppl = intOrNull(a['Max Num of People']);
        const access = (a['Site Access'] || '') + ' ' + s.CampsiteType;
        const hike = /hike|walk/i.test(access), drive = /drive/i.test(a['Site Access'] || '');
        const len = a['Max Vehicle Length'];
        const pets = a['Pets Allowed'];
        const fee = sel.fees.find(x => (!x.type || x.type === s.CampsiteType) && (!x.min_people || ppl >= x.min_people));
        return {
          name: s.CampsiteName.trim(),
          loop,
          electric_amps: maxAmps(a['Electricity Hookup']),
          max_vehicle_ft: /^\d+$/.test(len || '') ? Number(len) : null,
          ada_accessible: s.CampsiteAccessible === 'true',
          walk_in_ft: hike ? intOrNull(a['Hike In Distance to Site']) : drive ? 0 : null,
          max_occupancy: ppl,
          pets_allowed: pets === 'Yes' ? true : pets === 'No' ? false : null,
          nightly_cents: fee.cents,
          label: 'real',
        };
      }).sort((x, y) => keyOf(x.loop).localeCompare(keyOf(y.loop)) || number(x.name) - number(y.name) || code(x.name).suffix.localeCompare(code(y.name).suffix));
      const names = new Set();
      for (const s of sites) { const key = s.loop + ' | ' + s.name; if (names.has(key)) throw Error(`${sel.slot}: duplicate site ${key}`); names.add(key); }
      const area = recAreas[f.ParentRecAreaID];
      if (!area) throw Error(`${sel.slot}: no recreation area`);
      // A closure of some loops is stored by sort key; it is written with the published loop names.
      const closures = sel.closures.map(c => c.loops ? {...c, loops: Object.keys(sel.loops).filter(l => c.loops.includes(sel.loops[l]))} : c);
      fxOut.push({slot: sel.slot, name: f.FacilityName.trim(), region: area, agency: agencyOf[f.ParentRecAreaID], ridb_facility_id: sel.ridb, listing: LISTING + sel.ridb, utc_offset: sel.utc_offset, policy: sel.policy,
        location: {lat: Number(f.FacilityLatitude), lon: Number(f.FacilityLongitude)},
        description: sel.description, sources: {facility: ['ridb-full-export'], fees: sourceIds(sel.fee_source, manifest), season: sourceIds(sel.season_source, manifest)},
        closures, sites});
    }
    // Labelled overrides.
    const o = OVERRIDES[fixture];
    for (const [slot, n] of o.pets_false) {
      const list = fxOut.find(f => f.slot === slot).sites.filter(s => s.pets_allowed !== false);
      for (const s of list.slice(-n)) Object.assign(s, {pets_allowed: false, label: 'mixed', override: 'pets_allowed set to false: no campsite in the sampled campgrounds is marked pets not allowed in the RIDB export, and in their recreation areas only single rental cabins are; the nearest campgrounds with such campsites lie 164 to 169 miles away in other national forests, so no real one could take this place. The proposal\'s pets filter needs sites to exclude'});
    }
    for (const [slot, n] of o.ada_null) {
      const list = fxOut.find(f => f.slot === slot).sites.filter(s => s.label === 'real' && !s.ada_accessible);
      for (const s of list.slice(0, n)) Object.assign(s, {ada_accessible: null, label: 'mixed', override: 'ada_accessible set to unknown: the source flags every site true or false, and the proposal needs some unknown values'});
    }
    for (const [slot, n] of o.pets_null || []) {
      const list = fxOut.find(f => f.slot === slot).sites.filter(s => s.label === 'real' && s.pets_allowed === true);
      for (const s of list.slice(0, n)) Object.assign(s, {pets_allowed: null, label: 'mixed', override: 'pets_allowed set to unknown: every sampled site in this fixture says pets are allowed, and the proposal needs some unknown values'});
    }
    out.fixtures[fixture] = fxOut;
  }
  out.policies = Object.fromEntries(Object.entries(selection.policies).map(([k, p]) => [k, {...p, source: sourceIds(p.source, manifest)}]));
  out.alerts = Object.fromEntries(Object.entries(selection.alerts).map(([k, list]) => [k, list.map(a => ({...a, source: a.source ? sourceIds(a.source, manifest) : []}))]));
  return {extract: out, selection};
}

// ---- Provenance ----------------------------------------------------------------------
const GROUPS = [
  {source_id: 'agency-fs', host: /fs\.usda\.gov/, description: 'USDA Forest Service campground and alert pages (live and Wayback Machine snapshots): seasons, fees, stay limits, reservation seasons, fire restrictions and area closures.'},
  {source_id: 'agency-nps', host: /nps\.gov/, description: 'National Park Service campground, fee and conditions pages (live and Wayback Machine snapshots): season dates for 2025, 2026 and 2027 openings, nightly fees, reservation windows and water shut-off dates.'},
  {source_id: 'agency-usace', host: /usace\.army\.mil/, description: 'US Army Corps of Engineers district recreation page (Wayback Machine snapshots; the live page refused the request): fees, hookups, season opening and closing, loop winter closures, fire restrictions and a water outage.'},
  {source_id: 'recgov-terms', host: /recreation\.gov/, description: 'Recreation.gov "Use and Share Our Data" page: terms for reuse of the RIDB data.'},
];
const PUBLIC_DOMAIN = 'Work of the US federal government, not subject to copyright in the United States (17 U.S.C. 105); page copies retrieved from the Internet Archive Wayback Machine where marked.';

function provenance(selection, e) {
  const latest = readManifest();
  const usedNames = new Set();
  const add = v => String(v || '').split(',').map(x => x.trim()).filter(x => x.endsWith('.html')).forEach(x => usedNames.add(x));
  for (const list of Object.values(selection.fixtures)) for (const f of list) { add(f.fee_source); add(f.season_source); }
  for (const list of Object.values(selection.alerts)) for (const a of list) add(a.source);
  add('recgov-use-our-data.html');
  for (const name of usedNames) if (!latest[name] || latest[name].status !== 200) throw Error(`Source page missing or not fetched: ${name}`);
  // A page is listed by its address, the Wayback snapshot time if any, when it was
  // fetched and its SHA-256.
  const siteOf = uri => new URL(uri.replace(/^https:\/\/web\.archive\.org\/web\/\d+id_\//, '')).origin + '/';
  const listed = m => ({uri: m.uri, via: /web\.archive\.org/.test(m.uri) ? 'Wayback Machine snapshot' : 'live page',
    wayback_snapshot: /web\.archive\.org\/web\/(\d{14})/.exec(m.uri)?.[1] || null, collected_at: m.collected_at});
  const pages = name => ({...listed(latest[name]), sha256: latest[name].sha256});
  const ridbHash = fs.readFileSync(path.join(RAW, 'ridb/sha256.txt'), 'utf8').split(/\s+/)[0];
  const headers = fs.readFileSync(path.join(RAW, 'ridb/headers.txt'), 'utf8');
  const header = name => new RegExp(`^${name}:\\s*(.+)$`, 'im').exec(headers)?.[1].trim() || null;
  const sources = [{
    source_id: 'ridb-full-export', kind: 'collected',
    description: 'Recreation Information Database (RIDB) full export, CSV: facilities, campsites and campsite attributes (type, loop, accessibility, electric hookup, maximum vehicle length, maximum people, pets, site access, hike-in distance, check-in and check-out time), facility descriptions with the Charges & Cancellations terms, coordinates.',
    uri: 'https://ridb.recreation.gov/downloads/RIDBFullExport_V1_CSV.zip',
    license: 'US federal open data: "available for free to anyone" with attribution requested ("Data Source: Recreation.gov"), per https://www.recreation.gov/use-our-data; federal records are not subject to copyright (17 U.S.C. 105). No explicit licence file ships with the export.',
    collected_at: fs.readFileSync(path.join(RAW, 'ridb/download-finished.txt'), 'utf8').trim(),
    sha256: ridbHash, bytes: Number(header('content-length')), last_modified: header('last-modified'), etag: header('etag')?.replace(/"/g, '') || null,
    method: 'One HTTPS download of the keyless bulk export (no account, no API key; ridb.recreation.gov/robots.txt disallows only /api).',
  }];
  for (const g of GROUPS) {
    const list = [...usedNames].filter(n => g.host.test(latest[n].uri.replace(/^https:\/\/web\.archive\.org\/web\/\d+id_\//, ''))).sort();
    sources.push({source_id: g.source_id, kind: 'collected', description: g.description, uri: siteOf(latest[list[0]].uri),
      license: g.source_id === 'recgov-terms' ? PUBLIC_DOMAIN.split(';')[0] + '.' : PUBLIC_DOMAIN,
      method: 'Plain HTTPS GET with the user agent "PALE-dataset-collector/1.0 (research use)", a few seconds between requests; Wayback snapshots fetched raw (id_). Read by hand; facts transcribed, prose rewritten in our own words.',
      pages: list.map(pages)});
  }
  const notUsed = Object.values(latest).filter(m => !usedNames.has(m.file)).map(m => ({...listed(m), status: m.status,
    reason: m.status !== 200 ? 'request refused' : 'read but not used: closed, not reservable, no fee source, or superseded by another snapshot'}));
  return {
    schema: 'switchback.real-data-provenance.v1',
    note: 'Sources of the real-derived records in fixtures/real/extract.json. Raw files stay outside the repository; their SHA-256 values are listed so a copy can be checked. campgrounds maps each record ID to the published campground whose facts it carries. selection.json (local, with the raw files) holds the hand-transcribed facts.',
    selection_sha256: sha256(fs.readFileSync(path.join(RAW, 'selection.json'))),
    user_agent: 'PALE-dataset-collector/1.0 (research use)',
    robots: [
      'recreation.gov: robots.txt disallows /api, /api/*, /account/*, /cart* and sets Crawl-delay 10. One campground page was fetched (an empty script shell with no data) and the data-terms page; nothing disallowed was requested.',
      'ridb.recreation.gov: robots.txt disallows /api and /api/*; the bulk export under /downloads/ was used. No API key was requested.',
    ],
    campgrounds: Object.fromEntries(Object.entries(e.fixtures).map(([k, list]) => [k, list.map(f => ({id: f.slot, name: f.name, recreation_area: f.region, ridb_facility_id: f.ridb_facility_id, listing: f.listing}))])),
    sources, fetched_not_used: notUsed,
    collection: collection(selection),
  };
}

// ---- Collection summary -------------------------------------------------------------
// How much was collected, counted from the raw files themselves: the whole RIDB
// export, the recreation areas the sampled campgrounds belong to, and the agency pages fetched,
// live and from the Wayback Machine, with their snapshot range.
function collection(selection) {
  const D = path.join(RAW, 'ridb');
  const count = (file, each) => { readCsv(path.join(D, file), r => { each(r); return false; }); };
  let facilities = 0;
  const camp = {};
  count('Facilities_API_v1.csv', r => { facilities++; if (r.FacilityTypeDescription === 'Campground') camp[r.FacilityID] = {reservable: r.Reservable === 'true', rec: r.ParentRecAreaID}; });
  const sites = {}, overnight = {};
  let siteTotal = 0, overnightTotal = 0;
  count('Campsites_API_v1.csv', r => { siteTotal++; sites[r.FacilityID] = (sites[r.FacilityID] || 0) + 1; if (r.TypeOfUse === 'Overnight') { overnightTotal++; overnight[r.FacilityID] = (overnight[r.FacilityID] || 0) + 1; } });
  const orgs = {}, recs = {};
  count('Organizations_API_v1.csv', r => { orgs[r.OrgID] = r.OrgAbbrevName; });
  const areaNames = {};
  count('RecAreas_API_v1.csv', r => { recs[r.RecAreaID] = orgs[r.ParentOrgID] || null; areaNames[r.RecAreaID] = r.RecAreaName.trim(); });
  const tally = ids => ({
    campgrounds: ids.length,
    reservable: ids.filter(id => camp[id].reservable).length,
    with_campsites: ids.filter(id => sites[id]).length,
    reservable_with_overnight_sites: ids.filter(id => camp[id].reservable && overnight[id]).length,
    campsites: ids.reduce((n, id) => n + (sites[id] || 0), 0),
    overnight_campsites: ids.reduce((n, id) => n + (overnight[id] || 0), 0),
  });
  const all = Object.keys(camp);
  const regions = {};
  for (const [fixture, list] of Object.entries(selection.fixtures)) {
    const areas = [...new Set(list.map(f => camp[f.ridb].rec))];
    const agencies = {};
    for (const a of areas) agencies[recs[a]] = (agencies[recs[a]] || 0) + 1;
    regions[fixture] = {recreation_areas: areas.length, names: areas.map(a => areaNames[a]).sort(), by_agency: Object.fromEntries(Object.entries(agencies).sort()), ...tally(all.filter(id => areas.includes(camp[id].rec))),
      sampled: {campgrounds: list.length, reservable: list.filter(f => camp[f.ridb].reservable).length, with_overnight_sites: list.filter(f => overnight[f.ridb]).length}};
  }
  const headers = fs.readFileSync(path.join(RAW, 'ridb/headers.txt'), 'utf8');
  const latest = readManifest();
  const used = new Set();
  const add = v => String(v || '').split(',').map(x => x.trim()).filter(x => x.endsWith('.html')).forEach(x => used.add(x));
  for (const list of Object.values(selection.fixtures)) for (const f of list) { add(f.fee_source); add(f.season_source); }
  for (const list of Object.values(selection.alerts)) for (const a of list) add(a.source);
  add('recgov-use-our-data.html');
  const pageSummary = list => {
    const snaps = list.map(m => /web\.archive\.org\/web\/(\d{8})/.exec(m.uri)?.[1]).filter(Boolean).sort().map(d => `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`);
    const times = list.map(m => m.collected_at).sort();
    return {pages: list.length, live: list.filter(m => !/web\.archive\.org/.test(m.uri)).length, wayback: snaps.length, refused: list.filter(m => m.status !== 200).length,
      snapshots_from: snaps[0] || null, snapshots_to: snaps.at(-1) || null, fetched_from: times[0], fetched_to: times.at(-1)};
  };
  const pages = Object.values(latest);
  return {
    ridb_export: {last_modified: /^last-modified:\s*(.+)$/im.exec(headers)?.[1].trim() || null, downloaded_at: fs.readFileSync(path.join(D, 'download-finished.txt'), 'utf8').trim(),
      facilities, campgrounds: all.length, ...Object.fromEntries(Object.entries(tally(all)).slice(1)), campsites_all_types: siteTotal, overnight_campsites_all_types: overnightTotal},
    regions,
    agency_pages: {fetched: pageSummary(pages), used: pageSummary(pages.filter(m => used.has(m.file))), not_used: pageSummary(pages.filter(m => !used.has(m.file)))},
  };
}

function files() {
  const {extract: e, selection} = extract();
  const json = v => JSON.stringify(v, null, 2) + '\n';
  return {'extract.json': json({schema: 'switchback.real-extract.v1', generated_by: 'scripts/extract-real-data.cjs', ...e}), 'provenance.json': json(provenance(selection, e))};
}

if (require.main === module) {
  const check = process.argv.includes('--check');
  let drift = 0;
  for (const [rel, content] of Object.entries(files())) {
    const file = path.join(OUT, rel);
    if (check) { if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== content) { console.error('Differs: fixtures/real/' + rel); drift++; } }
    else { fs.mkdirSync(OUT, {recursive: true}); fs.writeFileSync(file, content); }
  }
  if (drift) process.exitCode = 1;
  else console.log(check ? 'Real-data extract matches a fresh run.' : 'Wrote fixtures/real/extract.json and fixtures/real/provenance.json');
}
