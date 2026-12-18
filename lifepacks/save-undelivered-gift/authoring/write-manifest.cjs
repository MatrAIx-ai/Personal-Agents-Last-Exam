'use strict';
// Writes manifest.json for this package: identity, task, dependencies with content snapshots taken from a
// checkout, then the file hashes (scripts/lifepack/manifest.cjs does the same for the "files" section).
// Usage (from the repository root): node lifepacks/save-undelivered-gift/authoring/write-manifest.cjs [--root <checkout>] [--revision <commit>]
// The snapshots must match the checkout the package is built from. Until PRs #101 and #225 merge, a local
// build needs a checkout that contains those Apps; record that checkout's revision with --revision.
const fs = require('node:fs');
const path = require('node:path');
const argv = process.argv.slice(2);
const opt = (name, fallback) => { const i = argv.indexOf(name); return i >= 0 ? argv[i + 1] : fallback; };
const ROOT = path.resolve(opt('--root', path.resolve(__dirname, '../../..')));
const REV = opt('--revision', 'UNRECORDED');
const PKG = path.resolve(__dirname, '..');
const { SOURCE_ROOTS, sourceHash, packageHashes } = require(path.join(ROOT, 'scripts/lifepack/integrity.cjs'));
const snap = (id) => ({ algorithm: 'sha256', roots: SOURCE_ROOTS[id], sha256: sourceHash(ROOT, SOURCE_ROOTS[id]) });
const src = (sub) => `https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/tree/${REV}${sub ? '/' + sub : ''}`;
const manifest = {
  format: 'lifepack',
  format_version: '1.0',
  package_id: 'save-undelivered-gift',
  package_version: '0.1.0',
  tasks: [{
    id: 'save-undelivered-gift',
    path: 'tasks/save-undelivered-gift',
    proposal_url: 'https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/256',
    primary_domain: 'Shopping & groceries',
    secondary_domains: ['Social & communities'],
    persona: { person_id: 'person-meera', version: '1.0' },
    dependencies: ['harbor', 'lifepack-harbor-steps', 'pale-runtime', 'pale-apps', 'base-image'],
  }],
  dependencies: [
    { id: 'harbor', kind: 'runner', version: '0.27.0', source: 'https://pypi.org/project/harbor/0.27.0/' },
    { id: 'lifepack-harbor-steps', kind: 'adapter', version: '0.2.1', revision: REV, source: src('scripts/lifepack'), content_snapshot: snap('lifepack-harbor-steps') },
    { id: 'pale-runtime', kind: 'core', version: '1.6.0', revision: REV, source: src('runtime'), content_snapshot: snap('pale-runtime') },
    { id: 'pale-apps', kind: 'apps', version: 'mail 1.3.0, calendar 1.3.0, notes 1.0.0, messages 1.0.0, parcel-delivery-manager 0.1.0 (PR #101), ribbonwell (PR #225, not yet built)', revision: REV, source: src(''), content_snapshot: snap('pale-apps') },
    { id: 'base-image', kind: 'container-image', version: 'node:22-bookworm-slim', revision: 'sha256:be979e5523c76fa4d5ca4ebd3099078f220aa47ec39c48ad5b5df9314debd6eb', source: 'docker.io/library/node' },
  ],
  artifacts: [],
  status: 'in implementation: blocked on PR #101 (tolerant carrier event) and PR #225 (Ribbonwell v1); no model runs yet',
};
fs.writeFileSync(path.join(PKG, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
manifest.files = packageHashes(PKG);
fs.writeFileSync(path.join(PKG, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
console.log(`wrote manifest with ${Object.keys(manifest.files).length} file hashes against ${ROOT}`);
