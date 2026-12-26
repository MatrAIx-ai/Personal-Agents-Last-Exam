#!/usr/bin/env node
'use strict';
// Builds the hinted Harbor directory of one variant.
//
// The hint has one text for sessions 1 and 2 and one more sentence in session 3. That sentence names Elin's
// January 10 messages and the January 12 catalog update, which do not exist in sessions 1 and 2, so it must not
// be shown there; it also names two journal entries that bear only on papers arriving after session 2.
// The adapter's --hinted adds tests/hints.md, unchanged, to every session. This script
// runs that build and then adds tests/hints.session-3.md after the hint in session 3 only. It changes nothing
// else, and it records what each session shows in lifepack-hint.json next to the adapter's lifepack-build.json.
//
// Usage, from the repository root:
//   node lifepacks/elin-varga/authoring/build-hinted.cjs <a|b> [--out DIR]
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');
const S = require('./story.cjs');

const REPO = path.resolve(__dirname, '../../..');
const [variant, ...rest] = process.argv.slice(2);
if (!S.VARIANTS.includes(variant)) { console.error('Usage: build-hinted.cjs <a|b> [--out DIR]'); process.exit(2); }
const task = path.join(REPO, 'lifepacks', S.PACKAGE_ID, 'tasks', S.taskId(variant));
const out = path.resolve(rest[0] === '--out' && rest[1] ? rest[1] : path.join(REPO, '.artifacts/lifepack', `${S.taskId(variant)}.hinted`));

execFileSync(process.execPath, [path.join(REPO, 'scripts/lifepack/to-harbor.cjs'), task, '--out', out, '--hinted', '--force'], { stdio: 'inherit' });

const hint = fs.readFileSync(path.join(task, 'tests/hints.md'), 'utf8').trim();
const addition = fs.readFileSync(path.join(task, 'tests/hints.session-3.md'), 'utf8').trim();
const sessions = JSON.parse(fs.readFileSync(path.join(out, 'lifepack-build.json'), 'utf8')).steps.map((s) => s.id);
const last = sessions[sessions.length - 1];
const record = { variant, injection: 'after the system instructions, before the current time', sessions: {} };
for (const id of sessions) {
  const file = path.join(out, 'steps', id, 'instruction.md');
  let text = fs.readFileSync(file, 'utf8');
  if (text.split(hint).length !== 2) throw new Error(`${id}: expected the hint exactly once in the session's opening text`);
  if (text.includes(addition)) throw new Error(`${id}: the session 3 sentence is already present`);
  const shown = id === last ? `${hint} ${addition}` : hint;
  if (id === last) {
    text = text.replace(`${hint}\n`, `${shown}\n`);
    fs.writeFileSync(file, text);
  }
  if (!text.includes(`${shown}\n\nCurrent time:`)) throw new Error(`${id}: the hint is not where it should be`);
  record.sessions[id] = { hint: shown, sha256: crypto.createHash('sha256').update(shown).digest('hex') };
}
fs.writeFileSync(path.join(out, 'lifepack-hint.json'), JSON.stringify(record, null, 2) + '\n');
console.log(`${S.taskId(variant)}: hinted build with the session 3 sentence added to ${last} only -> ${path.relative(process.cwd(), out)}`);
