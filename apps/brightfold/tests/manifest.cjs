'use strict';

// Records the delivery state of the uncommitted App: parent HEAD, dirty/index state and
// per-file SHA-256 (raw bytes and LF-normalized text, i.e. the bytes git would store).
// evidence/manifest.json excludes itself. The exact-package verifier digest covers every
// byte including this manifest, so it is recorded outside the App (see evidence/README.md).
// Usage: node tests/manifest.cjs

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const {execFileSync} = require('node:child_process');

const appRoot = path.resolve(__dirname, '..');
const out = path.join(appRoot, 'evidence/manifest.json');
const TEXT = /\.(json|cjs|js|mjs|md|html|css|txt|sh)$/i;
const sha = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const git = args => { try { return execFileSync('git', args, {cwd: appRoot, encoding: 'utf8'}).trim(); } catch { return null; } };

const files = [];
(function walk(dir) {
  for (const entry of fs.readdirSync(dir, {withFileTypes: true}).sort((a, b) => a.name.localeCompare(b.name))) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) { walk(full); continue; }
    if (full === out) continue;
    const raw = fs.readFileSync(full);
    const rel = path.relative(appRoot, full).split(path.sep).join('/');
    files.push({path: rel, bytes: raw.length, sha256: sha(raw), ...(TEXT.test(entry.name) ? {sha256_lf: sha(raw.toString('utf8').replace(/\r\n/g, '\n'))} : {})});
  }
})(appRoot);

const revision = require('./revision.cjs').appRevision(appRoot);
const tree = sha(files.map(f => f.path + '\0' + (f.sha256_lf || f.sha256)).join('\n'));
const manifest = {schema: 'brightfold.delivery-manifest.v1', generated_at: new Date().toISOString(), app: 'apps/brightfold', app_version: require('../app.json').version,
  commit: revision.commit, commit_state: revision.state, commit_note: revision.note,
  parent_head: git(['rev-parse', 'HEAD']), parent_branch: git(['rev-parse', '--abbrev-ref', 'HEAD']),
  app_status: git(['status', '--porcelain', '--untracked-files=all', '--', '.'])?.split('\n').filter(Boolean).length + ' untracked/modified paths under apps/brightfold',
  index_entries_for_app: git(['diff', '--cached', '--name-only', '--', '.']) || '(none staged)',
  other_worktree_changes: (git(['status', '--porcelain', '--', ':(top)', ':(exclude,top)apps/brightfold']) || '(none)'),
  file_count: files.length, tree_digest_lf: tree, tree_digest_note: 'SHA-256 over "path\\0sha256_lf" lines (raw sha256 for binaries), excluding evidence/manifest.json', files};
fs.writeFileSync(out, JSON.stringify(manifest, null, 2) + '\n');
console.log('Manifest: ' + files.length + ' files, tree ' + tree + ', parent ' + manifest.parent_head);
