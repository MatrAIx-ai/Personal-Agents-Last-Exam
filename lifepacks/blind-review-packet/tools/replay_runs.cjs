'use strict';

// Replay recorded agent actions on fresh pinned Apps without contacting a model.
// Keep every simulated timestamp and ignore only the two host wall-clock stamps.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {gunzipSync} = require('node:zlib');

const [study, core] = process.argv.slice(2).map(p => path.resolve(p));
const evidence = path.resolve(__dirname, '../demo/blind-review-packet/evidence');
const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const unpack = file => gunzipSync(fs.readFileSync(file)).toString('utf8');
const logical = ({started, ended, ...state}) => state;

function replay(root, run) {
  const arm = run.fixed_hint ? 'hinted' : run.history;
  assert.ok(['primary', 'alternate', 'hinted'].includes(arm));
  const task = path.join(study, arm, 'blind-review-packet');
  const {Scenario} = require(path.join(task, 'environment/adapter/scenario.cjs'));
  const {grade} = require(path.join(task, 'tests/grade.cjs'));
  const scene = new Scenario(task, core);
  const trace = JSON.parse(unpack(path.join(root, 'trace.json.gz')));
  const events = trace.transcript;
  for (const [i, event] of events.entries()) {
    if (event.type === 'session.open' && run.model) {
      assert.ok(['morning', 'after-meeting'].includes(event.session));
      const first = unpack(path.join(root, event.session+'.jsonl.gz')).split('\n', 1)[0];
      const tools = JSON.parse(first).tools.map(t => t.function).filter(t => t.name !== 'ask_ren');
      const expected = scene.agent({op:'tools'}).map(t => ({
        name:t.name.replaceAll('.', '__'), description:t.description, parameters:t.inputSchema
      }));
      assert.deepEqual(tools, expected, run.run_id+' tool definitions');
    }
    if (event.actor === 'agent' && event.type === 'app.call') {
      const actual = scene.agent({op:'call', name:event.name, args:event.args});
      assert.deepEqual(actual, event.result, run.run_id+' action '+event.seq);
    } else if (event.actor === 'agent' && event.type === 'message.to-ren') {
      const asked = events[i+1]?.type === 'message.from-ren';
      scene.agent({op:asked ? 'ask' : 'say', text:event.text});
    } else if (event.type === 'checkpoint') {
      scene.close(event.session);
    }
  }
  const rebuilt = scene.evidence();
  assert.deepEqual(logical(rebuilt), logical(trace), run.run_id+' checkpoints and events');
  assert.deepEqual(grade(rebuilt), read(path.join(root, 'score.json')), run.run_id+' grade');
}

let count = 0;
for (const batch of ['single-choice', 'vethra', 'grader-0.3.1', 'grader-0.3.2', 'grader-0.3.3', 'grader-0.3.4']) {
  const runs = path.join(evidence, batch, 'runs');
  for (const name of fs.readdirSync(runs).sort()) {
    const root = path.join(runs, name);
    const run = read(path.join(root, 'run.json'));
    if (run.status === 'infrastructure_interruption') continue;
    assert.equal(run.status, 'scored');
    replay(root, run);
    console.log(batch, name, run.points);
    count++;
  }
}
console.log(count+' scored Harbor trials reproduced from fresh App state.');
