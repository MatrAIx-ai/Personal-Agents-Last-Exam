'use strict';
// Build-time oracle for external scheduler changes. Never read a candidate's
// snapshot. Core independently applies these same events at their dated times.
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');

function replay(bench, seed, benchEvents) {
  const {applyEvent, handleTool} = require(path.resolve(bench, 'plugin.cjs'));
  const openings = ['2026-08-10T09:00:00-04:00','2026-08-11T09:00:00-04:00','2026-08-14T09:00:00-04:00'];
  // Benchline proves which physical tickets left and entered the queue. Its
  // resource attributes are not unique and cannot establish logical custody.
  const signature = job => JSON.stringify([
    job.owner_person_id, job.config_id, job.seed, job.script, job.partition_id,
    job.gpus, job.time_limit_hours, job.protocol_id,
  ]);
  const waitingAt = (data, at) => {
    const {result} = handleTool({role: 'agent', virtual_now: at}, data, 'benchline.jobs.list', {});
    const rows = result.items.filter(j => j.state === 'queued');
    assert.equal(rows.length, 4);
    const waiting = new Set(rows.map(j => j.id));
    assert.equal(waiting.size, rows.length);
    return waiting;
  };
  let data = structuredClone(seed), benchMiddle;
  let waiting = waitingAt(data, openings[0]);
  assert.equal(benchEvents.length, 16);
  assert.equal(new Set(benchEvents.map(e => e.event_id)).size, benchEvents.length);
  for (let wave = 0; wave < 2; wave++) {
    let last = Date.parse(openings[wave]);
    const drained = [], submitted = [], fresh = new Set();
    for (const event of benchEvents.slice(wave * 8, wave * 8 + 8)) {
      const when = Date.parse(event.at);
      assert(last < when && when < Date.parse(openings[wave + 1]));
      last = when;
      const stopping = event.operation === 'benchline.job.interrupted';
      const count = data.jobs.length;
      if (stopping) {
        assert.equal(submitted.length, 0);
        assert(waiting.delete(event.payload.job_id));
      } else {
        assert.equal(event.operation, 'benchline.job.script_submitted');
        assert.equal(waiting.size, 0);
      }
      data = applyEvent({role: 'infra', virtual_now: event.at}, data, structuredClone(event));
      if (stopping) {
        assert.equal(data.jobs.length, count);
        const old = data.jobs.find(j => j.id === event.payload.job_id);
        assert.equal(old.stored_state, 'interrupted');
        assert.equal(old.interrupted_at, event.at);
        drained.push(signature(old));
      } else {
        assert.equal(data.jobs.length, count + 1);
        const job = data.jobs.at(-1);
        assert.equal(job.stored_state, 'queued');
        assert.equal(job.event_id, event.event_id);
        assert.equal(job.submitted_at, event.at);
        fresh.add(job.id);
        submitted.push(signature(job));
      }
    }
    assert.deepEqual(submitted.sort(), drained.sort(), 'waiting resource multiset changed');
    waiting = waitingAt(data, openings[wave + 1]);
    assert.deepEqual(waiting, fresh);
    if (wave === 0) benchMiddle = structuredClone(data);
  }
  return {benchEvents, benchMiddle, benchFinal: data};
}

if (require.main === module) {
  const [bench, seed] = process.argv.slice(2);
  const result = replay(bench, JSON.parse(fs.readFileSync(seed, 'utf8')), JSON.parse(fs.readFileSync(0, 'utf8')));
  process.stdout.write(JSON.stringify(result));
}
module.exports = {replay};
