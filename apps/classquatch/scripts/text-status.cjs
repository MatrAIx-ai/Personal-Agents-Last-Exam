'use strict';
// Lists text-bank entries that are missing or stale against their briefs (data/prompts/<course>.json vs data/text/<course>.json).
// A bank entry is current when it is `authored` or its brief_sha256 equals the brief's sha256; anything else is generated with
// the [draft] development fallback. Drafted entries are written as {text, source:"drafted", model, brief_sha256}
// (quiz questions: {prompt, choices[], answer?, source, model, brief_sha256}).
//   node scripts/text-status.cjs [--course <course_id>] [--json] [--limit N]
const fs = require('node:fs'), path = require('node:path');
const {root, readJson, jsonFiles, arg, has} = require('./lib.cjs');
const prompts = path.join(root, 'data/prompts'), bankDir = path.join(root, 'data/text');
const only = arg('--course'), asJson = has('--json'), limit = Number(arg('--limit') || Infinity);
const out = [];
for (const name of jsonFiles(prompts)) {
  const p = readJson(path.join(prompts, name));
  if (only && p.course_id !== only) continue;
  const bankFile = path.join(bankDir, p.course_id + '.json'), entries = fs.existsSync(bankFile) ? readJson(bankFile).entries || {} : {};
  const missing = [], stale = [];
  let words = 0;
  for (const b of p.briefs) {
    const e = entries[b.brief_id];
    if (!e) missing.push(b);
    else if (e.source !== 'authored' && e.brief_sha256 !== b.sha256) stale.push(b);
    if (!e || (e.source !== 'authored' && e.brief_sha256 !== b.sha256)) words += b.words ? Math.round((b.words[0] + b.words[1]) / 2) : 30;
  }
  const orphans = Object.keys(entries).filter(id => !p.briefs.some(b => b.brief_id === id));
  out.push({course_id:p.course_id, code:p.code, briefs:p.briefs.length, current:p.briefs.length - missing.length - stale.length, missing, stale, orphans, words_to_draft:words});
}
if (asJson) {
  console.log(JSON.stringify(out.map(x => ({...x, missing:x.missing.slice(0, limit), stale:x.stale.slice(0, limit)})), null, 1));
} else {
  let total = 0;
  for (const x of out) {
    total += x.missing.length + x.stale.length;
    console.log(x.course_id + ' (' + x.code + '): ' + x.current + '/' + x.briefs + ' current, ' + x.missing.length + ' missing, ' + x.stale.length + ' stale, ' + x.orphans.length + ' orphaned, ~' + x.words_to_draft + ' words to draft');
    for (const b of [...x.missing, ...x.stale].slice(0, limit)) console.log('  ' + (x.stale.includes(b) ? 'stale   ' : 'missing ') + b.brief_id + ' [' + b.kind + (b.words ? ' ' + b.words.join('-') + ' words' : '') + (b.lang !== 'en' ? ' ' + b.lang : '') + '] ' + b.about);
  }
  console.log('Total entries to draft: ' + total + '.');
}
