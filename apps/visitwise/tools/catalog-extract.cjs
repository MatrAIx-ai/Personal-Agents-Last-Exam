#!/usr/bin/env node
'use strict';
// Local step 1 of the v3 catalogue: every clinician and care site the open files list in the ten cities.
//
//   node tools/catalog-extract.cjs [--raw <raw>]
//   node tools/catalog-extract.cjs [--raw <raw>] --names      only facility-names.jsonl, from the pool already written
//
// Reads (never writes) the raw files below and writes, outside the repository,
//   <raw>/visitwise-v3/pool/cms-<metro>.jsonl    one line per clinician of the CMS Doctors and Clinicians file with an
//                                                office in the city: the published fields and every city office row
//   <raw>/visitwise-v3/pool/nppes-<metro>.jsonl  one line per NPPES record (person or care site) whose practice
//                                                location is in the city and whose taxonomy tools/taxonomy-map.cjs maps
//   <raw>/visitwise-v3/pool/facility-names.jsonl  the names those care sites do business under (NPPES other-name file)
//   <raw>/visitwise-v3/pool/nppes-join.jsonl     the NPPES taxonomy, credential and enumeration date of the CMS clinicians
//   <raw>/visitwise-v3/pool/affiliations.jsonl   their hospital CCNs from the CMS facility affiliation file
//   <raw>/visitwise-v3/pool/sites-<metro>.jsonl  who is at each street address of the city: every person and organisation of
//                                                NPPES, whatever the taxonomy, and every CMS clinician and group
//   <raw>/visitwise-v3/pool/directory.jsonl      for each person above, the addresses CMS's National Provider Directory
//                                                publishes; it withholds those marked as residential. Also its flags for
//                                                the HHS exclusion list and for inactive records
//   <raw>/visitwise-v3/pool/inputs.json          the inputs with sizes and SHA-256, and the pool counts
//
// "In the city" here is by ZIP: the first five digits are a ZCTA with more than half of its land in the city's Census
// place (2020 ZCTA-to-place relationship file). The catalogue itself keeps an office only when its map point lies
// inside the city's boundary (tools/build-catalog.cjs). Node built-ins and the system's unzip (the NPPES archive is
// zip64) only; no network.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const zlib = require('node:zlib');
const {spawn} = require('node:child_process');
const {METROS} = require('./metros.cjs');
const {TAXONOMY, FACILITY_CODES} = require('./taxonomy-map.cjs');
const T = require('./catalog-text.cjs');

const DEFAULT_RAW = path.join(__dirname, '..', '..', '..', '..', 'raw');
const INPUTS = {
  cms: 'cms/2026-12-04/DAC_NationalDownloadableFile.csv',
  affiliations: 'cms/facilities/Facility_Affiliation.csv',
  hospitals: 'cms/facilities/Hospital_General_Information_2.csv',
  nppes: 'nppes/2026-12-14/NPPES_V2.zip',
  directory: 'npd/06-Practitioner.ndjson.zst',
  relPlace: 'census/rel2020-zcta520-place20/tab20_zcta520_place20_natl.txt'
};
const NPPES_MEMBER = 'npidata_pfile_20050523-20261213.csv', OTHER_NAMES = 'othername_pfile_20050523-20261213.csv';

// One CSV line to its fields (quotes doubled inside a quoted field). The files have no line breaks inside fields.
function csvLine(line) {
  if (!line.includes('"')) return line.split(',');
  const out = [];
  let i = 0;
  while (i <= line.length) {
    if (line[i] === '"') {
      let s = '', j = i + 1;
      for (;;) { const k = line.indexOf('"', j); if (k < 0) { s += line.slice(j); j = line.length; break; } s += line.slice(j, k); if (line[k + 1] === '"') { s += '"'; j = k + 2; } else { j = k + 1; break; } }
      out.push(s); i = j + 1;
      if (j >= line.length) break;
    } else { const k = line.indexOf(',', i); if (k < 0) { out.push(line.slice(i)); break; } out.push(line.slice(i, k)); i = k + 1; }
  }
  return out;
}
// Lines of a byte stream, decoded per chunk; `onLine` may be called with a trailing carriage return removed.
async function eachLine(stream, onLine) {
  const dec = new TextDecoder('utf-8');
  let rest = '';
  for await (const chunk of stream) {
    const s = rest + dec.decode(chunk, {stream: true});
    let a = 0, b;
    while ((b = s.indexOf('\n', a)) >= 0) { onLine(s.charCodeAt(b - 1) === 13 ? s.slice(a, b - 1) : s.slice(a, b)); a = b + 1; }
    rest = s.slice(a);
  }
  if (rest) onLine(rest);
}
const sha256Of = file => new Promise((resolve, reject) => { const h = crypto.createHash('sha256'); fs.createReadStream(file, {highWaterMark: 1 << 22}).on('data', d => h.update(d)).on('end', () => resolve(h.digest('hex'))).on('error', reject); });

// ZIP -> metro id, from the ZCTA-to-place relationship file (more than half of the ZCTA's land in the city).
function cityZips(raw) {
  const byPlace = new Map(METROS.map(m => [m.place, m.id])), of = new Map();
  const lines = fs.readFileSync(path.join(raw, INPUTS.relPlace), 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/);
  const head = lines[0].split('|'), ix = k => head.indexOf(k), z = ix('GEOID_ZCTA5_20'), p = ix('GEOID_PLACE_20'), t = ix('AREALAND_ZCTA5_20'), a = ix('AREALAND_PART');
  for (const l of lines.slice(1)) {
    const v = l.split('|'), id = byPlace.get(v[p]);
    if (id && v[z] && Number(v[t]) > 0 && Number(v[a]) / Number(v[t]) > 0.5) of.set(v[z], id);
  }
  return of;
}

async function readCms(raw, zips) {
  const pools = new Map(METROS.map(m => [m.id, new Map()]));
  let head = null, ix, rows = 0;
  await eachLine(fs.createReadStream(path.join(raw, INPUTS.cms), {highWaterMark: 1 << 22}), line => {
    if (!head) { head = csvLine(line.replace(/^\uFEFF/, '')); ix = Object.fromEntries(head.map((h, i) => [h.trim(), i])); return; }
    rows++;
    // Cheap test first: the ZIP field is followed by the phone; split only rows that can match.
    const v = csvLine(line), zip = (v[ix['ZIP Code']] || '').slice(0, 5), metro = zips.get(zip);
    if (!metro) return;
    const f = k => (v[ix[k]] || '').trim();
    const pool = pools.get(metro), npi = f('NPI');
    let c = pool.get(npi);
    if (!c) pool.set(npi, c = {npi, last: f('Provider Last Name'), first: f('Provider First Name'), middle: f('Provider Middle Name'), suffix: f('suff'), gender: f('gndr'), cred: f('Cred'),
      school: f('Med_sch'), grad: f('Grd_yr'), spec: f('pri_spec'), sec: [1, 2, 3, 4].map(i => f('sec_spec_' + i)).filter(Boolean), telehealth: false, assign: f('ind_assgn'), rows: []});
    if (f('Telehlth') === 'Y') c.telehealth = true;
    const r = {org: f('Facility Name'), pac: f('org_pac_id'), size: Number(f('num_org_mem')) || null, a1: f('adr_ln_1'), a2: f('adr_ln_2'), city: f('City/Town'), state: f('State'), zip, phone: f('Telephone Number'), group_assign: f('grp_assgn'), adrs: f('adrs_id')};
    const key = r.pac + '|' + r.adrs + '|' + r.a2;
    if (!c.rows.some(x => x.pac + '|' + x.adrs + '|' + x.a2 === key)) c.rows.push(r);
  });
  return {pools, rows};
}

async function readNppes(raw, zips, cmsNpis, sites) {
  const pools = new Map(METROS.map(m => [m.id, []])), join = [];
  let rows = 0, active = 0;
  const child = spawn('unzip', ['-p', path.join(raw, INPUTS.nppes), NPPES_MEMBER], {stdio: ['ignore', 'pipe', 'inherit']});
  const done = new Promise((resolve, reject) => child.on('close', code => (code ? reject(new Error('unzip exit ' + code)) : resolve())));
  let head = null;
  await eachLine(child.stdout, line => {
    if (!head) {
      head = line.slice(1, -1).split('","');
      const want = {0: 'NPI', 1: 'Entity Type Code', 4: 'Provider Organization Name (Legal Business Name)', 5: 'Provider Last Name (Legal Name)', 10: 'Provider Credential Text', 11: 'Provider Other Organization Name', 28: 'Provider First Line Business Practice Location Address',
        32: 'Provider Business Practice Location Address Postal Code', 34: 'Provider Business Practice Location Address Telephone Number', 36: 'Provider Enumeration Date', 39: 'NPI Deactivation Date', 41: 'Provider Sex Code', 47: 'Healthcare Provider Taxonomy Code_1', 50: 'Healthcare Provider Primary Taxonomy Switch_1'};
      for (const [i, name] of Object.entries(want)) if (head[i] !== name) throw new Error('NPPES column ' + i + ' is ' + head[i]);
      return;
    }
    rows++;
    const v = line.slice(1, -1).split('","', 47);
    if (v[39] && !v[40]) return;                              // deactivated and not reactivated
    const npi = v[0], metro = zips.get((v[32] || '').slice(0, 5)), inCms = cmsNpis.has(npi);
    if (!metro && !inCms) return;
    active++;
    const all = line.slice(1, -1).split('","', 107), tax = [];                 // 42: the authorized official's last name
    for (let i = 47; i < 107; i += 4) if (all[i]) tax.push({code: all[i], state: all[i + 2] || null, primary: all[i + 3] === 'Y'});
    tax.sort((a, b) => Number(b.primary) - Number(a.primary));
    // Kept as JSON text: a slice of the line would hold the whole input chunk in memory.
    if (inCms) join.push(JSON.stringify({npi, cred: v[10], since: v[36], tax: tax.map(t => t.code), updated: v[37]}));
    if (!metro) return;
    const person = v[1] === '1';
    siteAt(sites, metro, v[28], v[32], person ? {p: npi} : {o: T.collapse(v[4]), by: T.collapse(all[42]).toUpperCase()});
    if (person ? !(tax[0] && TAXONOMY[tax[0].code]) : !tax.some(t => FACILITY_CODES.has(t.code))) return;
    pools.get(metro).push(JSON.stringify({npi, type: Number(v[1]), org: v[4], other: v[11], last: v[5], first: v[6], middle: v[7], suffix: v[9], cred: v[10], gender: v[41], since: v[36], updated: v[37],
      a1: v[28], a2: v[29], city: v[30], state: v[31], zip: v[32].slice(0, 5), phone: v[34], tax: tax.map(t => t.code), lic: tax[0] ? tax[0].state : null}));
  });
  await done;
  return {pools, join, rows, active};
}

// Who is at a street address. Three people and four organisations are enough to answer "is anyone else here".
function siteAt(sites, metro, street, zip, who) {
  const k = T.geocodeStreet(street) + '|' + String(zip).slice(0, 5), of = sites.get(metro);
  let e = of.get(k);
  if (!e) of.set(k, e = {p: [], o: []});
  if (who.p) { if (e.p.length < 3 && !e.p.includes(who.p)) e.p.push(JSON.parse(JSON.stringify(who.p))); } else if (e.o.length < 4) e.o.push(JSON.parse(JSON.stringify([who.o, who.by || ''])));
}
async function readDirectory(raw, npis) {
  const out = [];
  let rows = 0;
  await eachLine(fs.createReadStream(path.join(raw, INPUTS.directory), {highWaterMark: 1 << 20}).pipe(zlib.createZstdDecompress({chunkSize: 1 << 20})), line => {
    rows++;
    const i = line.indexOf('"id": "') + 7, npi = line.slice(i, i + 10);
    if (!npis.has(npi)) return;
    const r = JSON.parse(line);
    out.push(JSON.stringify({npi, at: (r.address || []).filter(a => a.use !== 'billing').map(a => [(a.line || [''])[0], (a.postalCode || '').slice(0, 5)]), ...((r.extension || []).some(x => /in-exclusion-list$/.test(x.url) && x.valueBoolean) ? {excluded: true} : {}), ...(r.active ? {} : {inactive: true})}));
  });
  return {out, rows};
}

async function readAffiliations(raw, npis) {
  const of = new Map();
  let head = null, rows = 0;
  await eachLine(fs.createReadStream(path.join(raw, INPUTS.affiliations), {highWaterMark: 1 << 22}), line => {
    const v = csvLine(line);
    if (!head) { head = v; if (v[0] !== 'NPI' || v[6] !== 'facility_type') throw new Error('affiliation header'); return; }
    rows++;
    if (v[6] !== 'Hospital' || !npis.has(v[0])) return;
    if (!of.has(v[0])) of.set(v[0], new Set());
    of.get(v[0]).add(v[7]);
  });
  return {of, rows};
}

// The names an organisation does business under. The main file says only "<UNAVAIL>" where there is one; the names are in
// the archive's second file. Types 3 (doing business as) and 5 (other name); 4 is a former legal name and is left out.
async function readOtherNames(raw, orgs) {
  const names = new Map(), child = spawn('unzip', ['-p', path.join(raw, INPUTS.nppes), OTHER_NAMES], {stdio: ['ignore', 'pipe', 'inherit']});
  const done = new Promise((resolve, reject) => child.on('close', code => (code ? reject(new Error('unzip exit ' + code)) : resolve())));
  let head = null, rows = 0;
  await eachLine(child.stdout, line => {
    const v = csvLine(line);
    if (!head) { head = v; if (v[0] !== 'NPI' || v[2] !== 'Provider Other Organization Name Type Code') throw new Error('NPPES other names header'); return; }
    rows++;
    if (orgs.has(v[0]) && (v[2] === '3' || v[2] === '5')) names.set(v[0], (names.get(v[0]) || new Set()).add(T.collapse(v[1])));
  });
  await done;
  return {names, rows};
}
async function writeOtherNames(raw, dir) {
  const orgs = new Set();
  for (const m of METROS) for (const r of readLines(path.join(dir, 'nppes-' + m.id + '.jsonl'))) if (r.type === 2) orgs.add(r.npi);
  const {names, rows} = await readOtherNames(raw, orgs);
  writeLines(path.join(dir, 'facility-names.jsonl'), [...names].map(([npi, s]) => ({npi, names: [...s].sort()})).sort((a, b) => (a.npi < b.npi ? -1 : 1)));
  return rows + ' other names, ' + names.size + ' of the pool\'s ' + orgs.size + ' organisations have one';
}

const writeLines = (file, list) => { const fd = fs.openSync(file, 'w'); for (let i = 0; i < list.length; i += 5000) fs.writeSync(fd, list.slice(i, i + 5000).map(x => (typeof x === 'string' ? x : JSON.stringify(x))).join('\n') + '\n'); fs.closeSync(fd); };
const readLines = file => fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l));

async function main(argv = process.argv.slice(2)) {
  const raw = argv.includes('--raw') ? path.resolve(argv[argv.indexOf('--raw') + 1]) : DEFAULT_RAW;
  const dir = path.join(raw, 'visitwise-v3', 'pool');
  fs.mkdirSync(dir, {recursive: true});
  if (argv.includes('--names')) { console.log(await writeOtherNames(raw, dir)); return; }
  const zips = cityZips(raw), byNpi = (a, b) => (a.npi < b.npi ? -1 : 1), t0 = Date.now(), log = s => console.log(((Date.now() - t0) / 1000).toFixed(0) + ' s  ' + s);
  const hashes = Promise.all(Object.entries(INPUTS).map(async ([k, f]) => [k, {file: f, bytes: fs.statSync(path.join(raw, f)).size, sha256: await sha256Of(path.join(raw, f))}]));
  const cms = await readCms(raw, zips), npis = new Set(), sites = new Map(METROS.map(m => [m.id, new Map()]));
  for (const [id, pool] of cms.pools) for (const c of pool.values()) for (const r of c.rows) { siteAt(sites, id, r.a1, r.zip, {p: c.npi}); if (r.org) siteAt(sites, id, r.a1, r.zip, {o: r.org}); }
  for (const [id, pool] of cms.pools) { for (const n of pool.keys()) npis.add(n); writeLines(path.join(dir, 'cms-' + id + '.jsonl'), [...pool.values()].sort(byNpi)); }
  log('CMS: ' + cms.rows + ' rows; clinicians by city ' + [...cms.pools].map(([k, p]) => k + ' ' + p.size).join(', '));
  const aff = await readAffiliations(raw, npis);
  writeLines(path.join(dir, 'affiliations.jsonl'), [...aff.of].map(([npi, s]) => ({npi, ccn: [...s].sort()})).sort(byNpi));
  log('hospital affiliations for ' + aff.of.size + ' of ' + npis.size + ' CMS clinicians');
  const np = await readNppes(raw, zips, npis, sites);
  for (const [id, m] of sites) writeLines(path.join(dir, 'sites-' + id + '.jsonl'), [...m].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([at, e]) => ({at, ...e})));
  for (const [id, list] of np.pools) writeLines(path.join(dir, 'nppes-' + id + '.jsonl'), list.sort());        // each line starts with the NPI
  writeLines(path.join(dir, 'nppes-join.jsonl'), np.join.sort());
  log('NPPES: ' + np.rows + ' records; in the cities ' + [...np.pools].map(([k, l]) => k + ' ' + l.length).join(', ') + '; joined to CMS ' + np.join.length);
  log('NPPES: ' + await writeOtherNames(raw, dir));
  const people = new Set(npis);
  for (const list of np.pools.values()) for (const l of list) people.add(l.slice(8, 18));
  const npd = await readDirectory(raw, people);
  writeLines(path.join(dir, 'directory.jsonl'), npd.out.sort());
  log('National Provider Directory: ' + npd.rows + ' practitioners, ' + npd.out.length + ' of the pool');
  const inputs = Object.fromEntries(await hashes);
  fs.writeFileSync(path.join(dir, 'inputs.json'), JSON.stringify({inputs, zips: Object.fromEntries(METROS.map(m => [m.id, [...zips].filter(([, id]) => id === m.id).map(([z]) => z).sort()])),
    rows: {cms: cms.rows, affiliations: aff.rows, nppes: np.rows, directory: npd.rows},
    pool: Object.fromEntries(METROS.map(m => [m.id, {cms: cms.pools.get(m.id).size, nppes: np.pools.get(m.id).length}]))}, null, 1) + '\n');
  log('done');
}
module.exports = {INPUTS, DEFAULT_RAW, csvLine, eachLine, readLines, cityZips, sha256Of};
if (require.main === module) main().catch(e => { console.error(e.stack); process.exit(1); });
