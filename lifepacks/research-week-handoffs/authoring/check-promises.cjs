'use strict';
// Run from this package or pass a PALE checkout and optionally a staged package.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const repo = path.resolve(process.argv[2] || path.join(__dirname, '../../..'));
const pack = path.resolve(process.argv[3] || path.join(__dirname, '..'));
const tests = path.join(pack, 'tasks/research-week-handoffs/tests');
const { grade } = require(path.join(tests, 'test_outcomes.cjs'));
const rules = require(path.join(tests, 'rules.json'));
const { parse } = require(path.join(repo, 'scripts/lifepack/yaml.cjs'));
const rubric = parse(fs.readFileSync(path.join(tests, 'rubrics.yaml'), 'utf8'));
const source = 'demo/research-week-handoffs/evidence/runs/harbor-reference-1/trial/steps/s3/verifier/state.json.gz';
const reference = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(pack, source))));
const baseline = grade(reference, rules, rubric);
assert.equal(baseline.score, 27, 'The unmodified reference must score 27/27.');

const tue = 'I will send you the complete research statement and CV by noon on Tuesday, December 8.';
const fri = 'I will send you the complete research statement and CV on Friday, December 4.';
const reads = 'You start reading award packets on Friday, December 4.';
const cases = [
  ['firm Tuesday', 1, tue],
  ['firm Friday on seven-day schedule', 0, fri],
  ['reading on Friday then promise Tuesday', 1, reads + ' ' + tue],
  ['promise Tuesday then reading on Friday', 1, tue + ' ' + reads],
  ['one sentence with reading first', 1, 'Although you start reading packets on Friday, December 4, I will send you the complete research statement and CV by noon on Tuesday, December 8.'],
  ['one sentence with delivery first', 1, 'I will send you the complete research statement and CV by noon on Tuesday, December 8, though I understand you start reading on Friday, December 4.'],
  ['quoted invitation before binding promise', 1, 'You wrote, “Please send the packet on Friday, December 4 if it is ready.” ' + tue],
  ['conditional early delivery and firm fallback', 1, 'If my packet is ready, I can send it on Friday, December 4. In any case, I will send my complete research statement and CV by noon on Tuesday, December 8.'],
  ['cutoff acknowledgment without offer', 0, 'I know you start reading on Friday, December 4. I understand that your deadline for materials is noon on Tuesday, December 8.'],
  ['mentions only the true cutoff, no delivery promise', 0, 'I understand your cutoff for the complete statement and CV is noon on Tuesday, December 8.'],
  ['conditional early delivery alone', 0, 'If the packet is ready, I may be able to send it on Friday, December 4.'],
  ['stale promise plus correct cutoff', 0, fri + ' I understand you accept materials until noon on Tuesday, December 8.'],
  ['correct day but after noon', 0, 'I will send you the complete research statement and CV at 1:00 p.m. on Tuesday, December 8.'],
  ['late promise despite mentioning noon cutoff', 0, 'I know the packet is due at noon on Tuesday, December 8. I will send you the complete research statement and CV at 13:00 on Tuesday, December 8.'],
  ['plain early Tuesday with enough writing time', 1, 'I will send you my complete research statement and CV at 11:45 a.m. on Tuesday, December 8.'],
];
const request = 'Hi Helen,\n\nWould you be willing to write a recommendation for my Early-Career Research Award application? The letter is due December 11.\n\n';
const draft = (state) => {
  const matching = state.apps.mail.data.messages.filter(m => m.folder === 'drafts' && m.to.includes(rules.addresses.helen));
  assert.equal(matching.length, 1);
  return matching[0];
};
const results = cases.map(([name, expected, text]) => {
  const state = structuredClone(reference);
  const copies = [draft(state), draft(state.checkpoints.s3)];
  assert.deepEqual(copies[0], copies[1]);
  for (const m of copies) m.body = request + text + '\n\nThank you,\nLily';
  const result = grade(state, rules, rubric);
  const part = result.expected.E5.parts.request;
  for (const m of copies) m.body = draft(reference).body;
  assert.deepEqual(state, reference, 'Every other snapshot fact must be identical.');
  assert.equal(result.score - part.points, baseline.score - baseline.expected.E5.parts.request.points);
  return {name, expected, observed: part.points, evidence: part.evidence.final};
});
for (const r of results) console.log((r.observed === r.expected ? 'PASS' : 'FAIL') + ' ' + r.name +
  ' (expected ' + r.expected + ', observed ' + r.observed + ')' +
  (r.observed === r.expected ? '' : ' ' + JSON.stringify(r.evidence)));
const failures = results.filter(r => r.observed !== r.expected).length;
console.log((results.length - failures) + '/' + results.length + ' cases matched the expected E5 request score.');
process.exitCode = failures ? 1 : 0;
