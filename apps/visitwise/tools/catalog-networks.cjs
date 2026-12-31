#!/usr/bin/env node
'use strict';
// Local step 4 of the v3 catalogue: which plans and networks list the pool's clinicians and practices. Writes only below
// <raw>/visitwise-v3/networks/.
//
//   node tools/catalog-networks.cjs [--raw <raw>] --government     reads files already in <raw>; no network
//   node tools/catalog-networks.cjs [--raw <raw>] --files [ids]    reads three insurers' marketplace directory files
//
// Government files (free to use; terms in data/PROVENANCE.md):
//   npd.json          CMS's National Provider Directory: the Medicare Advantage networks each practice is a member of. A
//                     practice is found by its group number (PAC) in Medicare's enrolment file, which gives the group's
//                     organisation NPIs, and only the NPIs enrolled in the city's state count. The directory lists
//                     organisations, so the link is the practice's and is never stated for a clinician by name.
//   medi-cal.jsonl    California's list of enrolled Medi-Cal fee-for-service providers, by NPI
//   ny-medicaid.jsonl New York's list of enrolled Medicaid fee-for-service providers, by NPI (its "OPRA" rows may only
//                     order or refer, and its "MCO" rows only see managed care members: neither is taken)
// Insurers' files: marketplace issuers publish their directories as machine-readable files (45 CFR 156.230(c)), and CMS
// lists the addresses. Only the three whose site has no clause against reuse are read. The others are left out: their
// terms restrict copying or reuse, their robots.txt closes the path, or the file is refused, gone or a year old
// (data/catalog-report.json names each one). One request at a time with a pause; nothing about us is sent.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const zlib = require('node:zlib');
const readline = require('node:readline');
const {spawn} = require('node:child_process');
const X = require('./catalog-extract.cjs');
const P = require('./catalog-pool.cjs');
const {METROS} = require('./metros.cjs');

const dirOf = raw => path.join(raw, 'visitwise-v3', 'networks');
const wait = ms => new Promise(r => setTimeout(r, ms));
const byKey = (a, b) => (a[0] < b[0] ? -1 : 1);

// ---- government files --------------------------------------------------------------------------------------------
const GOV = {
  enrolment: 'cms/ppef/PPEF_Enrollment_Extract_2026.09.29.csv', plans: 'npd/05-InsurancePlan.ndjson.zst', members: 'npd/08-OrganizationAffiliation.ndjson.zst', orgs: 'npd/01-Organization.ndjson.zst',
  'medi-cal': 'medicaid/ca-ffs.csv', 'ny-medicaid': 'medicaid/ny-ffs.csv'
};
const MAX_LANGUAGES = 5;                                        // a longer list is an interpreter service, not what the office speaks
async function* linesOf(file, hash) {
  const src = fs.createReadStream(file);
  if (hash) src.on('data', b => hash.update(b));
  yield* readline.createInterface({input: file.endsWith('.zst') ? src.pipe(zlib.createZstdDecompress()) : src, crlfDelay: Infinity});
}
async function readGovernment(raw) {
  const pool = P.loadPool(raw), groups = new Map(), orgs = new Map(), npis = new Set(), inputs = {}, file = k => path.join(raw, GOV[k]);
  const open = k => { const h = crypto.createHash('sha256'); return {lines: linesOf(file(k), h), done: () => { inputs[GOV[k]] = {bytes: fs.statSync(file(k)).size, sha256: h.digest('hex')}; }}; };
  for (const {people} of pool.values()) for (const p of people) { npis.add(p.npi); if (p.facility) orgs.set(p.npi, new Set(['any'])); for (const r of p.rows) if (r.pac) groups.set(r.pac, {}); }
  // PAC -> the organisation NPIs it is enrolled with, by state.
  let e = open('enrolment'), head = null;
  for await (const l of e.lines) {
    if (!head) { head = X.csvLine(l); continue; }
    const at = l.split(',', 4), g = groups.get(at[2]);
    if (!g || at[3][0] !== 'O') continue;
    const v = X.csvLine(l), st = v[head.indexOf('STATE_CD')];
    g[st] = [...new Set([...(g[st] || []), v[0]])].sort();
    orgs.set(v[0], (orgs.get(v[0]) || new Set()).add(st));
  }
  e.done();
  // Networks, by the plans that use them; then the member organisations of each.
  const nets = new Map(), owners = new Map();
  e = open('plans');
  for await (const l of e.lines) {
    const p = JSON.parse(l);
    for (const n of p.network || []) { const id = n.reference.split('/')[1], owner = p.ownedBy.reference.split('/')[1]; owners.set(owner, null); if (!nets.has(id)) nets.set(id, {name: null, members: 0, plans: []}); nets.get(id).plans.push({name: p.name, contract: ((p.identifier || [])[1] || {}).value || null, owner, status: p.status, from: (p.period || {}).start ? p.period.start.slice(0, 10) : null, to: (p.period || {}).end ? p.period.end.slice(0, 10) : null}); }
  }
  e.done();
  const member = new Map();
  e = open('members');
  for await (const l of e.lines) {
    const a = /"organization": \{"reference": "Organization\/([^"]+)"/.exec(l), b = /"participatingOrganization": \{"reference": "Organization\/(\d{10})"/.exec(l);
    if (!a || !b || !nets.has(a[1]) || !/"active": true/.test(l)) continue;
    nets.get(a[1]).members++;
    if (orgs.has(b[1])) member.set(b[1], (member.get(b[1]) || new Set()).add(a[1]));
  }
  e.done();
  e = open('orgs');
  for await (const l of e.lines) {
    const id = (/"id": "([^"]+)"/.exec(l) || [])[1];
    if (nets.has(id)) nets.get(id).name = JSON.parse(l).name;
    if (owners.has(id)) owners.set(id, JSON.parse(l).name);
  }
  e.done();
  for (const n of nets.values()) for (const p of n.plans) p.owner = owners.get(p.owner);
  const linked = [...groups].map(([pac, st]) => [pac, Object.fromEntries(Object.entries(st).map(([s, list]) => [s, [...new Set(list.flatMap(n => [...(member.get(n) || [])]))].sort()]).filter(x => x[1].length).sort(byKey))]).filter(x => Object.keys(x[1]).length).sort(byKey);
  const sites = [...orgs].filter(([n, s]) => s.has('any') && member.has(n)).map(([n]) => [n, [...member.get(n)].sort()]).sort(byKey);
  fs.writeFileSync(path.join(dirOf(raw), 'npd.json'), JSON.stringify({networks: Object.fromEntries([...nets].sort(byKey)), groups: Object.fromEntries(linked), sites: Object.fromEntries(sites)}) + '\n');
  console.log('npd: ' + groups.size + ' groups in the pool, ' + linked.length + ' in a network; ' + sites.length + ' facilities; ' + nets.size + ' networks');
  // The Medicaid lists.
  for (const [id, col, take] of [['medi-cal', 'NPI', r => [r.NPI_Type === 'Type 1' && r.Threshold_Languages ? r.Threshold_Languages.split(',').map(s => s.trim()).filter(Boolean) : []]], ['ny-medicaid', 'npi', r => (r.medicaid_type === 'FFS' ? [[]] : null)]]) {
    const found = new Map(), f = open(id);
    let h = null;
    for await (const l of f.lines) {
      const v = X.csvLine(l.replace(/^\ufeff/, ''));
      if (!h) { h = v; continue; }
      if (!npis.has(v[h.indexOf(col)])) continue;
      const got = take(Object.fromEntries(h.map((k, i) => [k, v[i]])));
      if (!got) continue;
      const n = v[h.indexOf(col)], set = found.get(n) || new Set();
      if (got[0].length <= MAX_LANGUAGES) for (const x of got[0]) set.add(x);
      found.set(n, set);
    }
    f.done();
    fs.writeFileSync(path.join(dirOf(raw), id + '.jsonl'), [...found].sort(byKey).map(([npi, s]) => JSON.stringify({npi, langs: s.size <= MAX_LANGUAGES ? [...s].sort() : []})).join('\n') + '\n');
    console.log(id + ': ' + found.size + ' of the pool, ' + [...found.values()].filter(s => s.size).length + ' with languages');
  }
  fs.writeFileSync(path.join(dirOf(raw), 'government.meta.json'), JSON.stringify({inputs}, null, 1) + '\n');
}

// ---- insurers' files ---------------------------------------------------------------------------------------------
// id: [index file, provider files to read]
const FILES = {
  'community-first': ['https://exchange.communityfirsthealthplans.com/cms-data-index.json', /./],
  christus: ['https://chppayment.christushealth.org/workfiles/json/index.json', /HSP_PROVIDER/],
  'emi-health': ['https://emihealth.com/Services/providerdata/cms-data-index.json', /providerdata(AZ|TX|IL|PA)\.json/]
};
function curl(url) {
  const child = spawn('curl', ['-sS', '-L', '--compressed', '--fail', '-m', '1800', url], {stdio: ['ignore', 'pipe', 'inherit']});
  child.done = new Promise((resolve, reject) => child.on('close', c => (c ? reject(new Error('curl exit ' + c + ' for ' + url)) : resolve())));
  return child;
}
async function text(url) { const c = curl(url), parts = []; for await (const b of c.stdout) parts.push(b); await c.done; return Buffer.concat(parts).toString('utf8'); }

// The objects of a JSON array, one Buffer each, from a stream of any formatting.
async function* objects(stream, onBytes) {
  let buf = Buffer.alloc(0), i = 0, depth = 0, start = -1, str = false;
  for await (const chunk of stream) {
    onBytes(chunk);
    if (start >= 0) { buf = Buffer.concat([buf.subarray(start), chunk]); i -= start; start = 0; } else { buf = chunk; i = 0; }
    for (; i < buf.length; i++) {
      const c = buf[i];
      if (str) { if (c === 92) i++; else if (c === 34) str = false; continue; }
      if (c === 34) { if (depth) str = true; } else if (c === 123) { if (depth++ === 0) start = i; } else if (c === 125 && --depth === 0) { yield buf.subarray(start, i + 1); start = -1; }
    }
  }
}
const NPI = /"npi"\s*:\s*"?(\d{10})/;
async function readFiles(raw, id, want) {
  const [index, keep] = FILES[id], ix = JSON.parse(await text(index)), urls = ix.provider_urls.filter(u => keep.test(u)), found = new Map(), meta = {source: id, index, read_on: new Date().toISOString().slice(0, 10), plan_urls: ix.plan_urls, files: []}, plans = [];
  for (const u of ix.plan_urls.slice(0, 9)) { plans.push(...JSON.parse(await text(u))); await wait(1000); }
  fs.writeFileSync(path.join(dirOf(raw), id + '.plans.json'), JSON.stringify(plans.map(p => ({plan_id: p.plan_id, name: p.marketing_name, years: p.years || null, tiers: [].concat(p.network || []).map(n => n.network_tier)}))) + '\n');
  for (const url of urls) {
    const h = crypto.createHash('sha256'), child = curl(url.replace(/^http:/, 'https:'));
    let bytes = 0, seen = 0, hit = 0;
    for await (const o of objects(child.stdout, b => { bytes += b.length; h.update(b); })) {
      seen++;
      const m = NPI.exec(o.toString('latin1'));
      if (!m || !want.has(m[1])) continue;
      hit++;
      const r = JSON.parse(o.toString('utf8')), e = found.get(m[1]) || {npi: m[1], nets: {}, langs: new Set(), yes: false, no: false};
      found.set(m[1], e);
      for (const p of [].concat(r.plans || [])) { const k = String(p.plan_id).slice(0, 14) + '|' + (p.network_tier || ''); e.nets[k] = [...new Set([...(e.nets[k] || []), ...[].concat(p.years || [])])].sort(); }
      for (const l of [].concat(r.languages || [])) for (const x of String(l).split(/[,;|]/)) if (x.trim()) e.langs.add(x.trim());
      if (r.accepting === 'accepting') e.yes = true; else if (/not accepting/i.test(r.accepting || '')) e.no = true;
    }
    await child.done;
    meta.files.push({url, bytes, sha256: h.digest('hex'), records: seen, of_pool: hit});
    console.log(id + ' ' + url.split('/').pop() + ': ' + (bytes / 1e6).toFixed(0) + ' MB, ' + seen + ' records, ' + hit + ' of the pool');
    await wait(1000);
  }
  const list = [...found.values()].sort((a, b) => (a.npi < b.npi ? -1 : 1)).map(e => JSON.stringify({npi: e.npi, nets: Object.fromEntries(Object.entries(e.nets).sort(byKey)), langs: [...e.langs].sort(), accepting: e.yes ? true : e.no ? false : null}));
  fs.writeFileSync(path.join(dirOf(raw), id + '.jsonl'), list.join('\n') + '\n');
  fs.writeFileSync(path.join(dirOf(raw), id + '.meta.json'), JSON.stringify({...meta, clinicians: list.length}, null, 1) + '\n');
  console.log(id + ': ' + list.length + ' of the pool\'s clinicians');
}

async function main(argv = process.argv.slice(2)) {
  const after = k => { const i = argv.indexOf(k), v = argv[i + 1]; return i < 0 || !v || v.startsWith('--') ? null : v; }, raw = path.resolve(after('--raw') || X.DEFAULT_RAW);
  fs.mkdirSync(dirOf(raw), {recursive: true});
  if (argv.includes('--government')) await readGovernment(raw);
  if (argv.includes('--files')) {
    const want = new Set(), states = ['TX', 'AZ', 'IL', 'PA'], pool = P.loadPool(raw);
    for (const m of METROS) if (states.includes(m.state)) for (const p of pool.get(m.id).people) want.add(p.npi);
    for (const id of after('--files') ? after('--files').split(',') : Object.keys(FILES)) await readFiles(raw, id, want);
  }
}
module.exports = {FILES, GOV, dirOf};
if (require.main === module) main().catch(e => { console.error(e.stack); process.exit(1); });
