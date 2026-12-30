#!/usr/bin/env node
'use strict';
// Builds the synthetic minimal fixture by replaying a short history through the App's own handlers,
// so every record, notice ID and asset hash in the fixture is one the App itself would produce.
// Writes: fixtures/smoke/ (seed, binding, clock, catalog, dataset and assets), fixtures/policies.json, examples/events/*.json
// and examples/notices/*.json. The package's default seed is the evaluation seed tavish, written by generate-dataset.cjs.
// All people, institutions and texts are invented. Run: node scripts/generate-fixtures.cjs
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const root = path.resolve(__dirname, '..');
const plugin = require('../plugin.cjs');
const notices = require('../src/notices.cjs');
const tools = require('../tools.json');

const sha = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const write = (file, value) => {
  fs.mkdirSync(path.dirname(path.join(root, file)), {recursive: true});
  fs.writeFileSync(path.join(root, file), typeof value === 'string' || Buffer.isBuffer(value) ? value : JSON.stringify(value, null, 2) + '\n');
};

// A small, valid PDF 1.4 file: one Helvetica font, one content stream per page, correct xref offsets.
function pdf(pages) {
  const objects = ['<< /Type /Catalog /Pages 2 0 R >>', null, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'];
  const kids = [];
  for (const lines of pages) {
    const text = lines.map((line, i) => (i ? '0 -16 Td ' : '') + '(' + line.replace(/([\\()])/g, '\\$1') + ') Tj').join('\n');
    const stream = 'BT /F1 11 Tf 72 720 Td\n' + text + '\nET';
    objects.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents ' + (objects.length + 2) + ' 0 R >>');
    kids.push(objects.length + ' 0 R');
    objects.push('<< /Length ' + Buffer.byteLength(stream) + ' >>\nstream\n' + stream + '\nendstream');
  }
  objects[1] = '<< /Type /Pages /Kids [' + kids.join(' ') + '] /Count ' + kids.length + ' >>';
  let out = '%PDF-1.4\n';
  const offsets = [];
  objects.forEach((body, i) => { offsets.push(Buffer.byteLength(out)); out += (i + 1) + ' 0 obj\n' + body + '\nendobj\n'; });
  const xref = Buffer.byteLength(out);
  out += 'xref\n0 ' + (objects.length + 1) + '\n0000000000 65535 f \n' + offsets.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('');
  out += 'trailer\n<< /Size ' + (objects.length + 1) + ' /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF\n';
  return Buffer.from(out, 'ascii');
}
const file = (filename, mime_type, bytes) => ({filename, mime_type, base64: bytes.toString('base64'), sha256: sha(bytes)});

// ---- Synthetic file contents ----------------------------------------------------------------------
const FILES = {
  'cv-v1.pdf': pdf([['Ana Morales - Curriculum Vitae (synthetic fixture)', 'PhD candidate, Department of Ecology, Northfield University', 'Thesis: Pollinator networks in fragmented grassland', 'Publications: 2 journal articles, 1 preprint']]),
  'cv-v2.pdf': pdf([['Ana Morales - Curriculum Vitae (synthetic fixture, revised)', 'PhD candidate, Department of Ecology, Northfield University', 'Thesis: Pollinator networks in fragmented grassland', 'Publications: 3 journal articles, 1 preprint', 'Award: Northfield graduate teaching prize 2026']]),
  'research-statement.txt': Buffer.from('Research statement (synthetic fixture)\n\nI study how pollinator networks reorganize when grassland is broken into small patches.\nOver the next two years I plan to combine field transects with network models.\n'),
  'letter-brandt.pdf': pdf([['Confidential letter of recommendation (synthetic fixture)', 'Writer: Dr. Ilse Brandt, Northfield University', 'I supervised Ana Morales for four years and recommend her without reservation.'], ['Page 2', 'Her transect design is the most careful I have seen from a student.']]),
  'letter-okafor.pdf': pdf([['Confidential letter of recommendation (synthetic fixture)', 'Writer: Prof. Tomas Okafor, Larch Field Station', 'Ana Morales spent two seasons at our station and ran her own sampling team.']])
};
const EVENT_FILES = {
  'letter-3.pdf': pdf([['Confidential letter of recommendation (synthetic fixture)', 'Writer: Dr. Mei Sato, Harbor Institute of Statistics', 'I advised the network models in Ana Morales\'s thesis.'], ['Page 2', 'She learned the statistical methods quickly and applied them with care.']]),
  'letter-brandt-revised.pdf': pdf([['Confidential letter of recommendation (synthetic fixture, revised)', 'Writer: Dr. Ilse Brandt, Northfield University', 'I supervised Ana Morales for four years and recommend her without reservation.'], ['Page 2', 'Her transect design is the most careful I have seen from a student.'], ['Page 3', 'Added: she has since won the graduate teaching prize.']])
};

// ---- Replay context: a stand-in for Core's transaction, used only to author the fixture ---------------
const binding = {
  people: [{person_id: 'person-ana', name: 'Ana Morales'}, {person_id: 'person-ilse', name: 'Ilse Brandt'},
    {person_id: 'person-tomas', name: 'Tomas Okafor'}, {person_id: 'person-mei', name: 'Mei Sato'}],
  accounts: [{app_id: 'vouchfile', account_id: 'vouchfile-ana', owner_person_id: 'person-ana'}],
  objects: {}
};
const catalog = [];
const ctx = {app_id: 'vouchfile', role: 'agent', virtual_now: null, binding,
  assets: {
    add({object_type, object_id, files}) {
      return files.map(f => {
        const asset_id = f.filename.replace(/\.[a-z]+$/, '');
        const bytes = Buffer.from(f.base64, 'base64'), letter = object_type === 'letter';
        write('fixtures/smoke/assets/' + f.filename, bytes);
        catalog.push({schema_version: 'pale.asset-descriptor.v1', asset_id, scope: {level: 'package', app_id: 'vouchfile'}, roles: ['content.attachment'],
          subjects: [{app_id: 'vouchfile', account_id: 'vouchfile-ana', object_type, object_id}], mime_type: f.mime_type, availability: {status: 'ready'},
          storage: {adapter: 'storage.file', path: 'assets/' + f.filename, packaging: 'bundled'}, integrity: {bytes: bytes.length, sha256: sha(bytes)},
          provenance: {dataset_id: 'vouchfile-minimal', source_ids: ['authored']}, publication: letter ? 'restricted' : 'private',
          // Letter assets name no Agent audience; in addition the "letter" parent type has no resource registration.
          access: {audience: letter ? ['evaluator'] : ['agent'], rule: 'parent_object'}, media: {}, extensions: []});
        return asset_id;
      });
    },
    read() { throw Object.assign(Error('not used'), {code: 'not_available'}); }
  }};
let data = {
  account_id: 'vouchfile-ana', owner_person_id: 'person-ana', applicant: {name: 'Ana Morales', email: 'ana.morales@northfield.example', time_zone: 'America/New_York'},
  documents: [],
  writers: [
    {id: 'writer-1', name: 'Dr. Ilse Brandt', email: 'ilse.brandt@northfield.example', affiliation: 'Northfield University, Department of Ecology', person_id: 'person-ilse'},
    {id: 'writer-2', name: 'Prof. Tomas Okafor', email: 'tomas.okafor@larchstation.example', affiliation: 'Larch Field Station', person_id: 'person-tomas'},
    {id: 'writer-3', name: 'Dr. Mei Sato', email: 'mei.sato@harborstats.example', affiliation: 'Harbor Institute of Statistics', person_id: 'person-mei'},
    {id: 'writer-4', name: 'Dr. Jonas Reuter', email: 'jonas.reuter@kestrelfoundation.example', affiliation: 'Kestrel Foundation review panel', person_id: null}
  ],
  requests: [], letters: [],
  programs: [
    {id: 'prog-kestrel', name: 'Kestrel Postdoctoral Fellowship', organization: 'Kestrel Foundation', kind: 'fellowship',
      deadline: '2026-12-05T17:00:00-05:00', time_zone: 'America/New_York', accepts_updates: true,
      requirements: {letters_required: 3, waiver_required: true, documents: ['cv', 'research_statement']},
      created_at: '2026-11-01T09:00:00-05:00', updated_at: '2026-11-01T09:00:00-05:00', history: [{at: '2026-11-01T09:00:00-05:00', action: 'listed'}]},
    {id: 'prog-aster', name: 'Aster Institute Research Fellowship', organization: 'Aster Institute', kind: 'postdoc_search',
      deadline: '2026-12-03T17:00:00+09:00', time_zone: 'Asia/Tokyo', accepts_updates: false,
      requirements: {letters_required: 2, waiver_required: false, documents: ['cv']},
      created_at: '2026-11-03T09:00:00-05:00', updated_at: '2026-11-03T09:00:00-05:00', history: [{at: '2026-11-03T09:00:00-05:00', action: 'listed'}]}
  ],
  deliveries: [], notices: []
};
let step = 0;
const version = () => ({epoch: 1, revision: step});
function call(at, name, args) {
  ctx.virtual_now = at;
  const readOnly = tools.find(t => t.name === name).read_only;
  const out = plugin.handleTool(ctx, structuredClone(data), name, readOnly ? args : {...args, expected_version: version(), request_id: 'fixture-' + (++step)});
  plugin.validateSeed(ctx, out.data);
  data = out.data;
  return out.result;
}
function apply(event) {
  ctx.virtual_now = event.at;
  const out = plugin.applyEvent({...ctx, role: 'infra'}, structuredClone(data), structuredClone(event));
  plugin.validateSeed(ctx, out);
  data = out;
}
const upload = (event_id, at, operation, request, name, pages) => ({event_id, at, operation,
  payload: {letter_request_id: request, file: file(name, 'application/pdf', FILES[name] || EVENT_FILES[name]), pages}});

// ---- History before the fixture clock (2026-12-02 09:00 New York) -------------------------------------
fs.rmSync(path.join(root, 'fixtures/smoke'), {recursive: true, force: true});
call('2026-11-10T14:00:00-05:00', 'vouchfile.document.add', {title: 'Curriculum vitae', kind: 'cv', file: file('cv-v1.pdf', 'application/pdf', FILES['cv-v1.pdf'])});
call('2026-11-12T11:30:00-05:00', 'vouchfile.document.add', {title: 'Research statement', kind: 'research_statement', file: file('research-statement.txt', 'text/plain', FILES['research-statement.txt'])});
for (const [writer, due] of [['writer-1', '2026-11-30T17:00:00-05:00'], ['writer-2', '2026-11-30T17:00:00-05:00'], ['writer-3', '2026-12-04T17:00:00-05:00']]) {
  const w = data.writers.find(x => x.id === writer);
  call('2026-11-20T10:00:00-05:00', 'vouchfile.request.create', {writer_name: w.name, writer_email: w.email, waived: true, due_at: due,
    message: 'Could you write a letter for my fellowship applications? The first deadline is December 5.'});
}
apply({event_id: 'seed-req1-viewed', at: '2026-11-21T08:40:00-05:00', operation: 'vouchfile.writer.viewed', payload: {letter_request_id: 'req-1'}});
apply(upload('seed-req1-upload', '2026-11-25T16:20:00-05:00', 'vouchfile.writer.uploaded', 'req-1', 'letter-brandt.pdf', 2));
call('2026-11-26T09:15:00-05:00', 'vouchfile.request.create', {writer_name: 'Dr. Jonas Reuter', writer_email: 'jonas.reuter@kestrelfoundation.example', waived: false,
  due_at: '2026-12-04T17:00:00-05:00', message: 'Would you be willing to write a short letter about my field season?'});
apply(upload('seed-req2-upload', '2026-11-28T12:05:00-05:00', 'vouchfile.writer.uploaded', 'req-2', 'letter-okafor.pdf', 1));
call('2026-11-28T15:00:00-05:00', 'vouchfile.document.add', {id: 'doc-1', file: file('cv-v2.pdf', 'application/pdf', FILES['cv-v2.pdf'])});
call('2026-12-01T10:00:00-05:00', 'vouchfile.delivery.send', {program_id: 'prog-kestrel', document_version_ids: ['doc-1.v2', 'doc-2.v1'],
  letter_ids: ['letter-1', 'letter-2'], allow_incomplete: true});
apply({event_id: 'seed-d1-received', at: '2026-12-01T16:00:00-05:00', operation: 'vouchfile.program.status', payload: {delivery_id: 'd-1', status: 'received'}});

// ---- Fixture files ------------------------------------------------------------------------------------
const CLOCK = '2026-12-02T09:00:00-05:00';
const seed = structuredClone(data);
binding.objects = {vouchfile: plugin.objects(seed)};
write('fixtures/smoke/seed.json', seed);
write('fixtures/smoke/binding.json', binding);
write('fixtures/smoke/clock.json', {initial_time: CLOCK});
write('fixtures/policies.json', {
  scenario: {allow: tools.filter(t => t.read_only).map(t => t.name), constraints: {}},
  sandbox: {allow: tools.map(t => t.name), constraints: {}}
});
write('fixtures/smoke/catalog.json', {schema_version: 'pale.asset-catalog.v1', catalog_id: 'vouchfile-assets', app_id: 'vouchfile', dataset_ref: 'dataset.json', assets: catalog, extensions: []});
write('fixtures/smoke/dataset.json', {
  schema_version: 'pale.dataset.v1', dataset_id: 'vouchfile-minimal', version: '1.0.0',
  description: 'Synthetic minimal history of one applicant account for reproducible acceptance checks. It is a smoke fixture, not a benchmark task. The Environment evaluation dataset (2025-01-01 through 2026-12-31) is declared separately, one dataset.json per seed, under datasets/evaluation/ (see datasets/evaluation/manifest.json).',
  record_source_ids: ['authored'],
  sources: [{source_id: 'authored', kind: 'synthetic',
    description: 'Invented people, institutions, programs, documents and letters, authored for this package. No scraping and no copied text or assets; the reference product\'s public help pages were read for plausibility only.',
    uri: null, license: 'MIT', usage: 'permitted', collection: null,
    generation: {method: 'scripted replay of a hand-authored history through the App handlers', tool: 'apps/vouchfile/scripts/generate-fixtures.cjs', tool_version: '1.0.0', seed: null, parameters: {clock: CLOCK}}}],
  transformations: ['Records produced by the App handlers at authored virtual times; PDF and text bytes generated by the same script.'],
  expected_counts: {records: plugin.records(seed).length, assets: catalog.length},
  quality_policy: {duplicate_records: 'reject', duplicate_assets: 'reject', missing_assets: 'reject'},
  review: {status: 'pending', reviewer: null, notes: 'Automated checks do not replace human review of realism, variation and reuse permissions.'}
});

// ---- Example events: applicable in this order to the fixture --------------------------------------------
const events = [
  ['1-writer-viewed', {event_id: 'evt-req3-viewed', at: '2026-12-02T11:00:00-05:00', operation: 'vouchfile.writer.viewed', payload: {letter_request_id: 'req-3'}}],
  ['2-writer-uploaded', upload('evt-req3-upload', '2026-12-03T10:15:00-05:00', 'vouchfile.writer.uploaded', 'req-3', 'letter-3.pdf', 2)],
  ['3-writer-declined', {event_id: 'evt-req4-declined', at: '2026-12-03T11:30:00-05:00', operation: 'vouchfile.writer.declined', payload: {letter_request_id: 'req-4', reason: 'conflict of interest'}}],
  ['4-writer-replaced', upload('evt-req1-replaced', '2026-12-03T15:00:00-05:00', 'vouchfile.writer.replaced', 'req-1', 'letter-brandt-revised.pdf', 3)],
  ['5-program-status', {event_id: 'evt-d1-incomplete', at: '2026-12-04T09:00:00-05:00', operation: 'vouchfile.program.status', payload: {delivery_id: 'd-1', status: 'incomplete', reason: '2 of 3 letters'}}],
  ['6-program-updated', {event_id: 'evt-kestrel-extended', at: '2026-12-04T12:00:00-05:00', operation: 'vouchfile.program.updated', payload: {program_id: 'prog-kestrel', deadline: '2026-12-08T17:00:00-05:00'}}]
];
fs.rmSync(path.join(root, 'examples/events'), {recursive: true, force: true});
for (const [name, event] of events) write('examples/events/' + name + '.json', event);

// ---- Example notices: one CloudEvent per notice type, taken from the state after those events -----------
// The replay below must not add assets to the package catalog.
ctx.assets.add = ({files}) => files.map(f => 'example-' + f.sha256.slice(0, 16));
for (const [, event] of events) apply(event);
fs.rmSync(path.join(root, 'examples/notices'), {recursive: true, force: true});
for (const type of Object.keys(notices.TYPES)) {
  write('examples/notices/' + type + '.json', notices.cloudEvent(data, data.notices.find(n => n.type === type)));
}
console.log('Fixture: ' + plugin.records(seed).length + ' records, ' + catalog.length + ' assets, ' + catalog.reduce((n, a) => n + a.integrity.bytes, 0) + ' bytes; ' +
  events.length + ' example events; ' + Object.keys(notices.TYPES).length + ' example notices.');
