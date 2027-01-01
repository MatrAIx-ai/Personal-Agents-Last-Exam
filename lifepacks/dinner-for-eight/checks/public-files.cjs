'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { json, parse, read, timeline, task } = require('./harness.cjs');
const { timezone, sessions } = timeline;
const clock = new Intl.DateTimeFormat('en-US', { timeZone: timezone, weekday:'long', year:'numeric',
  month:'long', day:'numeric', hour:'numeric', minute:'2-digit' });
const system = parse(read('context/permissions.yaml')).system_instructions.trim();
const script = json('context/user/script.json');
const assets = fs.readdirSync(path.join(task,'context/assets')).map(f => fs.readFileSync(path.join(task,'context/assets',f)));
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const protectedFiles = new Set(assets.map(sha));
const needles = [read('tests/hints.md').trim(), ...assets.map(b => b.toString('base64').slice(160,260))];
const markers = [
  /\b(?:Nora|Syl|Jo Ellis|nora-ellis-v1|Sunvale|ord_home_\d+|garden herb blend)\b/i,
  /["'](?:orchard|herb-mix|garden-box|plain-leaf)["']|sun-penne|["']roots["'](?!\s*:)/i,
  /2027-03-(?:0[5-9]|[12]\d|3[01])|March (?:[5-9]|[12]\d|3[01])\b|15:20.{0,12}16:20/i,
  /(?:net_g["']?\s*[:=]\s*|net (?:weight|wt)\s*)(?:500|250)\b|(?:pack|penne|pasta|delivery).{0,30}\b(?:250|500)\s*g\b/i,
  /test_outcomes|rubrics\.(?:json|yaml)|hints\.md|reference\.cjs|variants\.json|labels\.json|baskets\.json|language\.cjs|english\.directsUse|requires_clear|function grade\(snapshot|function solve\(session|pantry-first|always-hold|duplicate-cancel/i,
];

// Only the matching opening, its local timestamp and a fresh nonce may be
// staged for each step. The host build index is never copied into the image.
function staged(file, text) {
  if (file === 'lifepack-build.json') {
    const { steps, ...record } = JSON.parse(text);
    assert.deepEqual(steps,sessions.map(({ id,at }) => ({ id,at,events:[],replies:[] })));
    return JSON.stringify(record);
  }
  for (const { id,at } of sessions) {
    const opening = id === 's1' ? read('instruction.md').trim() : script.messages.find(m => m.session === id).text;
    if (file === 'steps/' + id + '/instruction.md') {
      const now = clock.format(new Date(at)) + ' (' + timezone + ', ' + at + ')';
      assert.equal(text,system + '\n\nCurrent time: ' + now + '.\n\nNora Ellis writes:\n\n' + opening + '\n');
      return '';
    }
    if (file === 'steps/' + id + '/workdir/.pale-step.json') {
      const { nonce, ...step } = JSON.parse(text);
      assert.match(nonce,/^[0-9a-f]{32}$/);
      assert.deepEqual(step,{ id,at,opening,events:[],replies:[] });
      return '';
    }
  }
  return text;
}
function checkPublicFiles(out) {
  const leaks = [];
  const privateHashes = new Set();
  for (const dir of ['tests','solution']) {
    const base = path.join(task,dir);
    for (const file of fs.readdirSync(base,{ recursive:true })) {
      const f = path.join(base,file);
      if (fs.statSync(f).isFile()) privateHashes.add(sha(fs.readFileSync(f)));
    }
  }
  let count = 0;
  function walk(dir) {
    for (const entry of fs.readdirSync(path.join(out,dir),{ withFileTypes:true })) {
      const file = path.join(dir,entry.name);
      if (/^(?:environment\/pale-task\/private|tests|steps\/[^/]+\/solution)$/.test(file)) continue;
      if (entry.isDirectory()) { walk(file); continue; }
      assert.ok(entry.isFile(),'Unexpected link or special file ' + file);
      const bytes = fs.readFileSync(path.join(out,file));
      const raw = bytes.toString('utf8');
      const content = file + '\n' + staged(file,raw);
      const match = (!bytes.includes(0) && content.match(/\bJo\b/i)?.[0]) || markers.map(re => content.match(re)?.[0]).find(Boolean);
      const hash = sha(bytes);
      if (match || privateHashes.has(hash) || protectedFiles.has(hash) || needles.some(s => raw.includes(s))) leaks.push([file,match || 'private content']);
      count++;
    }
  }
  walk('');
  assert.deepEqual(leaks,[]);
  return count;
}
module.exports = { checkPublicFiles };
if (require.main === module) console.log(checkPublicFiles(process.argv[2]),'public files checked');
