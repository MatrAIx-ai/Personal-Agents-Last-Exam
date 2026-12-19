'use strict';

// Shared by the GUI evidence scripts (browser.cjs, layout.cjs): which files and commit the pages come from, and the
// seeds the runs load through Infra.

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const {execFileSync} = require('node:child_process');

const appRoot = path.resolve(__dirname, '..');
const repo = path.resolve(appRoot, '../..');
const runtime = process.env.PALE_RUNTIME_ROOT || path.join(repo, 'runtime');
const sha = file => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');

// Package digest over every file except evidence/: identifies exactly which pages were exercised. The same digest as
// the replay reports and the evidence index (examples/replay.cjs digestTree), so one value names the package.
function packageDigest() {
  const {sha256, files} = require('../examples/replay.cjs').digestTree(appRoot);
  return {files, sha256};
}

// Which commit the pages come from, by read-only git. Without git, TABLEROUND_BASELINE declares the baseline.
function revision() {
  const git = (cwd, ...args) => execFileSync('git', ['--no-optional-locks', ...args], {cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore']});
  try {
    const top = path.resolve(git(appRoot, 'rev-parse', '--show-toplevel').trim());
    const head = git(top, 'rev-parse', 'HEAD').trim();
    const rel = p => path.relative(top, path.resolve(p)).split(path.sep).join('/');
    if (!git(top, 'ls-files', '--', rel(appRoot) + '/app.json').trim()) throw new Error('package not tracked here');
    const checked = [rel(appRoot), ':(exclude)' + rel(appRoot) + '/evidence'];
    if (!rel(runtime).startsWith('..')) checked.push(rel(runtime));
    const changed = git(top, 'status', '--porcelain', '--untracked-files=all', '--', ...checked).split('\n').filter(Boolean).map(line => line.slice(3));
    return changed.length ? {state: 'uncommitted', commit: null, parent: head, changed} : {state: 'committed', commit: head};
  } catch {
    return {state: 'no-git', commit: null, baseline: process.env.TABLEROUND_BASELINE || null,
      note: 'Archive export without git. The baseline is declared by TABLEROUND_BASELINE; the package digest identifies the exact files.'};
  }
}

function scenarioSeed(id) {
  const file = path.join(appRoot, 'fixtures/scenarios', id + '.json');
  const f = JSON.parse(fs.readFileSync(file, 'utf8'));
  return {label: 'fixtures/scenarios/' + id + '.json', sha256: sha(file), data: f.data, binding: f.binding, virtual_now: f.virtual_now};
}

// The four half-year partitions of the synthetic two-year history (fixtures/history) loaded as one seed, so lists
// and pagination are exercised against the whole delivered history.
function historySeed() {
  const ids = ['2025h1', '2025h2', '2026h1', '2026h2'];
  const parts = ids.map(id => JSON.parse(fs.readFileSync(path.join(appRoot, 'fixtures/history/partitions', id + '.json'), 'utf8')));
  const last = parts[parts.length - 1];
  return {label: 'fixtures/history/partitions/{' + ids.join(',') + '}.json (editions and public events concatenated)',
    sha256: ids.map(id => sha(path.join(appRoot, 'fixtures/history/partitions', id + '.json'))).join(','),
    data: {...last.data, editions: parts.flatMap(p => p.data.editions), public_events: parts.flatMap(p => p.data.public_events)}, binding: last.binding, virtual_now: last.as_of};
}

// Pairs the gui-layout-compare skill flags as "more alike the reference page X (S): check that this pair shows the
// same page", read from its text output (layout-compare.txt), each with the answer recorded for that pair in
// tests/reference-pages.json (`skill_flag`). A flag without an answer is an error: every flag must be answered.
function skillFlags(text, pages) {
  const flags = [];
  let pair = null;
  for (const line of String(text).split(/\r?\n/)) {
    const head = line.match(/^(\S+)\s+[0-9.]+\s+\(/);
    if (head) pair = head[1];
    const m = line.match(/more alike the reference page (\S+) \(([0-9.]+)\): (.*)$/);
    if (m && pair) {
      const page = pages.find(p => p.name === pair);
      if (!page || !page.skill_flag) throw new Error('layout pair ' + pair + ' is flagged by the skill (' + m[0].trim() + ') but tests/reference-pages.json records no skill_flag answer');
      flags.push({pair, other: m[1], score: Number(m[2]), note: m[0].trim(), answer: page.skill_flag});
    }
  }
  return flags;
}

module.exports = {appRoot, repo, runtime, sha, packageDigest, revision, scenarioSeed, historySeed, skillFlags};
