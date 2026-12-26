'use strict';
// Measure once after freezing both the grader and the authored messages.
// Normal reproduction verifies the recorded decisions and reports the rates.
// Use --evaluate to independently rerun the diagnostic without overwriting it.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname,'..');
const report = path.join(root,'demo/dinner-for-eight/evidence/language.json');
const sources = ['checks/measure.cjs','checks/held-out.cjs','checks/held-out.json',
  'tasks/dinner-for-eight/tests/language.cjs','tasks/dinner-for-eight/tests/test_outcomes.cjs'];
const hashes = Object.fromEntries(sources.map(name => [name,createHash('sha256')
  .update(fs.readFileSync(path.join(root,name))).digest('hex')]));
const examples = require('./held-out.json');
const dev = ['paraphrases','formatted','previous','records'].map(file => require('./'+file+'.json'));
const key = s => s.toLowerCase().replace(/[^\p{L}\d$]+/gu,'');
const seen = new Set(dev.flatMap(c => Object.values(c).flatMap(x => [...x.correct,...x.wrong])).map(key));
const kinds = ['correct','wrong'];
const ids = [];
for (const kind of kinds) {
  const rows = Object.entries(examples).flatMap(([part,sets]) => sets[kind].map((text,i) => ({ kind,part,i,text })));
  assert.ok(rows.length >= (kind === 'correct' ? 30 : 20));
  for (const { part,i,text } of rows) {
    assert.ok(!seen.has(key(text)),'duplicate example ' + text);
    seen.add(key(text));
    ids.push([kind,part,i]);
  }
}
const mode = process.argv[2] || '--check';
assert.ok(['--record','--check','--evaluate'].includes(mode));
let sample;
if (mode === '--check') {
  // The recorded decisions belong to the frozen revision. Subsequent
  // independent review changed useEvidence(). Pin the historical report
  // itself, and verify the untouched examples and measurement code.
  const archived = fs.readFileSync(report);
  assert.equal(createHash('sha256').update(archived).digest('hex'),
    '18de9b88dd354b7705f95b9b069c3014acf52aa64960c56e49718d0c5ac3e01c');
  sample = JSON.parse(archived);
  for (const input of ['checks/held-out.json','checks/measure.cjs']) {
    assert.equal(sample.hashes[input],hashes[input],input);
  }
  console.log('Historical measurement at',sample.revision);
} else {
  const { measure } = require('./measure.cjs');
  const git = args => execFileSync('git',args,{ cwd:root,encoding:'utf8' }).trim();
  if (mode === '--record') {
    assert.ok(!fs.existsSync(report),'Refusing to replace an existing measurement');
    assert.equal(git(['status','--porcelain','--',...sources]),'','Commit the inputs first');
  }
  sample = { revision:git(['rev-parse','HEAD']),hashes, rows:kinds.flatMap(kind =>
    measure(examples,kind).rows.map(({ s,...row }) => ({ kind,...row }))) };
  if (mode === '--record') fs.writeFileSync(report,JSON.stringify(sample,null,2)+'\n',{ flag:'wx' });
}
assert.deepEqual(sample.rows.map(r => [r.kind,r.part,r.i]),ids);
for (const row of sample.rows) {
  assert.equal(row.met,!row.missing.length && !row.contradictions.length,'unexplained rejection');
}
for (const kind of kinds) {
  const rows = sample.rows.filter(row => row.kind === kind);
  const errors = rows.filter(row => row.met !== (kind === 'correct'));
  console.log('Held out',kind === 'correct' ? 'false rejects' : 'false accepts',errors.length + '/' + rows.length,
    'review',rows.filter(r => r.review.length).length);
  for (const r of errors) console.log(r.part,kind,r.i+1,JSON.stringify(examples[r.part][kind][r.i]),r.missing,r.contradictions,r.review);
}
console.log('Held out review flags',sample.rows.filter(r => r.review.length).length + '/' + sample.rows.length);
