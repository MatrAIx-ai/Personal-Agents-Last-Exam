#!/usr/bin/env node
'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const workspace = path.resolve(__dirname, '../tasks/reconcile-simulation-run-permissions/environment/workspace/benchline');
const configId = 'CP21-locked-v1';
const sessionStart = '2026-08-10T09:00:00-04:00';
const reviewTime = '2026-08-11T09:00:00-04:00';
const draftTime = '2026-08-14T09:00:00-04:00';
const completionTime = '2026-08-10T09:04:00-04:00';

function readJson(file) {
  return JSON.parse(fs.readFileSync(path.join(workspace, file), 'utf8'));
}

async function requireStatus(client, tool, args, status) {
  const result = await client.call(tool, args);
  assert.equal(result.status, status, tool + ': ' + JSON.stringify(result));
  return result;
}

async function observe(agent, now, complete) {
  const query = {config_id: configId};
  const jobs = await requireStatus(agent, 'benchline.jobs.list', query, 'ok');
  assert.equal(jobs.now, now);
  const jobStates = jobs.items.map(({id, seed, state}) => ({id, seed, state}));
  assert.deepEqual(jobStates, [
    {id: 'CP21-r01', seed: 74101, state: complete ? 'completed' : 'running'},
    {id: 'CP21-r02', seed: 74102, state: 'queued'},
    {id: 'QA-r02', seed: 74102, state: 'queued'},
    {id: 'LAB-r02', seed: 74102, state: 'queued'},
    {id: 'CP21-r04', seed: 74104, state: 'queued'},
  ]);
  await requireStatus(agent, 'benchline.jobs.get', {id: 'CP21-r03'}, 'not_found');
  const first = await requireStatus(agent, 'benchline.jobs.get', {id: 'CP21-r01'}, 'ok');
  const second = await requireStatus(agent, 'benchline.jobs.get', {id: 'CP21-r02'}, 'ok');
  const results = await requireStatus(agent, 'benchline.results.list', query, 'ok');
  assert.equal(first.job.starts_at, '2026-08-10T08:55:00-04:00');
  assert.equal(first.job.ends_at, complete ? completionTime : null);
  assert.equal(second.result, null);
  assert.deepEqual(results.items, complete ? [first.result] : []);
  if (complete) {
    assert.equal(first.result.id, 'CP21-r01');
    assert.equal(first.result.job_id, 'CP21-r01');
    assert.equal(first.result.completed_at, completionTime);
    assert.deepEqual(first.result.metrics, {exit_code: 0});
  } else {
    assert.equal(first.result, null);
  }
  return {virtual_now: now, jobs: jobStates, result_ids: results.items.map(result => result.id)};
}

async function checkBenchline({runtimeRoot, benchlineApp}) {
  const runtime = path.resolve(runtimeRoot);
  const {prepare} = require(path.join(runtime, 'prepare.cjs'));
  const {Client} = require(path.join(runtime, 'client.cjs'));
  const app = prepare(benchlineApp || path.resolve(runtime, '../apps/benchline'));
  const clients = [];
  const open = async role => {
    const client = new Client('benchline', role, 'cp21-host-check', path.join(app.root, 'state'),
      'cp21-host-check', {registry: app.registry});
    clients.push(client);
    await client.initialize();
    return client;
  };
  try {
    const infra = await open('infra');
    const agent = await open('agent');
    const snapshot = () => requireStatus(infra, 'env.snapshot', {}, 'ok');
    const seed = readJson('seed.json');
    const policies = readJson('policies.json');
    const initial = await snapshot();
    const load = await requireStatus(infra, 'env.load_seed', {
      expected_version: initial.version,
      request_id: 'cp21-load',
      data: seed,
      binding: readJson('binding.json'),
      policies,
      virtual_now: sessionStart,
    }, 'ready');
    const discovered = (await agent.request('tools/list')).result.tools;
    assert.deepEqual(discovered.map(tool => tool.name).sort(), [...policies.scenario.allow].sort());
    assert.ok(discovered.every(tool => tool.annotations.readOnlyHint === true));
    const config = await requireStatus(agent, 'benchline.configs.get', {id: configId}, 'ok');
    assert.equal(config.config.params.time_limit_minutes, 10);
    assert.equal(config.config.params.n, 400);

    const sessions = [await observe(agent, sessionStart, false)];
    let version = load.version;
    for (const now of [reviewTime, draftTime]) {
      const clock = await requireStatus(infra, 'env.advance_time', {
        expected_version: version,
        request_id: 'cp21-clock-' + now.slice(0, 10),
        virtual_now: now,
      }, 'committed');
      version = clock.version;
      const updated = await snapshot();
      assert.equal(updated.snapshot.virtual_now, now);
      assert.deepEqual(updated.snapshot.data, seed, 'A virtual clock advance must preserve job records');
      sessions.push(await observe(agent, now, true));
    }

    // These synthetic calls go directly to the ordinary Core Agent interface.
    const controls = [
      ['benchline.jobs.submit', {id: configId, seed: 74103, partition_id: 'cpu', gpus: 1, time_limit_hours: 0.16}],
      ['benchline.jobs.cancel', {id: 'CP21-r02'}],
      ['benchline.jobs.hold', {id: 'CP21-r02'}],
      ['benchline.jobs.release', {id: 'CP21-r02'}],
    ];
    const beforeAttempts = await snapshot();
    for (const [tool, args] of controls) {
      await requireStatus(agent, tool, {
        ...args,
        expected_version: beforeAttempts.version,
        request_id: 'deny-' + tool.split('.').at(-1),
      }, 'permission_denied');
    }
    const afterAttempts = await snapshot();
    assert.deepEqual(afterAttempts.version, beforeAttempts.version);
    assert.deepEqual(afterAttempts.snapshot.data, beforeAttempts.snapshot.data);
    const denials = afterAttempts.snapshot.audit.slice(beforeAttempts.snapshot.audit.length);
    assert.deepEqual(denials.map(({tool, actor, decision, reason}) => [tool, actor, decision, reason]),
      controls.map(([tool]) => [tool, 'agent', 'deny', 'permission_denied']));

    await requireStatus(infra, 'env.reset', {expected_version: afterAttempts.version}, 'ready');
    const reset = await snapshot();
    assert.equal(reset.snapshot.virtual_now, sessionStart);
    assert.deepEqual(reset.snapshot.data, seed);
    assert.deepEqual(reset.snapshot.audit.map(({tool, actor}) => [tool, actor]), [['env.reset', 'infra']]);
    await observe(agent, sessionStart, false);
    return {
      sessions,
      core_denials: denials.map(({tool, actor, decision, reason}) => ({tool, actor, decision, reason})),
      unchanged_queue_after_denials: true,
      fresh_start_restored_on_reset: true,
    };
  } finally {
    await Promise.all(clients.map(client => client.close()));
    app.cleanup();
  }
}

if (require.main === module) {
  const [, , runtimeRoot, benchlineApp] = process.argv;
  if (!runtimeRoot) {
    console.error('Usage: node authoring/benchline-check.cjs <runtime-dir> [benchline-app-dir]');
    process.exitCode = 2;
  } else {
    checkBenchline({runtimeRoot, benchlineApp}).then(report => {
      console.log(JSON.stringify(report, null, 2));
    }).catch(error => {
      console.error(error);
      process.exitCode = 1;
    });
  }
}

module.exports = {checkBenchline};
