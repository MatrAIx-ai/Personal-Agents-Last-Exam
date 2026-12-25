'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const tool = require('../evidence/tools/real-data.cjs');
const { PROVIDERS } = require('../dataset/real.cjs');
const { contact, coded, NPI } = require('../dev/check-fixture.cjs');

const root = path.resolve(__dirname, '..');
const text = rel => fs.readFileSync(path.join(root, rel), 'utf8');
const read = rel => JSON.parse(text(rel));
const built = tool.build();
const cov = read('dataset/COVERAGE.json'), labels = read('evidence/data/labels.json'), manifest = read('evidence/data/real-data.json');
const rowsOf = kind => built.seeds.flatMap(s => tool.dig(s.view, tool.SHAPE[kind].path).map(r => String(r[tool.SHAPE[kind].id_field])));
const strings = (v, out = []) => { if (typeof v === 'string') out.push(v); else if (v && typeof v === 'object') Object.values(v).forEach(x => strings(x, out)); return out; };

test('Real data the manifest, the labels, the two view files and the page of record kinds are what the delivered seeds and the coverage report give', () => {
  assert.deepEqual(Object.keys(built.files), ['evidence/data/seeds/fixture.json', 'evidence/data/seeds/dataset.json', 'evidence/data/labels.json', 'evidence/data/real-data.json', 'evidence/data/record-kinds.md']);
  for (const [rel, wanted] of Object.entries(built.files)) assert.ok(text(rel) === wanted, rel + ' differs; run node evidence/tools/real-data.cjs');
});

test('Real data each view file turns back into its delivered seed, value by value, and a changed value is seen', () => {
  for (const source of tool.SEEDS) {
    const view = read(source.view), seed = read(source.from);
    assert.deepEqual(tool.seedOf(view), seed, source.view);
    assert.deepEqual([view.derived_from, view.derived_sha256], [source.from, crypto.createHash('sha256').update(fs.readFileSync(path.join(root, source.from))).digest('hex')]);
    for (const change of [v => { v.plan.years[0].copays.therapy++; }, v => { v.drug_list[0].tier = 2; }, v => { v.notices.pop(); }, v => { v.providers[0].specialty = 'Pediatrics'; }, v => { v.providers[0].name = 'SUMMIT MEDICAL GROUP'; }, v => { v.drug_list[0].brand = 'RYBELSUS'; }, v => { v.windows[0].extra = 1; }]) {
      const broken = structuredClone(view);
      change(broken);
      assert.notDeepEqual(tool.seedOf(broken), seed);
    }
  }
});

test('Real data every record of both seeds has one label, no label is left over, and the counts are those of the coverage report', () => {
  const kinds = Object.keys(tool.SHAPE), all = kinds.flatMap(rowsOf);
  assert.deepEqual(manifest.kinds.map(k => k.kind), kinds);
  assert.deepEqual([...new Set(all)].sort(), Object.keys(labels).sort());
  assert.equal(kinds.reduce((sum, k) => sum + new Set(rowsOf(k)).size, 0), Object.keys(labels).length, 'no ID stands for two kinds');
  const inDataset = kind => tool.tally(tool.dig(built.seeds[1].view, tool.SHAPE[kind].path).map(r => labels[String(r[tool.SHAPE[kind].id_field])].label));
  for (const k of cov.real_data.kinds) {
    assert.deepEqual(inDataset(k.kind), Object.fromEntries(tool.LABELS.map(l => [l, k[l]])), k.kind);
    assert.equal(manifest.kinds.find(x => x.kind === k.kind).public, k.public, k.kind);
  }
  for (const rule of cov.real_data.kinds.find(k => k.kind === 'pa_list').rules) assert.equal(labels['pa-rule-' + rule.service_id].label, rule.label, rule.service_id);
  assert.deepEqual(Object.entries(labels).filter(([, l]) => l.label === 'mixed').map(([id]) => id), ['pv-1', 'pv-2', 'pv-3', 'pv-4', 'pv-5', 'pv-6', 'pa-rule-svc-arthroscopy']);
  const declared = read('contribution/dataset.json').sources.filter(s => s.kind === 'collected').map(s => s.source_id);
  for (const [id, l] of Object.entries(labels)) {
    if (l.label === 'synthetic') { assert.equal(l.source_id, undefined, id); continue; }
    const source = cov.real_data.sources.find(s => s.source_id === l.source_id);
    assert.ok(declared.includes(l.source_id) && source.files.some(f => f.sha256 === l.page_sha256) && l.collected_at === source.collected, id + ' names a declared source and the hash of one of its files');
    if (l.label === 'mixed') assert.ok(l.fields.length && l.reason.length > 40, id + ' says what is not the source\'s');
  }
});

test('Real data every kind lists its public and its identifying fields: the published ones by their exact path, and of the registry only the official as identifying', () => {
  const published = {
    plan_terms: ['deductible.individual_cents', 'deductible.family_cents', 'oop_max.individual_cents', 'oop_max.family_cents', 'coinsurance_pct', 'copays.office', 'copays.specialist', 'copays.therapy'],
    provider: ['name', 'specialty', 'address.street', 'address.town', 'address.state'], drug_list: ['brand', 'tier', 'marks'],
  };
  assert.deepEqual(manifest.kinds.map(k => [k.kind, k.public_fields, k.identifying_fields]), Object.keys(tool.SHAPE).map(k => [k, published[k] || [], k === 'provider' ? ['official'] : []]));
  for (const k of manifest.kinds) for (const s of built.seeds) for (const row of tool.dig(s.view, tool.SHAPE[k.kind].path)) for (const field of k.public_fields) assert.notEqual(tool.dig(row, field), undefined, k.kind + ' ' + field);
  for (const [id, p] of Object.entries(PROVIDERS)) assert.deepEqual([labels[id].page_sha256, labels[id].kept, labels[id].fields], [p.page.sha256, published.provider, ['kind', 'in_network']], id + ' names the registry answer that holds its entry, what is the entry\'s and what is not');
});

test('Real data a record that is no longer the published one loses its label', () => {
  const after = change => { const seeds = structuredClone(built.seeds); seeds.forEach(s => { change(s.seed); s.view = tool.viewOf(s.seed, s.source); }); return id => tool.labelsOf(seeds, cov).get(id).label; };
  assert.equal(after(() => {})('plan-2026'), 'real');
  assert.equal(after(s => { s.plan.years['2026'].deductible.individual_cents++; })('plan-2026'), 'synthetic');
  for (const change of [p => { p.specialty = 'Pediatrics'; }, p => { p.name = 'SUMMIT MEDICAL GROUP'; }, p => { p.address.street = '1208 MERCHANTS DRIVE'; }, p => { p.address.town = 'MARYVILLE'; }]) assert.equal(after(s => change(s.providers[0]))('pv-1'), 'synthetic');
  assert.equal(after(s => { s.services.find(x => x.drug_list).description = 'Semaglutide 1 mg weekly pen, four-week supply'; })('drug-list-svc-semaglutide-1'), 'synthetic');
  assert.equal(after(s => { s.services.find(x => x.drug_list).drug_list.tier = 2; })('drug-list-svc-semaglutide-1'), 'synthetic');
  assert.equal(after(s => { s.services.find(x => x.drug_list).drug_list.marks = ['QL']; })('pa-rule-svc-semaglutide-1'), 'synthetic');
  assert.equal(after(s => { s.plan.pa_services.push('svc-knee-mri'); })('pa-rule-svc-knee-mri'), 'synthetic');
});

test('Real data the stored report passes, counts these labels and has a picture for each drawn record, and the scan found no collected value in a seed', () => {
  const md = text('evidence/data/real-data-report.md'), page = text('evidence/data/real-data-report.html');
  const counted = {};
  for (const row of md.slice(0, md.indexOf('## Local collection')).split('\n').filter(x => /^\| [a-z_]+ \| /.test(x))) {
    const c = row.split('|').map(x => x.trim());
    counted[c[1]] = tool.LABELS.map((l, i) => Number(c[3 + i]) + ((counted[c[1]] || [])[i] || 0));
  }
  assert.deepEqual(counted, Object.fromEntries(Object.keys(tool.SHAPE).map(k => [k, Object.values(tool.tally(rowsOf(k).map(id => labels[id].label)))])));
  const drawn = [...new Set([...md.matchAll(/^- (\w+): ([\w-]+(?:, [\w-]+)*)$/gm)].filter(m => tool.PUBLIC.includes(m[1])).flatMap(m => m[2].split(', ')))];
  assert.ok(drawn.length >= 1 && drawn.every(id => ['real', 'mixed'].includes(labels[id].label)), drawn.join(', '));
  for (const id of drawn) assert.ok(fs.existsSync(path.join(root, 'evidence/data/examples', id + '.png')), id + ' has its picture');
  assert.deepEqual(fs.readdirSync(path.join(root, 'evidence/data/examples')).sort(), drawn.map(id => id + '.png').sort(), 'no other picture is in the folder');
  assert.match(md, /## Evidence checks\n\nPASS\s*$/);
  assert.ok(page.startsWith('<!') && Object.keys(tool.SHAPE).every(k => page.includes(k)));
  assert.equal(manifest.leak_scan.hits, 0);
  assert.deepEqual(manifest.leak_scan.covers, ['official']);
  assert.ok(manifest.leak_scan.terms > 300, 'the scan searched the names of the registry entries\' officials');
});

test('Real data no file of the report carries a telephone number, a postal code, a plan number, a registry number or a local path', () => {
  for (const source of tool.SEEDS) assert.deepEqual(strings(read(source.view)).filter(x => contact(x) || coded(x) || NPI.test(x)), []);
  for (const rel of ['labels.json', 'real-data.json', 'record-kinds.md', 'real-data-report.md', 'real-data-report.html']) {
    const said = text('evidence/data/' + rel);
    assert.doesNotMatch(said, /\b\d{5}[A-Z]{2}\d{7}\b|\b[12]\d{9}\b|\(\d{3}\)\s?\d{3}-\d{4}|\bTN \d{5}\b/, rel);
    assert.doesNotMatch(said, /\/Users\/|\/home\/|\/private\/|\.jsonl|notes\//, rel);
  }
});
