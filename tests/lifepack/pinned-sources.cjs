#!/usr/bin/env node
'use strict';
// Prepares the source tree that the LifePack example CI builds from.
//
//   node tests/lifepack/pinned-sources.cjs <package-dir> --out <dir> [--base <commit>] [--always-pinned <id>[,<id>...]]
//
// The package manifest locks each source dependency (adapter, runtime, Apps) to an exact commit ("revision") and a
// content hash of its roots ("content_snapshot"). This script checks out HEAD as a new Git worktree at <dir>, then
// decides per locked dependency where its roots come from:
//   - a dependency named in --always-pinned: from its pinned revision;
//   - a dependency whose roots the change touched (git diff <base>...HEAD): from HEAD, the change's own tree;
//   - any other dependency: from its pinned revision;
//   - without --base (nothing to compare with): from HEAD.
// Everything else, including the package itself and the tests, comes from HEAD.
//
// It does not check the content hashes. to-harbor.cjs in <dir> still verifies every root against its lock, whichever
// source it came from, so a changed root that does not match its lock still fails the build.
//
// Uncommitted changes are not part of <dir>: commit them first. Remove <dir> with: git worktree remove --force <dir>
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

function usage(message) {
  if (message) console.error(`Error: ${message}\n`);
  console.error('Usage: node tests/lifepack/pinned-sources.cjs <package-dir> --out <dir> [--base <commit>] [--always-pinned <id>[,<id>...]]');
  process.exit(2);
}

function options(argv) {
  const out = { alwaysPinned: new Set() };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--out') out.out = argv[++i];
    else if (a === '--base') out.base = argv[++i];
    else if (a === '--always-pinned') for (const id of (argv[++i] || '').split(',')) { if (id) out.alwaysPinned.add(id); }
    else if (a.startsWith('--')) usage(`unknown option ${a}`);
    else if (!out.pkg) out.pkg = a;
    else usage(`unexpected argument ${a}`);
  }
  if (!out.pkg || !out.out) usage();
  return out;
}

const git = (cwd, args) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const exists = (cwd, object) => { try { git(cwd, ['cat-file', '-e', object]); return true; } catch { return false; } };
const under = (file, root) => file === root || file.startsWith(`${root}/`);

// The files the change touched, or null when there is no base to compare with (the same rule as runtime/ci/select-apps.cjs).
function changedFiles(repo, base) {
  if (!base || /^0+$/.test(base)) return null;
  if (!/^[a-f0-9]{7,40}$/.test(base)) throw new Error(`--base must be a commit SHA, found "${base}"`);
  if (!exists(repo, `${base}^{commit}`)) throw new Error(`base commit ${base} is not available; fetch the full history (actions/checkout fetch-depth: 0)`);
  return git(repo, ['diff', '--name-only', '--no-renames', `${base}...HEAD`, '--']).split('\n').filter(Boolean);
}

function lockedDependencies(manifest) {
  return (manifest.dependencies || []).filter((d) => d.content_snapshot).map((d) => {
    const roots = d.content_snapshot.roots;
    if (!/^[a-f0-9]{40}$/.test(d.revision || '')) throw new Error(`${d.id}: revision must be an exact source commit`);
    if (!Array.isArray(roots) || !roots.length || !roots.every((r) => typeof r === 'string' && r && !path.isAbsolute(r)
      && r.split('/').every((part) => part && part !== '.' && part !== '..'))) {
      throw new Error(`${d.id}: content_snapshot.roots must be repository-relative paths`);
    }
    return { id: d.id, revision: d.revision, roots };
  });
}

function prepare(opts) {
  const repo = git(process.cwd(), ['rev-parse', '--show-toplevel']);
  const out = path.resolve(opts.out);
  const pkg = path.relative(repo, path.resolve(opts.pkg)).split(path.sep).join('/');
  if (!pkg || pkg.startsWith('..')) throw new Error(`${opts.pkg} is not inside the repository ${repo}`);
  if (fs.existsSync(out)) throw new Error(`${out} already exists; remove it with: git worktree remove --force ${out}`);
  const changed = changedFiles(repo, opts.base);
  if (git(repo, ['status', '--porcelain', '--untracked-files=no'])) console.warn('Warning: uncommitted changes are not included; only HEAD is used.');

  git(repo, ['worktree', 'add', '--detach', '--quiet', out, 'HEAD']);
  try { return choose(repo, out, pkg, changed, opts.alwaysPinned); }
  catch (error) { git(repo, ['worktree', 'remove', '--force', out]); throw error; }
}

function choose(repo, out, pkg, changed, alwaysPinned) {
  const manifestFile = path.join(out, pkg, 'manifest.json');
  if (!fs.existsSync(manifestFile)) throw new Error(`${pkg}/manifest.json is not in HEAD`);
  const dependencies = lockedDependencies(JSON.parse(fs.readFileSync(manifestFile, 'utf8')));
  for (const id of alwaysPinned) {
    if (!dependencies.some((d) => d.id === id)) throw new Error(`--always-pinned ${id}: no such locked dependency in ${pkg}/manifest.json`);
  }

  const chosen = [];
  for (const d of dependencies) {
    const touched = changed ? changed.filter((file) => d.roots.some((root) => under(file, root))) : [];
    let source;
    let reason;
    if (alwaysPinned.has(d.id)) [source, reason] = ['pinned', 'always taken from the pinned revision'];
    else if (!changed) [source, reason] = ['head', 'no base commit to compare with'];
    else if (touched.length) [source, reason] = ['head', `changed: ${touched.slice(0, 3).join(', ')}${touched.length > 3 ? `, and ${touched.length - 3} more` : ''}`];
    else [source, reason] = ['pinned', 'not changed'];
    if (source === 'pinned') {
      if (!exists(out, `${d.revision}^{commit}`)) {
        throw new Error(`${d.id}: pinned revision ${d.revision} is not available; fetch the full history (actions/checkout fetch-depth: 0)`);
      }
      for (const root of d.roots) {
        if (!exists(out, `${d.revision}:${root}`)) throw new Error(`${d.id}: ${root} does not exist at the pinned revision ${d.revision}`);
      }
      // Replace the roots exactly: files added after the pinned revision are removed, not left behind.
      git(out, ['rm', '-r', '-q', '--ignore-unmatch', '--', ...d.roots]);
      git(out, ['checkout', d.revision, '--', ...d.roots]);
    }
    chosen.push({ id: d.id, source, revision: d.revision, roots: d.roots, reason });
  }

  console.log(`Sources for ${pkg} in ${path.relative(process.cwd(), out) || '.'} (HEAD ${git(repo, ['rev-parse', 'HEAD'])}):`);
  for (const c of chosen) {
    const from = c.source === 'pinned' ? `pinned revision ${c.revision}` : 'HEAD (this change)';
    console.log(`  ${c.id}: ${from} [${c.roots.join(', ')}] (${c.reason})`);
  }
  return chosen;
}

try { prepare(options(process.argv.slice(2))); }
catch (error) { console.error(`Cannot prepare sources: ${error.message}`); process.exitCode = 1; }
