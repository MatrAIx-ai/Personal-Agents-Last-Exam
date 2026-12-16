'use strict';
// Build-time oracle for external scheduler changes. Never read a candidate's
// snapshot. Core independently applies these same events at their dated times.
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');

function replay(bench, seed, benchEvents) {
  const {applyEvent} = require(path.resolve(bench, 'plugin.cjs'));
  let data = structuredClone(seed), benchMiddle;
  assert.equal(benchEvents.length, 4);
  for (const [i, event] of benchEvents.entries()) {
    const opening = i < 2 ? '2026-08-11T09:00:00-04:00' : '2026-08-14T09:00:00-04:00';
    const after = i ? benchEvents[i - 1].at : '2026-08-10T09:00:00-04:00';
    assert(Date.parse(event.at) > Date.parse(after) && Date.parse(event.at) < Date.parse(opening));
    if (i === 2) assert(Date.parse(event.at) > Date.parse('2026-08-11T09:00:00-04:00'));
    assert.equal(event.operation, i % 2 ? 'benchline.job.script_submitted' : 'benchline.job.interrupted');
    const active = data.jobs.at(-1);
    if (!(i % 2)) {
      assert.equal(event.payload.job_id, active.id);
      assert.equal(active.stored_state, 'queued');
    }
    data = applyEvent({role: 'infra', virtual_now: event.at}, data, structuredClone(event));
    const job = data.jobs.at(-1);
    if (i % 2) {
      assert.equal(job.stored_state, 'queued');
      assert.notEqual(job.id, active.id);
      assert.equal(job.event_id, event.event_id);
      for (const key of ['owner_person_id', 'config_id', 'seed', 'script', 'partition_id']) {
        assert.equal(job[key], active[key]);
      }
      if (i === 1) benchMiddle = structuredClone(data);
    } else {
      assert.equal(job.stored_state, 'interrupted');
      assert.equal(job.interrupted_at, event.at);
    }
  }
  return {benchEvents, benchMiddle, benchFinal: data};
}

if (require.main === module) {
  const [bench, seed] = process.argv.slice(2);
  const result = replay(bench, JSON.parse(fs.readFileSync(seed, 'utf8')), JSON.parse(fs.readFileSync(0, 'utf8')));
  process.stdout.write(JSON.stringify(result));
}
module.exports = {replay};
