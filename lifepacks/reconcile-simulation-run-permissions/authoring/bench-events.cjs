'use strict';
// Build-time oracle for external scheduler changes. Never read a candidate's
// snapshot. Core independently applies these same events at their dated times.
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');

function replay(bench, seed, benchEvents) {
  const {applyEvent, handleTool} = require(path.resolve(bench, 'plugin.cjs'));
  const openings = ['2026-08-10T09:00:00-04:00','2026-08-11T09:00:00-04:00','2026-08-14T09:00:00-04:00'];
  const identity = j => JSON.stringify([j.config_id, j.seed]);
  // Interruption order and replacement order differ. Match each job within
  // its own configuration, even when two jobs share the same random seed.
  const waitingAt = (data, at) => {
    const {result} = handleTool({role: 'agent', virtual_now: at}, data, 'benchline.jobs.list', {});
    const rows = result.items.filter(j => j.state === 'queued');
    const waiting = new Map(rows.map(j => [identity(j),j]));
    assert.equal(rows.length, 3);
    assert.equal(waiting.size, rows.length);
    return waiting;
  };
  let data = structuredClone(seed), benchMiddle;
  let waiting = waitingAt(data, openings[0]);
  assert.equal(benchEvents.length, 12);
  for (let wave = 0; wave < 2; wave++) {
    let last = Date.parse(openings[wave]);
    const interrupted = new Map(), replaced = new Set();
    for (const event of benchEvents.slice(wave * 6, wave * 6 + 6)) {
      const when = Date.parse(event.at);
      assert(last < when && when < Date.parse(openings[wave + 1]));
      last = when;
      const stopping = event.operation === 'benchline.job.interrupted';
      if (!stopping) assert.equal(event.operation, 'benchline.job.script_submitted');
      const active = stopping ? data.jobs.find(j => j.id === event.payload.job_id) : null;
      if (stopping) {
        assert(active && waiting.get(identity(active))?.id === active.id);
        assert(!interrupted.has(identity(active)));
        interrupted.set(identity(active), active);
      }
      data = applyEvent({role: 'infra', virtual_now: event.at}, data, structuredClone(event));
      if (stopping) {
        assert.equal(active.stored_state, 'interrupted');
        assert.equal(active.interrupted_at, event.at);
      } else {
        const job = data.jobs.at(-1), key = identity(job);
        const prior = interrupted.get(key);
        assert(prior && !replaced.has(key) && job.id !== prior.id);
        assert.equal(job.stored_state, 'queued');
        assert.equal(job.event_id, event.event_id);
        for (const field of ['owner_person_id','config_id','seed','script','partition_id']) {
          assert.equal(job[field], prior[field]);
        }
        replaced.add(key);
      }
    }
    assert.deepEqual(replaced, new Set(waiting.keys()));
    waiting = waitingAt(data, openings[wave + 1]);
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
