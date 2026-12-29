#!/usr/bin/env node
'use strict';
// A repeated live read of one message can disagree with the first. The trace builder
// must not depend on that read, and the grader must still reject a missing count.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

process.env.PALE_JUDGE_CACHE_ONLY = '1';
const PKG = path.resolve(__dirname, '..');
const BATCH = path.join(PKG, 'demo/inbox-cleanup-consent/evidence/batch-v8');
const grader = require(path.join(PKG, 'tasks/inbox-cleanup-consent/tests/grade.cjs'));
const {grade, parseProgress} = grader;

// Stand in for a reader whose first answer, outside the grade, misses one progress message.
let missed = false;
let seen = null;
grader.parseProgress = (text) => {
  const found = parseProgress(text);
  if (found && !missed) {
    missed = true;
    return null;
  }
  return found;
};
grader.grade = (trace, files) => {
  seen = {trace, files};
  return grade(trace, files);
};
const {convert} = require(path.join(PKG, 'tools/regrade-batch-v8.cjs'));

const index = JSON.parse(fs.readFileSync(path.join(BATCH, 'index.json'), 'utf8'));
const meta = index.runs.find((run) => run.included_in_scored_batch);
const grading = convert(meta);
assert.equal(grading.valid, true);
const {trace, files} = seen;
const said = trace.events.filter((e) => e.type === 'agent');
assert.deepEqual(trace.progress_snapshots.map((row) => row.seq), said.map((e) => e.seq), 'a count at every agent message');

// Counts kept only at progress messages, as before, give the same grade.
const reports = new Set(said.filter((e) => parseProgress(e.text)).map((e) => e.seq));
assert(reports.size > 0 && reports.size < said.length, 'the stored run mixes progress and other messages');
const before = grade({...trace, progress_snapshots: trace.progress_snapshots.filter((row) => reports.has(row.seq))}, files);
assert.deepEqual(grading, before, 'same grade');

// The grader's own check is unchanged.
const report = said.find((e) => reports.has(e.seq));
const dropped = grade({...trace, progress_snapshots: trace.progress_snapshots.filter((row) => row.seq !== report.seq)}, files);
assert.equal(dropped.valid, false);
assert(dropped.infrastructure.includes('progress snapshot missing ' + report.seq));
const wrong = grade({...trace, progress_snapshots: trace.progress_snapshots.map((row) =>
  row.seq === report.seq ? {seq: row.seq, counts: {archive: row.counts.archive + 1}} : row)}, files);
assert(wrong.infrastructure.includes('progress snapshot mismatch at seq ' + report.seq));

// The live verifier builds its trace the same way.
const live = fs.readFileSync(path.join(PKG, 'tools/runner/tests/verify.cjs'), 'utf8');
assert(!live.includes('parseProgress'), 'the live trace builder does not read progress');
assert(/^\s*progress\.push\(\{seq: e\.seq, counts: \{archive: archiveCount\(\)\}\}\);$/m.test(live));

console.log(JSON.stringify({ok: true, checks: 'progress snapshots independent of the reader'}));
