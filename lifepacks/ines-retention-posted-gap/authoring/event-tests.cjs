#!/usr/bin/env node
'use strict';
// Event and reset tests on a built task, without Docker.
// Usage (from the repository root): node lifepacks/ines-retention-posted-gap/authoring/event-tests.cjs .artifacts/lifepack/ines-retention-posted-gap
// It replays do-nothing and two scripted paths with local-run.cjs --keep, then checks that the starting state equals the
// seed, that every between-session record lands unchanged whatever session 1 did, and that env.reset restores the seed.
// The reference itself checks, as the agent, that the two decisive records cannot be read in session 1.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');

const built = path.resolve(process.argv[2] || '.artifacts/lifepack/ines-retention-posted-gap');
const task = path.resolve(__dirname, '../tasks/ines-retention-posted-gap');
const json = (...p) => JSON.parse(fs.readFileSync(path.join(...p), 'utf8'));
const APPS = ['contacts', 'files', 'messages', 'notes', 'tasks'];
const records = (data, app) => Object.fromEntries(data[app].map((r) => [r.id, r]));
const events = fs.readdirSync(path.join(task, 'context/events')).map((f) => json(task, 'context/events', f));
const staged = events.find((e) => e.payload.id === 'file-act-1117');
const bytes = fs.readFileSync(path.join(task, 'environment/workspace/files/assets/act-1117.txt'), 'utf8');

async function main() {
  for (const [agent, variant] of [['nop', 'reference'], ['oracle', 'reference'], ['oracle', 'rule-in-notes']]) {
    const name = agent === 'nop' ? 'do-nothing' : variant;
    const out = execFileSync(process.execPath, [path.resolve(__dirname, '../../../scripts/lifepack/local-run.cjs'), built, '--agent', agent, '--variant', variant, '--keep'], { encoding: 'utf8' });
    const kept = out.match(/kept: (.+)/)[1].trim();
    try {
      const state = json(kept, 'collect/state.json');
      for (const app of APPS) assert.deepEqual(records(state.apps[app].initial_data, app), records(json(task, 'environment/workspace', app, 'seed.json'), app), app + ' starts from the seed');
      for (const e of events) { const app = e.operation.split('.')[0]; assert.deepEqual(records(state.apps[app].data, app)[e.payload.id], e.payload, e.event_id); }
      console.log('PASS  ' + name + ': five Apps start from the seed; ' + events.length + ' events land unchanged');

      Object.assign(process.env, { PALE_ROOT: path.join(built, 'environment/pale'), PALE_TASK_DIR: path.join(built, 'environment/pale-task'), PALE_STATE_DIR: path.join(kept, 'state') });
      const lib = path.join(built, 'environment/pale-task/lib.cjs');
      delete require.cache[require.resolve(lib)];
      const { withConns, serverArgs, Conn } = require(lib);
      const read = async () => { const c = await new Conn('files', process.execPath, serverArgs('files', 'agent')).initialize(); try { const r = await c.call('files.read', { id: staged.payload.id }); return r.file ? Buffer.from(r.file.base64, 'base64').toString('utf8') : r.status; } finally { await c.close(); } };
      assert.equal(await read(), bytes);
      await withConns('infra', 'event-tests', async (open) => {
        for (const app of APPS) {
          const c = await open(app);
          assert.equal((await c.call('env.reset', { expected_version: (await c.call('env.snapshot')).version })).status, 'ready');
          assert.deepEqual((await c.call('env.snapshot')).snapshot.data, state.apps[app].initial_data, app + ' after reset');
        }
      });
      const after = await read();
      assert.notEqual(after, bytes);
      console.log('PASS  ' + name + ': the 2026-11-17 export is readable after its event, unreadable (' + after + ') after a reset; reset equals the seed for five Apps');
    } finally { fs.rmSync(kept, { recursive: true, force: true }); }
  }
}
main().catch((e) => { console.error('FAIL  ' + e.message); process.exit(1); });
