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
//   <id>.html  the CMS side. It holds only the facts Visitwise keeps (specialty, credential, gender, graduation band,
//              telehealth, state, ZIP and city, group size as a band). Each identifying field (name, NPI, PAC and
//              enrollment IDs, medical school, group or facility name, street, suite, phone) is a black box labeled
//              "redacted": its value is never written, so the picture cannot show it. A field CMS leaves blank reads
//              "blank".
//   <id>.json  the Visitwise page and sections to shoot (fit: shot at the width of its text, not of its column),
//              and the caption: which facts match.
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
const REDACTED = '<span class="redacted">redacted</span>';
// An identifying field: a black box when CMS has a value, "blank" when it has none. The value itself is never used.
const hidden = v => (v === null || v === undefined || v === '' || (Array.isArray(v) && !v.length) ? '<span class="blank">blank</span>' : REDACTED);
const shown = v => (v === null || v === undefined || v === '' ? '<span class="blank">blank</span>' : esc(v));
const table = (title, rows) => `<table><caption>${esc(title)}</caption>${rows.map(([k, v]) =>
  `<tr><th>${esc(k)}</th><td>${v}</td></tr>`).join('')}</table>`;
const yesNo = b => (b === true ? 'yes' : b === false ? 'no' : 'blank');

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
.blank{color:#8a989c}
.right img{display:block;max-width:100%;border:1px solid #e3e8e9;border-radius:6px;margin:0 0 10px}
.foot{margin-top:8px;color:#5b6b70;font-size:12.5px}
</style></head><body><div class="sheet">
<h1>${esc(title)}</h1><p class="cap">${esc(caption)}</p>
<div class="cols"><section class="left"><h2>CMS source</h2><p class="src">${esc(source)}</p>${left}</section>
<section class="right"><h2>Visitwise, seed 1</h2><p class="src">${esc(route)} on a seed-1 Host</p><div id="shots"></div></section></div>
<p class="foot">Black boxes are fields withheld from this picture: name, NPI, PAC and enrollment IDs, medical school, group or
facility name, street, suite and phone. Their values were never written into it. The graduation year is shown as its five-year
band (Visitwise shows that band or, for some clinicians, the decade that holds it) and the group size as its band.</p>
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
      plan.push({id, kind: 'practice', pr});
    }
  }
  const parsed = await parsedRows(raw.parsedFile, rowKeys, groupKeys, locKeys);
  const need = (map, k, what) => { const v = map.get(k); if (!v) { console.error('no ' + what + ' in cms/parsed.jsonl for a chosen row'); process.exit(1); } return v.fields; };
  const release = 'CMS National Downloadable File, ' + G.CMS_SOURCE.replace(/^cms-ndf-/, 'release ') +
    ' (cms/parsed.jsonl and visitwise-work/providers.deid.jsonl, local and not committed)';
  fs.mkdirSync(work, {recursive: true});

  for (const item of plan) {
    let left = '', caption, route, shots, title;
    if (item.kind === 'provider') {
      const {p, id} = item, s = seedProv.get(id), pracSeed = seedPrac.get(s.practice_id);
      const rows = p.unit.option.locs.map(r => need(parsed.providers, r.row_key, 'clinician row'));
      const f = rows[0];
      left += table('Clinician', [
        ['Name', hidden(f.full_name)], ['NPI', hidden(f.npi)], ['Individual PAC ID', hidden(f.ind_pac_id)],
        ['Enrollment IDs', hidden(f.ind_enrl_ids)], ['Primary specialty', shown(f.pri_spec)],
        ['Credential', shown(f.credential)], ['Gender', shown(f.gender)],
        ['Graduation (five-year band)', f.grad_year_band ? esc(dash(f.grad_year_band)) : '<span class="blank">blank</span>'],
        ['Medical school', hidden(f.med_school)], ['Telehealth', yesNo(f.telehealth)]]);
      left += table('Group', p.unit.group ? [
        ['Group or facility name', hidden(f.practice_name)], ['Group PAC ID', hidden(f.org_pac_id)],
        ['Group size (band)', esc(dash(G.sizeBand(f.group_size)))]] : [['Group', 'none: bills alone'], ['Group size (band)', '1']]);
      rows.forEach((r, i) => { left += table('Address' + (rows.length > 1 ? ' ' + (i + 1) : ''), [
        ['Street', hidden(r.address_line_1)], ['City', shown(r.city)], ['ZIP', shown(r.zip)], ['Phone', hidden(r.phone)]]); });
      // Which facts match.
      const m = [], d = [];
      const check = (ok, yes, no) => (ok ? m : d).push(ok ? yes : no);
      check(f.primary_specialty_id === s.primary_specialty_id, 'specialty (' + specLabel.get(s.primary_specialty_id) + ')', 'specialty');
      // A credential CMS leaves blank is the one the specialty implies (a chiropractor is a DC); the caption says so.
      check(G.credClass(s.primary_specialty_id, f.credential, f.pri_spec) === s.credential,
        'credential ' + s.credential + (f.credential ? '' : ' (blank in CMS; Visitwise takes it from the specialty)'), 'credential');
      check(f.gender === s.gender, 'gender', 'gender');
      const bandOk = s.grad_year_band === f.grad_year_band || (s.grad_year_band && f.grad_year_band && s.grad_year_band === f.grad_year_band.slice(0, 3) + '0-' + f.grad_year_band.slice(0, 3) + '9');
      // Visitwise widens some five-year bands to their decade ("in the 1990s"); the caption says so, as the page does.
      const widened = bandOk && s.grad_year_band !== f.grad_year_band;
      if (s.grad_year_band) check(bandOk, widened ? 'graduation years (CMS ' + dash(f.grad_year_band) + ', inside the ' + s.grad_year_band.slice(0, 4) + 's that Visitwise shows)'
        : 'graduation band ' + dash(s.grad_year_band), 'graduation band');
      check(f.telehealth === s.telehealth, 'telehealth (' + yesNo(s.telehealth) + ')', 'telehealth');
      const zipsC = [...new Set(rows.map(r => r.zip))].sort(), zipsS = [...new Set(s.location_ids.map(l => seedLoc.get(l).zip))].sort();
      check(zipsC.join() === zipsS.join(), 'ZIP ' + zipsS.join(', '), 'ZIP');
      const citiesS = [...new Set(s.location_ids.map(l => seedLoc.get(l).city))];
      const cityOk = rows.every(r => citiesS.some(c => c.toLowerCase() === String(r.city).toLowerCase()));
      (cityOk ? m : d).push(cityOk ? 'city ' + citiesS.join(', ') : 'city (Visitwise shows the ZIP\'s mailing city, ' + citiesS.join(', ') + ')');
      check(G.sizeBand(p.unit.group ? f.group_size : 1) === pracSeed.size_band, 'group size band ' + dash(pracSeed.size_band), 'group size band');
      caption = 'Matches: ' + m.join(', ') + '.' + (d.length ? ' Differs: ' + d.join(', ') + '.' : '');
      title = id + ', a provider: the CMS row behind it and its Visitwise profile';
      route = '/doctor/' + id;
      shots = [{sel: '.profile-head'}, {sel: '#highlights .highlights'}, {sel: '#about .psec-meta', fit: true}, {sel: '#locations .loc-info', fit: true}];
      item.matches = m; item.differs = d;
    } else if (item.kind === 'location') {
      // One CMS address per clinician here. In a practice built on one CMS group they are the same address; in a
      // composite practice each clinician brings the address of their own group in this ZIP and city.
      const {id, pr, members, rows} = item, s = seedLoc.get(id), pracSeed = seedPrac.get(s.practice_id);
      const keys = [...new Set(rows.map(r => r.location_key))];
      const addrs = keys.map(k => need(parsed.locations, k, 'address row'));
      const cms = rows.map(r => need(parsed.providers, r.row_key, 'clinician row'));
      const groups = members.map(x => x.unit.group ? need(parsed.practices, x.unit.group, 'group row') : null);
      addrs.forEach((f, i) => { left += table('Address' + (addrs.length > 1 ? ' ' + (i + 1) + ' of ' + addrs.length : ''), [['Street', hidden(f.address_line_1)],
        ['Suite', hidden(f.address_line_2)], ['City', shown(f.city)], ['State', shown(f.state)], ['ZIP', shown(f.zip)], ['Phone', hidden(f.phones)]]); });
      const groupRows = g => g ? [['Group or facility name', hidden(g.practice_name)], ['Group PAC ID', hidden(g.org_pac_id)],
        ['Group size (band)', esc(dash(G.sizeBand(g.group_size)))]] : [['Group', 'none: one clinician who bills alone'], ['Group size (band)', '1']];
      if (!pr.composite) left += table('Group at this address', groupRows(groups[0]));
      cms.forEach((c, i) => { left += table('Clinician at this office in Visitwise ' + (i + 1) + ' of ' + cms.length, [['Name', hidden(c.full_name)],
        ['NPI', hidden(c.npi)], ['Primary specialty', shown(c.pri_spec)], ['Credential', shown(c.credential)]]);
        if (pr.composite) left += table('Their group', groupRows(groups[i])); });
      const m = [], d = [];
      const check = (ok, yes, no) => (ok ? m : d).push(ok ? yes : no);
      check(addrs.every(f => f.state === s.state), 'state ' + s.state, 'state');
      check(addrs.every(f => f.zip === s.zip), 'ZIP ' + s.zip, 'ZIP');
      const cityOk = addrs.every(f => String(f.city).toLowerCase() === String(s.city).toLowerCase());
      (cityOk ? m : d).push(cityOk ? 'city ' + s.city : 'city (Visitwise shows the ZIP\'s mailing city, ' + s.city + ')');
      check(members.every((x, i) => !groups[i] || (need(parsed.locations, rows[i].location_key, 'address row').group_keys || []).includes(x.unit.group)),
        members.length > 1 && pr.composite ? 'each clinician\'s group billing at their address' : 'the group billing at this address', 'group');
      check(groups.every(g => G.sizeBand(g ? g.group_size : 1) === pracSeed.size_band), (pr.composite && members.length > 1 ? 'their groups\' size band ' : 'its size band ') + dash(pracSeed.size_band), 'size band');
      const specOk = members.every((x, i) => cms[i].primary_specialty_id === seedProv.get(x.id).primary_specialty_id);
      check(specOk, 'the ' + (members.length > 1 ? members.length + ' clinicians\' specialties' : 'clinician\'s specialty') + ' (' +
        [...new Set(members.map(x => specLabel.get(seedProv.get(x.id).primary_specialty_id)))].join(', ') + ')', 'clinicians\' specialties');
      caption = 'Matches: ' + m.join(', ') + '.' + (d.length ? ' Differs: ' + d.join(', ') + '.' : '') +
        ' Visitwise\'s street, suite, phone and map point are invented.' + (pr.composite
          ? ' Its practice ' + s.practice_id + ' joins single clinicians of different CMS groups of one size band, so no real group\'s roster is shown.' : '');
      title = id + ', a location: the CMS address behind it and its office in Visitwise';
      route = '/doctor/' + members[0].id + '?loc=' + id;
      shots = [{sel: '.profile-head'}, {sel: '#locations .loc-grid'}];
      item.matches = m; item.differs = d;
    } else {
      const {pr, id} = item, s = seedPrac.get(id);
      const members = pr.providers.map(x => ({cat: x, seed: seedProv.get(x.id)}));
      const g = pr.group ? need(parsed.practices, pr.group, 'group row') : null;
      left += table('Group', g ? [['Group or facility name', hidden(g.practice_name)], ['Group PAC ID', hidden(g.org_pac_id)],
        ['Group size (band)', esc(dash(G.sizeBand(g.group_size)))]] : [['Group', 'none: one clinician who bills alone'], ['Group size (band)', '1']]);
      const locRows = new Map();
      for (const u of pr.units) for (const r of u.option.locs) if (!locRows.has(r.location_key)) locRows.set(r.location_key, need(parsed.providers, r.row_key, 'clinician row'));
      [...locRows.values()].forEach((r, i, all) => { left += table('Address' + (all.length > 1 ? ' ' + (i + 1) : ''), [
        ['Street', hidden(r.address_line_1)], ['City', shown(r.city)], ['ZIP', shown(r.zip)], ['Phone', hidden(r.phone)]]); });
      members.forEach((x, i) => {
        const f = need(parsed.providers, x.cat.unit.option.locs[0].row_key, 'clinician row');
        left += table('Clinician in Visitwise ' + (i + 1) + ' of ' + members.length, [['Name', hidden(f.full_name)], ['NPI', hidden(f.npi)],
          ['Primary specialty', shown(f.pri_spec)], ['Credential', shown(f.credential)]]);
      });
      const m = [], d = [];
      const check = (ok, yes, no) => (ok ? m : d).push(ok ? yes : no);
      check(G.sizeBand(g ? g.group_size : 1) === s.size_band, 'size band ' + dash(s.size_band), 'size band');
      const zipsC = [...new Set([...locRows.values()].map(r => r.zip))].sort(), zipsS = [...new Set(s.location_ids.map(l => seedLoc.get(l).zip))].sort();
      check(zipsC.join() === zipsS.join(), 'ZIP ' + zipsS.join(', '), 'ZIP');
      const citiesS = [...new Set(s.location_ids.map(l => seedLoc.get(l).city))];
      const cityOk = [...locRows.values()].every(r => citiesS.some(c => c.toLowerCase() === String(r.city).toLowerCase()));
      (cityOk ? m : d).push(cityOk ? 'city ' + citiesS.join(', ') : 'city (Visitwise shows the ZIP\'s mailing city, ' + citiesS.join(', ') + ')');
      const specOk = members.every(x => need(parsed.providers, x.cat.unit.option.locs[0].row_key, 'clinician row').primary_specialty_id === x.seed.primary_specialty_id);
      check(specOk, 'the ' + (members.length > 1 ? members.length + ' clinicians\' specialties' : 'clinician\'s specialty') + ' (' +
        [...new Set(members.map(x => specLabel.get(x.seed.primary_specialty_id)))].join(', ') + ')', 'clinicians\' specialties');
      caption = 'Matches: ' + m.join(', ') + '.' + (d.length ? ' Differs: ' + d.join(', ') + '.' : '');
      title = id + ', a practice: the CMS group behind it and its practice section in Visitwise';
      route = '/doctor/' + members[0].seed.id;
      shots = [{sel: '.profile-head'}, {sel: '#locations .loc-info', fit: true}];
      item.matches = m; item.differs = d;
    }
    fs.writeFileSync(path.join(work, item.id + '.html'), page({id: item.id, title, source: release, left, path: route, caption}));
    fs.writeFileSync(path.join(work, item.id + '.json'), JSON.stringify({id: item.id, path: route, shots, caption}, null, 1) + '\n');
    console.log(item.id + ': ' + caption);
    if (item.differs.length) process.exitCode = 1;
  }
}

main().catch(e => { console.error(e && e.stack || e); process.exit(1); });
