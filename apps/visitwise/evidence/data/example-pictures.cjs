#!/usr/bin/env node
'use strict';
// Side-by-side pictures for the real-data check's rule 12 (evidence/data/examples/<record id>.png): the CMS record
// behind a seed record on the left, the same record as Visitwise shows it on the right. Step 1 of 2, Node built-ins
// only, run from the repository root:
//
//   node apps/visitwise/evidence/data/example-pictures.cjs [--raw <raw dir>] --work <dir outside the repository> <record id>...
//
// It regenerates seed 1 in memory with tools/generate-seeds.cjs and stops unless the result equals seeds/seed-1.json
// byte for byte, so each picture shows the committed seed. For each record (a provider prv-…, a practice prac-… or a
// location loc-…) it finds the CMS rows behind it: the de-identified rows of providers.deid.jsonl that the generator
// chose, and, by their row, group and location keys, the rows of cms/parsed.jsonl. It writes two files to <work>:
//   <id>.html  the CMS side. Every committed file is public, so it shows only what the Visitwise page shows of the
//              record: the specialty (in CMS's words where Visitwise's specialty stands for one CMS specialty, else
//              Visitwise's name for it), the credential class, gender, the graduation band Visitwise shows (no row
//              when it shows none), telehealth, state, ZIP, the city Visitwise names for the ZIP, and the group size
//              as its band. Each identifying field (name, NPI, PAC and enrollment IDs, medical school, group or
//              facility name, street, suite, phone) is a black box labeled "redacted" whether or not CMS has a value,
//              since a blank field is itself a CMS fact. Its value is never written, so the picture cannot show it.
//              tools/generate-seeds.cjs --check runs this script on every CMS-derived provider and location and
//              fails on any other value.
//   <id>.json  the Visitwise page and sections to shoot (fit: shot at the width of its text, not of its column),
//              and the caption: which facts match. A shown fact that does not match the CMS row is reported on
//              stderr and the script exits 1; the caption then names only the facts that match.
// Step 2, example-pictures.py, shoots the Visitwise side on a seed-1 Host and the finished picture.
// <raw dir> (default ../raw next to the repository, or $VISITWISE_RAW) holds cms/parsed.jsonl and
// visitwise-work/providers.deid.jsonl, the contributor's local files. Keep <work> outside the repository.
const fs = require('node:fs');
const path = require('node:path');
const readline = require('node:readline');

const APP = path.join(__dirname, '..', '..');
const G = require(path.join(APP, 'tools', 'generate-seeds.cjs'));

function usage(msg) {
  if (msg) console.error(msg);
  console.error('usage: example-pictures.cjs [--raw <raw dir>] --work <dir> <record id>...');
  process.exit(2);
}

const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
const dash = band => String(band).replace('-', '–');
// An identifying field is always a black box: whether CMS has a value is not shown either, and the value is never read.
const REDACTED = '<span class="redacted">redacted</span>';
const table = (title, rows) => `<table><caption>${esc(title)}</caption>${rows.map(([k, v]) =>
  `<tr><th>${esc(k)}</th><td>${v}</td></tr>`).join('')}</table>`;
const yesNo = b => (b === true ? 'yes' : 'no');

async function parsedRows(file, rowKeys, groupKeys, locKeys) {
  const providers = new Map(), practices = new Map(), locations = new Map();
  const rl = readline.createInterface({input: fs.createReadStream(file, 'utf8'), crlfDelay: Infinity});
  for await (const line of rl) {
    if (!line) continue;
    const rec = JSON.parse(line);
    if (rec.kind === 'providers' && rowKeys.has(rec.fields.row_key)) providers.set(rec.fields.row_key, rec);
    else if (rec.kind === 'practices' && groupKeys.has(rec.fields.group_key)) practices.set(rec.fields.group_key, rec);
    else if (rec.kind === 'locations' && locKeys.has(rec.fields.location_key)) locations.set(rec.fields.location_key, rec);
  }
  return {providers, practices, locations};
}

function page({id, title, source, left, path: route, caption}) {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>${esc(id)}</title><style>
*{box-sizing:border-box}body{margin:0;background:#fff;font:14px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#1d2a2e}
.sheet{width:1400px;padding:24px 28px 18px}
h1{font-size:20px;margin:0 0 4px}.cap{margin:0 0 16px;font-size:14.5px}
.cols{display:grid;grid-template-columns:540px 1fr;gap:28px;align-items:start}
h2{font-size:15px;margin:0 0 2px}.src{margin:0 0 10px;color:#5b6b70;font-size:12.5px}
table{width:100%;border-collapse:collapse;margin:0 0 14px;font-size:13.5px}
caption{text-align:left;font-weight:600;padding:0 0 4px;font-size:13.5px}
th{width:44%;text-align:left;font-weight:500;color:#41545a;padding:5px 8px;border-top:1px solid #e3e8e9;vertical-align:top}
td{padding:5px 8px;border-top:1px solid #e3e8e9}
.redacted{display:inline-block;background:#000;color:#fff;font-size:11.5px;letter-spacing:.04em;padding:1px 10px;border-radius:2px}
.right img{display:block;max-width:100%;border:1px solid #e3e8e9;border-radius:6px;margin:0 0 10px}
.foot{margin-top:8px;color:#5b6b70;font-size:12.5px}
</style></head><body><div class="sheet">
<h1>${esc(title)}</h1><p class="cap">${esc(caption)}</p>
<div class="cols"><section class="left"><h2>CMS source</h2><p class="src">${esc(source)}</p>${left}</section>
<section class="right"><h2>Visitwise, seed 1</h2><p class="src">${esc(route)} on a seed-1 Host</p><div id="shots"></div></section></div>
<p class="foot">Black boxes are fields withheld from this picture: name, NPI, PAC and enrollment IDs, medical school, group or
facility name, street, suite and phone. Each is a black box whether or not CMS has a value, and no value was written into it.
The other fields hold only what the Visitwise page shows: the specialty (in CMS's words where Visitwise's specialty stands for
one CMS specialty, otherwise Visitwise's name for it), the credential class, the graduation years as the band the page shows
(no row when it shows none), the city Visitwise names for the ZIP, and the group size as its band.</p>
</div></body></html>
`;
}

async function main() {
  const argv = process.argv.slice(2), ids = [];
  let rawArg = null, work = null;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--raw') rawArg = argv[++i];
    else if (argv[i] === '--work') work = argv[++i];
    else if (/^(prv|prac|loc)-[\w-]+$/.test(argv[i])) ids.push(argv[i]);
    else usage('unknown argument ' + argv[i]);
  }
  if (!work || !ids.length) usage();
  work = path.resolve(work);
  if (work.startsWith(path.resolve(APP, '..', '..') + path.sep)) usage('--work must be outside the repository');
  const rawDir = path.resolve(rawArg || process.env.VISITWISE_RAW || path.join(APP, '..', '..', '..', 'raw'));
  const pkg = G.loadPackage(), raw = G.loadRaw(rawDir);
  if (!raw) usage('raw files not found in ' + rawDir);
  const out = G.generate(pkg, raw, G.loadScanners(raw, pkg));
  const seedText = fs.readFileSync(path.join(APP, 'seeds', 'seed-1.json'), 'utf8');
  if (JSON.stringify(out.data) !== seedText) { console.error('the generator does not reproduce seeds/seed-1.json: regenerate the seed first'); process.exit(1); }
  const seed = out.data, cat = out.ctx.cat, cityOf = out.ctx.cityOf;
  // The generator's key of each of a provider's CMS addresses: its practice key, then the CMS location key, or, in a
  // composite practice (single providers of several CMS groups), the ZIP and city with a count for a second address.
  const addrKeys = u => { const seen = new Map(); return u.option.locs.map(r => {
    if (!u.composite) return u.practiceKey + '|' + r.location_key;
    const k = r.zip + '|' + cityOf(r), n = seen.get(k) || 0; seen.set(k, n + 1); return u.practiceKey + '|' + k + '#' + n; }); };
  const specLabel = new Map(pkg.specialties.map(s => [s.id, s.label]));
  const seedLoc = new Map(seed.locations.map(l => [l.id, l]));
  const seedProv = new Map(seed.providers.map(p => [p.id, p]));
  const seedPrac = new Map(seed.practices.map(p => [p.id, p]));

  // The CMS rows each record needs.
  const plan = [];
  const rowKeys = new Set(), groupKeys = new Set(), locKeys = new Set();
  for (const id of ids) {
    if (id.startsWith('prv-')) {
      const p = cat.providers.find(x => x.id === id);
      if (!p) usage('no provider ' + id + ' in seed 1');
      if (p.synthetic) usage(id + ' is invented: it has no CMS row');
      for (const r of p.unit.option.locs) rowKeys.add(r.row_key);
      if (p.unit.group) groupKeys.add(p.unit.group);
      plan.push({id, kind: 'provider', p});
    } else if (id.startsWith('loc-')) {
      const l = cat.locations.find(x => x.id === id);
      if (!l) usage('no location ' + id + ' in seed 1');
      if (l.synthetic) usage(id + ' is invented: it has no CMS address');
      // The generator keys a location by its practice and address (addrKeys), in its practice's order.
      const pr = l.practice, lk = pr.locKeys[cat.locations.filter(x => x.practice === pr).indexOf(l)];
      const members = cat.providers.filter(x => x.location_ids.includes(id));
      const rows = members.map(x => x.unit.option.locs[addrKeys(x.unit).indexOf(lk)]);
      if (!members.length || rows.some(r => !r)) usage('no CMS row behind ' + id);
      for (const r of rows) { rowKeys.add(r.row_key); locKeys.add(r.location_key); }
      for (const x of members) if (x.unit.group) groupKeys.add(x.unit.group);
      plan.push({id, kind: 'location', l, pr, members, rows});
    } else {
      const pr = cat.practices.find(x => x.id === id);
      if (!pr) usage('no practice ' + id + ' in seed 1');
      if (pr.synthetic) usage(id + ' is invented: it has no CMS group');
      for (const u of pr.units) for (const r of u.option.locs) rowKeys.add(r.row_key);
      if (pr.group) groupKeys.add(pr.group);
      for (const u of pr.units) if (u.group) groupKeys.add(u.group);
      plan.push({id, kind: 'practice', pr});
    }
  }
  const parsed = await parsedRows(raw.parsedFile, rowKeys, groupKeys, locKeys);
  const need = (map, k, what) => { const v = map.get(k); if (!v) { console.error('no ' + what + ' in cms/parsed.jsonl for a chosen row'); process.exit(1); } return v.fields; };
  const release = 'CMS National Downloadable File, ' + G.CMS_SOURCE.replace(/^cms-ndf-/, 'release ') +
    ' (cms/parsed.jsonl and visitwise-work/providers.deid.jsonl, local and not committed)';
  fs.mkdirSync(work, {recursive: true});

  // What the CMS side may show of a clinician: only what the Visitwise page shows of them (see the header).
  const specById = new Map(pkg.specialties.map(s => [s.id, s]));
  const specText = (f, prov) => {
    const sp = specById.get(prov.primary_specialty_id);
    return sp.cms_pri_spec.length === 1 && f.pri_spec === sp.cms_pri_spec[0] ? esc(f.pri_spec) : esc(sp.label);
  };
  // A psychologist's PhD or PsyD is drawn by Visitwise (CMS gives only the specialty), so that credential class (PSYCH)
  // gets no row of its own: the specialty row says it.
  const credClassOf = c => (c === 'PhD' || c === 'PsyD' ? 'PSYCH' : c);
  const credRow = prov => (credClassOf(prov.credential) === prov.credential ? [['Credential class', esc(prov.credential)]] : []);
  const credOk = (prov, f) => G.credClass(prov.primary_specialty_id, f.credential, f.pri_spec) === credClassOf(prov.credential);
  const groupRows = g => g ? [['Group or facility name', REDACTED], ['Group PAC ID', REDACTED],
    ['Group size (band)', esc(dash(G.sizeBand(g.group_size)))]] : [['Group', 'none: one clinician who bills alone'], ['Group size (band)', '1']];
  // A CMS row's graduation band lies in the band the page shows: the same five years, or the decade that holds them.
  const bandIn = (cms, shownBand) => Boolean(cms && shownBand) && (cms === shownBand || shownBand === cms.slice(0, 3) + '0-' + cms.slice(0, 3) + '9');
  const sameCity = (a, b) => String(a).toLowerCase() === String(b).toLowerCase();

  for (const item of plan) {
    let left = '', caption, route, shots, title;
    const m = [], d = [];
    // A fact that matches goes into the caption; one that does not is reported on stderr (and the script exits 1).
    const check = (ok, yes, no) => (ok ? m : d).push(ok ? yes : no);
    if (item.kind === 'provider') {
      const {p, id} = item, s = seedProv.get(id), pracSeed = seedPrac.get(s.practice_id);
      const rows = p.unit.option.locs.map(r => need(parsed.providers, r.row_key, 'clinician row'));
      const f = rows[0];
      left += table('Clinician', [
        ['Name', REDACTED], ['NPI', REDACTED], ['Individual PAC ID', REDACTED], ['Enrollment IDs', REDACTED],
        ['Primary specialty', specText(f, s)], ...credRow(s), ['Gender', esc(f.gender)],
        ...(s.grad_year_band ? [['Graduation (the band Visitwise shows)', esc(dash(s.grad_year_band))]] : []),
        ['Medical school', REDACTED], ['Telehealth', yesNo(f.telehealth)]]);
      left += table('Group', p.unit.group ? [['Group or facility name', REDACTED], ['Group PAC ID', REDACTED],
        ['Group size (band)', esc(dash(G.sizeBand(f.group_size)))]] : [['Group', 'none: bills alone'], ['Group size (band)', '1']]);
      // The city of each address is the one the generator keys it by, which the page shows.
      p.unit.option.locs.forEach((r, i, all) => { left += table('Address' + (all.length > 1 ? ' ' + (i + 1) : ''), [
        ['Street', REDACTED], ['City', esc(cityOf(r))], ['ZIP', esc(rows[i].zip)], ['Phone', REDACTED]]); });
      check(f.primary_specialty_id === s.primary_specialty_id, 'specialty (' + specLabel.get(s.primary_specialty_id) + ')', 'specialty');
      check(credOk(s, f), credClassOf(s.credential) === s.credential ? 'credential class ' + s.credential
        : 'credential class (a psychologist; Visitwise shows ' + s.credential + ')', 'credential class');
      check(f.gender === s.gender || f.gender === s.gender[0].toUpperCase(), 'gender', 'gender');
      if (s.grad_year_band) check(bandIn(f.grad_year_band, s.grad_year_band), 'graduation band ' + dash(s.grad_year_band), 'graduation band');
      check(f.telehealth === s.telehealth, 'telehealth (' + yesNo(s.telehealth) + ')', 'telehealth');
      // The caption names ZIPs and cities in the page's order of addresses.
      const zipsC = [...new Set(rows.map(r => r.zip))], zipsS = [...new Set(s.location_ids.map(l => seedLoc.get(l).zip))];
      check(zipsC.sort().join() === [...zipsS].sort().join(), 'ZIP ' + zipsS.join(', '), 'ZIP');
      const citiesS = [...new Set(s.location_ids.map(l => seedLoc.get(l).city))];
      check(p.unit.option.locs.every(r => citiesS.some(c => sameCity(c, cityOf(r)))), 'city ' + citiesS.join(', '), 'city');
      check(G.sizeBand(p.unit.group ? f.group_size : 1) === pracSeed.size_band, 'group size band ' + dash(pracSeed.size_band), 'group size band');
      caption = 'Matches: ' + m.join(', ') + '.';
      title = id + ', a provider: the CMS row behind it and its Visitwise profile';
      route = '/doctor/' + id;
      shots = [{sel: '.profile-head'}, {sel: '#highlights .highlights'}, {sel: '#about .psec-meta', fit: true}, {sel: '#locations .loc-info', fit: true}];
    } else if (item.kind === 'location') {
      // One CMS address per clinician here. In a practice built on one CMS group they are the same address; in a
      // composite practice each clinician brings the address of their own group in this ZIP and city.
      const {id, pr, members, rows} = item, s = seedLoc.get(id), pracSeed = seedPrac.get(s.practice_id);
      const keys = [...new Set(rows.map(r => r.location_key))];
      const addrs = keys.map(k => need(parsed.locations, k, 'address row'));
      const cms = rows.map(r => need(parsed.providers, r.row_key, 'clinician row'));
      const groups = members.map(x => x.unit.group ? need(parsed.practices, x.unit.group, 'group row') : null);
      addrs.forEach((f, i) => { left += table('Address' + (addrs.length > 1 ? ' ' + (i + 1) + ' of ' + addrs.length : ''), [['Street', REDACTED],
        ['Suite', REDACTED], ['City', esc(s.city)], ['State', esc(f.state)], ['ZIP', esc(f.zip)], ['Phone', REDACTED]]); });
      if (!pr.composite) left += table('Group at this address', groupRows(groups[0]));
      cms.forEach((c, i) => { const sp = seedProv.get(members[i].id);
        left += table('Clinician at this office in Visitwise ' + (i + 1) + ' of ' + cms.length, [['Name', REDACTED],
          ['NPI', REDACTED], ['Primary specialty', specText(c, sp)], ...credRow(sp)]);
        if (pr.composite) left += table('Their group', groupRows(groups[i])); });
      check(addrs.every(f => f.state === s.state), 'state ' + s.state, 'state');
      check(addrs.every(f => f.zip === s.zip), 'ZIP ' + s.zip, 'ZIP');
      check(rows.every(r => sameCity(cityOf(r), s.city)), 'city ' + s.city, 'city');
      check(members.every((x, i) => !groups[i] || (need(parsed.locations, rows[i].location_key, 'address row').group_keys || []).includes(x.unit.group)),
        members.length > 1 && pr.composite ? 'each clinician\'s group billing at their address' : 'the group billing at this address', 'group');
      check(groups.every(g => G.sizeBand(g ? g.group_size : 1) === pracSeed.size_band), (pr.composite && members.length > 1 ? 'their groups\' size band ' : 'its size band ') + dash(pracSeed.size_band), 'size band');
      const specOk = members.every((x, i) => cms[i].primary_specialty_id === seedProv.get(x.id).primary_specialty_id);
      check(specOk, 'the ' + (members.length > 1 ? members.length + ' clinicians\' specialties' : 'clinician\'s specialty') + ' (' +
        [...new Set(members.map(x => specLabel.get(seedProv.get(x.id).primary_specialty_id)))].join(', ') + ')', 'clinicians\' specialties');
      check(members.every((x, i) => credOk(seedProv.get(x.id), cms[i])),
        members.length > 1 ? 'their credential classes' : 'the credential class', 'credential class');
      caption = 'Matches: ' + m.join(', ') + '. Visitwise\'s street, suite, phone and map point are invented.' + (pr.composite
        ? ' Its practice ' + s.practice_id + ' joins single clinicians of different CMS groups of one size band, so no real group\'s roster is shown.' : '');
      title = id + ', a location: the CMS address behind it and its office in Visitwise';
      route = '/doctor/' + members[0].id + '?loc=' + id;
      shots = [{sel: '.profile-head'}, {sel: '#locations .loc-grid'}];
    } else {
      const {pr, id} = item, s = seedPrac.get(id);
      const members = pr.providers.map(x => ({cat: x, seed: seedProv.get(x.id)}));
      // A composite practice (single clinicians of several CMS groups) has no group of its own: each clinician's
      // group follows them.
      const g = pr.group ? need(parsed.practices, pr.group, 'group row') : null;
      const theirGroups = members.map(x => x.cat.unit.group ? need(parsed.practices, x.cat.unit.group, 'group row') : null);
      if (!pr.composite) left += table('Group', groupRows(g));
      // One table per CMS address of the practice, with the city the generator keys it by.
      const locRows = new Map();
      for (const u of pr.units) for (const r of u.option.locs) if (!locRows.has(r.location_key)) locRows.set(r.location_key, r);
      [...locRows.values()].forEach((r, i, all) => { left += table('Address' + (all.length > 1 ? ' ' + (i + 1) : ''), [
        ['Street', REDACTED], ['City', esc(cityOf(r))], ['ZIP', esc(need(parsed.providers, r.row_key, 'clinician row').zip)], ['Phone', REDACTED]]); });
      const firstRow = x => need(parsed.providers, x.cat.unit.option.locs[0].row_key, 'clinician row');
      members.forEach((x, i) => {
        left += table('Clinician in Visitwise ' + (i + 1) + ' of ' + members.length, [['Name', REDACTED], ['NPI', REDACTED],
          ['Primary specialty', specText(firstRow(x), x.seed)], ...credRow(x.seed)]);
        if (pr.composite) left += table('Their group', groupRows(theirGroups[i]));
      });
      check((pr.composite ? theirGroups : [g]).every(x => G.sizeBand(x ? x.group_size : 1) === s.size_band),
        (pr.composite && members.length > 1 ? 'their groups\' size band ' : 'size band ') + dash(s.size_band), 'size band');
      const zipsC = [...new Set([...locRows.values()].map(r => need(parsed.providers, r.row_key, 'clinician row').zip))],
        zipsS = [...new Set(s.location_ids.map(l => seedLoc.get(l).zip))];
      check(zipsC.sort().join() === [...zipsS].sort().join(), 'ZIP ' + zipsS.join(', '), 'ZIP');
      const citiesS = [...new Set(s.location_ids.map(l => seedLoc.get(l).city))];
      check([...locRows.values()].every(r => citiesS.some(c => sameCity(c, cityOf(r)))), 'city ' + citiesS.join(', '), 'city');
      check(members.every(x => firstRow(x).primary_specialty_id === x.seed.primary_specialty_id), 'the ' + (members.length > 1 ? members.length + ' clinicians\' specialties' : 'clinician\'s specialty') + ' (' +
        [...new Set(members.map(x => specLabel.get(x.seed.primary_specialty_id)))].join(', ') + ')', 'clinicians\' specialties');
      check(members.every(x => credOk(x.seed, firstRow(x))),
        members.length > 1 ? 'their credential classes' : 'the credential class', 'credential class');
      caption = 'Matches: ' + m.join(', ') + '.' + (pr.composite
        ? ' It joins single clinicians of different CMS groups of one size band, so no real group\'s roster is shown.' : '');
      title = id + ', a practice: the CMS group behind it and its practice section in Visitwise';
      route = '/doctor/' + members[0].seed.id;
      shots = [{sel: '.profile-head'}, {sel: '#locations .loc-info', fit: true}];
    }
    item.matches = m; item.differs = d;
    fs.writeFileSync(path.join(work, item.id + '.html'), page({id: item.id, title, source: release, left, path: route, caption}));
    fs.writeFileSync(path.join(work, item.id + '.json'), JSON.stringify({id: item.id, path: route, shots, caption}, null, 1) + '\n');
    console.log(item.id + ': ' + caption);
    if (item.differs.length) { console.error(item.id + ': does not match the CMS row on ' + item.differs.join(', ')); process.exitCode = 1; }
  }
}

main().catch(e => { console.error(e && e.stack || e); process.exit(1); });
