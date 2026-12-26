'use strict';

// Which App revision a piece of evidence was produced from. The HEAD commit is recorded only
// when every App file outside evidence/ is tracked and identical to HEAD; otherwise the
// evidence describes an uncommitted working copy and names its parent commit. Evidence/ is
// excluded because the evidence for commit A is written (and committed) after A.
// BRIGHTFOLD_HEAD marks a copied export (evidence/reproduce.sh), which has no git state of its own.

const {execFileSync} = require('node:child_process');
const path = require('node:path');

function appRevision(appRoot = path.resolve(__dirname, '..')) {
  if (process.env.BRIGHTFOLD_HEAD) {
    return {state: 'export', commit: null, parent_head: process.env.BRIGHTFOLD_HEAD,
      note: 'Exact copy of the App in a clean export of ' + process.env.BRIGHTFOLD_HEAD + '; see evidence/manifest.json for file hashes.'};
  }
  const git = args => execFileSync('git', args, {cwd: appRoot, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore']}).trim();
  let head;
  try { head = git(['rev-parse', 'HEAD']); } catch { return {state: 'unknown', commit: null, parent_head: null, note: 'No git checkout.'}; }
  let tracked = false;
  try { git(['ls-files', '--error-unmatch', '--', 'app.json', 'plugin.cjs', 'gui/src/app.js']); tracked = true; } catch { /* untracked */ }
  const changed = git(['status', '--porcelain', '--untracked-files=all', '--', '.', ':(exclude)evidence']).split('\n').filter(Boolean);
  if (tracked && changed.length === 0) {
    return {state: 'committed', commit: head, parent_head: head, last_app_commit: git(['log', '-1', '--format=%H', '--', '.', ':(exclude)evidence']),
      note: 'Every App file outside evidence/ is tracked and identical to ' + head + '.'};
  }
  return {state: 'uncommitted', commit: null, parent_head: head, changed_paths: changed.length,
    note: 'Uncommitted working copy on ' + head + ' (' + changed.length + ' App paths outside evidence/ untracked or modified); see evidence/manifest.json for file hashes.'};
}

module.exports = {appRevision};

if (require.main === module) console.log(JSON.stringify(appRevision(), null, 2));
