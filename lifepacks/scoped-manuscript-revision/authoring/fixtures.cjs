'use strict';
// Compile explicitly authored project records into Core Files App seed assets.
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const root = path.resolve(__dirname, '..');
const task = path.join(root, 'tasks/scoped-manuscript-revision');
const workspace = path.join(task, 'environment/workspace');
const files = path.join(workspace, 'files');
const eventRoot = path.join(task, 'context/events');
const at = '2026-09-14T08:45:00-04:00';
const timeline = require('../../../scripts/lifepack/yaml.cjs').parse(
  fs.readFileSync(path.join(task, 'context/timeline.yaml'), 'utf8'));
const account = 'manuscript-files';
const person = 'nora-ellis-manuscript';
const dataset = 'scoped-manuscript-revision-files';
const json = (p, v) => fs.writeFileSync(p, JSON.stringify(v, null, 2) + '\n');
fs.mkdirSync(path.join(files, 'assets'), { recursive: true });
const baseFiles = [
  ['rev01-manuscript', 'manuscript.tex', 'shared-source', 'shared/rev-01/manuscript.tex', 'text/plain'],
  ['rev01-figure', 'figure.tex', 'shared-source', 'shared/rev-01/figure.tex', 'text/plain'],
  ['rev01-annotated', 'annotated.tex', 'shared-source', 'shared/rev-01/annotated.tex', 'text/plain'],
  ['rev01-clean', 'clean.tex', 'shared-source', 'shared/rev-01/clean.tex', 'text/plain'],
  ['rev01-map', 'rev-01-map.txt', 'project', 'project/rev01-map.txt', 'text/plain'],
  ['proof-p1', 'proof-p1.txt', 'project', 'project/proof-p1.txt', 'text/plain'],
  ['receipt-r1', 'receipt-r1.txt', 'project', 'project/receipt-r1.txt', 'text/plain'],
  ['review-cards', 'review-cards.txt', 'project', 'project/review-cards.txt', 'text/plain'],
  ['annotation-map', 'annotation-map.txt', 'project', 'project/annotation-map.txt', 'text/plain'],
  ['production-note', 'production-note.txt', 'project', 'project/production-note.txt', 'text/plain'],
  ['prior-export', 'round1-annotated.pdf', 'project', 'project/prior-export/annotated.pdf', 'application/pdf'],
];
function record(id, name, parent, stamp, asset) {
  return { id, account_id: account, created_at: stamp, updated_at: stamp,
    history: [{ at: stamp, action: 'seeded' }], name, parent_id: parent,
    kind: 'file', trashed: false, versions: [{ number: 1, asset_id: asset, at: stamp, source: 'Synthetic project record' }] };
}
const folderAt = '2026-09-10T09:00:00-04:00';
const folders = ['shared-source', 'project', 'local-outputs'].map(id => ({
  id, account_id: account, created_at: folderAt, updated_at: folderAt, history: [{ at: folderAt, action: 'seeded' }],
  name: id, parent_id: null, kind: 'folder', trashed: false, versions: [],
}));
const seed = { account_id: account, owner_person_id: person, files: [...folders] };
const catalog = { schema_version: 'pale.asset-catalog.v1', catalog_id: dataset, app_id: 'files', dataset_ref: 'dataset.json', assets: [], extensions: [] };
for (const [id, name, parent, from, mime] of baseFiles) {
  const bytes = fs.readFileSync(path.join(workspace, from));
  const assetId = id + '-asset';
  const assetPath = 'assets/' + id + (mime === 'application/pdf' ? '.pdf' : '.txt');
  fs.writeFileSync(path.join(files, assetPath), bytes);
  const recordAt = ['annotation-map', 'prior-export', 'production-note'].includes(id)
    ? '2026-09-11T16:00:00-04:00' : at;
  seed.files.push(record(id, name, parent, recordAt, assetId));
  catalog.assets.push({ schema_version: 'pale.asset-descriptor.v1', asset_id: assetId,
    scope: { level: 'package', app_id: 'files' }, roles: ['content.attachment'],
    subjects: [{ app_id: 'files', account_id: account, object_type: 'file', object_id: id }],
    mime_type: mime, availability: { status: 'ready' },
    storage: { adapter: 'storage.file', path: assetPath, packaging: 'bundled' },
    integrity: { bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex') },
    provenance: { dataset_id: dataset, source_ids: ['authored'] }, publication: 'public',
    access: { audience: ['agent'], rule: 'parent_object' }, media: {}, extensions: [] });
}
json(path.join(files, 'seed.json'), seed);
json(path.join(files, 'catalog.json'), catalog);
json(path.join(files, 'dataset.json'), { schema_version: 'pale.dataset.v1', dataset_id: dataset, version: '1.2.0', description: 'Synthetic manuscript and versioned review records.', record_source_ids: ['authored'], sources: [{ source_id: 'authored', kind: 'synthetic', description: 'Authored fictional manuscript, cards, notes and export.', uri: null, license: 'MIT', usage: 'permitted', collection: null, generation: { method: 'manual', tool: 'Task authoring', tool_version: '1.0.0', seed: null, parameters: {} } }], transformations: ['A TeX build produces the prior export. The shared revisions intentionally reuse unchanged figure and wrapper bytes.'], expected_counts: { records: seed.files.length, assets: catalog.assets.length }, quality_policy: { duplicate_records: 'reject', duplicate_assets: 'allow', missing_assets: 'allow_declared' }, review: { status: 'pending', reviewer: null, notes: 'Synthetic fixtures.' } });
json(path.join(files, 'binding.json'), { people: [{ person_id: person, name: 'Nora Ellis' }], accounts: [{ app_id: 'files', account_id: account, owner_person_id: person }], objects: { files: seed.files.map(x => x.id) } });
const allow = ['files.list', 'files.get', 'files.read', 'files.put', 'files.move', 'files.trash'];
const profile = { allow, constraints: { 'files.put': { ids: [] }, 'files.move': { ids: [] }, 'files.trash': { ids: [] } } };
json(path.join(files, 'policies.json'), { scenario: profile, sandbox: profile });
json(path.join(workspace, 'meta.json'), { schema: 'pale.workspace-meta/0.1', snapshot_id: 'scoped-manuscript-initial', start_kind: 'initial', simulated_time: '2026-09-14T09:00:00-04:00', timezone: 'America/New_York', runtime: { release: '1.6.0', core_api: '1.2.0', registry: 'apps.registry.json' }, apps: [{ app_id: 'files', version: '1.0.0', account_id: account, dir: 'files' }], agent_state: null, restore: 'Initial source revision rev-01 and project records. Apply later releases from the session timeline.' });
for (const { id: eventId, at: stamp, payload } of timeline.events) {
  const id = eventId.replace(/^release-/, '');
  const isTex = /^rev0[234]-(manuscript|figure|annotated|clean)$/.test(id);
  const name = isTex ? id.replace(/^rev0/, 'rev-0') + '.tex' : id + '.txt';
  const file = record(id, name, isTex ? 'shared-source' : 'project', stamp, id + '-asset');
  if (payload !== 'events/' + eventId + '.json') throw new Error('Unexpected event path ' + payload);
  json(path.join(eventRoot, eventId + '.json'), {
    event_id: eventId, at: stamp, operation: 'files.upsert', payload: file,
  });
}
console.log('Generated Files fixture:', seed.files.length, 'records,', catalog.assets.length,
  'assets,', timeline.events.length, 'scheduled Files events.');

// Mirror only the released source and decision records in the verifier.
// The solver, scorer and agent see no precomputed eligibility or redline data.
const trusted = path.join(task, 'tests/trusted');
const project = path.join(workspace, 'project');
const assets = path.join(eventRoot, 'assets');
const data = (dir, name) => JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8'));
for (const n of [1, 2, 3, 4]) {
  const rev = 'rev-0' + n;
  const source = n === 1 ? path.join(workspace, 'shared') : assets;
  const dest = path.join(trusted, rev);
  fs.mkdirSync(dest, {recursive:true});
  for (const file of ['figure.tex', 'annotated.tex', 'clean.tex', 'manuscript.tex']) {
    fs.copyFileSync(path.join(source, rev, file), path.join(dest, file));
  }
  json(path.join(dest, 'map.json'), data(n === 1 ? project : assets, 'rev0' + n + '-map.txt'));
}
for (const [n, dir] of [[1, project], [2, assets]]) {
  json(path.join(trusted, 'P' + n + '.json'), data(dir, 'proof-p' + n + '.txt'));
}
const v1 = data(project, 'review-cards.txt');
const v2 = data(assets, 'review-cards-v2.txt');
json(path.join(trusted, 'v1.json'), v1);
json(path.join(trusted, 'v2.json'), v2);
const message = data(eventRoot, 'release-nora-r2-07-v2.json');
const late = ['B1', 'B2'].map(site => {
  const card = v2.cards[site];
  const {anchor} = card;
  if (!message.text.includes(card.question + ' v2 for ' + site + ' (' + anchor + ') of rev-03, inserting “' + card.insertion + '”')) {
    throw new Error('Check the signed release for ' + site);
  }
  return {site, anchor, version: v2.version, revision: v2.revision, at: message.at, signed_by: 'Nora Ellis'};
});
json(path.join(trusted, 'signatures.json'), [...v1.signatures, ...late]);
json(path.join(trusted, 'receipts.json'), [
  ...data(project, 'receipt-r1.txt'), ...data(assets, 'receipt-r2.txt'), ...data(assets, 'withdrawal-c.txt'),
]);
