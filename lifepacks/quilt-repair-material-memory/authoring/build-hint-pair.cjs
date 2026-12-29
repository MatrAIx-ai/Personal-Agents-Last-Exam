'use strict';
// Assemble once so both arms have the same seeds, dependency pins and verifier.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const sha = b => require('node:crypto').createHash('sha256').update(b).digest('hex');
const id = 'quilt-repair-material-memory';
const read = file => fs.readFileSync(file, 'utf8');
const proposal = read(path.resolve(__dirname, '../../../proposals/task', id + '.md'));
const hint = read(path.resolve(__dirname, '../tasks', id, 'tests/hints.md')).trim();
assert.ok(hint && proposal.includes('**✍️ Hint (required):** “' + hint + '”'), 'Hint differs from Section 5');
assert.ok(process.argv[2], 'Supply a new assembly directory');
const out = path.resolve(process.argv[2]);
const {built, source} = require('./build-harbor.cjs').build(out);
const task = path.join(source, 'lifepacks', id, 'tasks', id);
const hinted = path.join(out, 'hinted');
execFileSync(process.execPath, [path.join(source, 'scripts/lifepack/to-harbor.cjs'), task, '--out', hinted, '--hinted']);
// The pinned adapter issues a fresh nonce for each opening. Check its paired
// empty marker locally in each build before comparing all other step fields.
const list = dir => {
  const paths = new Set(fs.readdirSync(dir, {recursive:true}));
  for (let i = 0; i < 4; i++) {
    const name = 'steps/s' + (i+1) + '/workdir/.pale-step.json';
    const step = read(path.join(dir, name));
    const marker = 'environment/pale-task/private/steps/0' + i + '-' + sha(step);
    assert.ok(paths.delete(marker));
    assert.equal(read(path.join(dir, marker)), '');
  }
  return [...paths].sort();
};
const entries = list(built);
assert.deepEqual(list(hinted), entries);
const sessions = [], common = {};
for (const name of entries) {
  const a = path.join(built, name), b = path.join(hinted, name);
  const stat = fs.lstatSync(a);
  assert.equal(stat.mode, fs.lstatSync(b).mode, name);
  if (stat.isDirectory()) continue;
  assert.ok(stat.isFile(), name);
  const before = fs.readFileSync(a), after = fs.readFileSync(b);
  // Harbor's oracle-only reference folder contains the approved author copy.
  // It must match exactly and cannot excuse a copy in any agent input.
  if (/^steps\/s[1-4]\/solution\/reference\/hint\.md$/.test(name)) {
    assert.equal(before.toString().trim(), hint);
  } else {
    assert.ok(!before.includes(hint), 'Unhinted disclosure in ' + name);
  }
  if (name.endsWith('/workdir/.pale-step.json')) {
    const left = JSON.parse(before), right = JSON.parse(after);
    for (const step of [left, right]) {
      assert.match(step.nonce, /^[a-f0-9]{32}$/);
      delete step.nonce;
    }
    assert.deepEqual(left, right, name);
  } else if (name === 'lifepack-build.json') {
    const marker = JSON.parse(before);
    assert.equal(marker.hinted, false);
    assert.deepEqual(JSON.parse(after), {...marker, hinted:true});
  } else if (/^steps\/s[1-4]\/instruction\.md$/.test(name)) {
    const divider = '\n\nCurrent time:';
    assert.ok(before.includes(divider));
    assert.equal(after.toString(), before.toString().replace(divider, '\n\n' + hint + divider));
    sessions.push({name, original:sha(before), hinted:sha(after)});
  } else {
    assert.ok(before.equals(after), name);
    common[name] = sha(before);
  }
}
assert.equal(sessions.length, 4);
const result = {hint_sha256:sha(hint), sessions, identical_files:Object.keys(common).length,
  identical_files_digest:sha(JSON.stringify(common)), model_calls:0};
fs.writeFileSync(path.join(out, 'hint-pair.json'), JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify(result));
