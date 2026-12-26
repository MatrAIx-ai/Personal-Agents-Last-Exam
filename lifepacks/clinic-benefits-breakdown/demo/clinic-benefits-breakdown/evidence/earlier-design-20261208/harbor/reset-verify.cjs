#!/usr/bin/env node
'use strict';

const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawnSync} = require('node:child_process');

function parseArgs(argv) {
  const parsed = {};
  for (let i = 0; i < argv.length; i += 2) {
    const flag = argv[i], value = argv[i + 1];
    assert.ok(flag && flag.startsWith('--') && value, 'usage: reset-verify.cjs --assembly <harbor-build> --source <lifepack-source> --jobs-root <harbor-jobs> --output <json>');
    parsed[flag.slice(2)] = value;
  }
  for (const required of ['assembly', 'source', 'jobs-root', 'output']) assert.ok(parsed[required], `missing --${required}`);
  return parsed;
}

const args = parseArgs(process.argv.slice(2));
const built = path.resolve(args.assembly);
const sourceRoot = path.resolve(args.source);
const jobsRoot = path.resolve(args['jobs-root']);
const outputPath = path.resolve(args.output);
const paleRoot = path.join(built, 'environment', 'pale');
const taskDir = path.join(built, 'environment', 'pale-task');
const registry = path.join(paleRoot, 'apps.registry.json');
const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'clinic-reset-'));
const {Client} = require(path.join(paleRoot, 'runtime', 'client.cjs'));

function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === 'object') return Object.fromEntries(Object.keys(value).sort().map(key => [key, canonical(value[key])]));
  return value;
}
const sha = value => crypto.createHash('sha256').update(typeof value === 'string' || Buffer.isBuffer(value) ? value : JSON.stringify(canonical(value))).digest('hex');
const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const findOne = (directory, suffix) => {
  const queue = [directory], matches = [];
  while (queue.length) {
    const current = queue.pop();
    for (const entry of fs.readdirSync(current, {withFileTypes: true})) {
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) queue.push(full);
      else if (full.endsWith(suffix)) matches.push(full);
    }
  }
  assert.equal(matches.length, 1, `${directory} must contain exactly one ${suffix}`);
  return matches[0];
};
const summarize = state => ({
  data_sha256: sha(state.data),
  initial_data_sha256: sha(state.initial_data),
  resources_sha256: sha(state.resources),
  initial_resources_sha256: sha(state.initial_resources),
  virtual_now: state.virtual_now,
  initial_virtual_now: state.initial_virtual_now,
  version: {epoch: state.epoch, revision: state.revision},
  next_id: state.next_id,
  audit_count: state.audit.length,
  receipt_count: Object.keys(state.receipts).length,
});

function runTest(command, commandArgs, cwd, expected) {
  const result = spawnSync(command, commandArgs, {cwd, encoding: 'utf8'});
  const combined = `${result.stdout || ''}\n${result.stderr || ''}`;
  assert.equal(result.status, 0, `${command} ${commandArgs.join(' ')} failed\n${combined}`);
  assert.match(combined, expected, `${command} ${commandArgs.join(' ')} did not emit the expected success summary`);
  return combined;
}

function tapCounts(output) {
  const value = label => Number(output.match(new RegExp(`# ${label} (\\d+)`))?.[1]);
  const counts = {tests: value('tests'), passed: value('pass'), failed: value('fail')};
  assert.ok(Number.isInteger(counts.tests) && Number.isInteger(counts.passed) && Number.isInteger(counts.failed), 'missing TAP counts');
  assert.equal(counts.failed, 0);
  assert.equal(counts.passed, counts.tests);
  return counts;
}

function harborSummary(jobDirectory) {
  const result = read(path.join(jobDirectory, 'result.json'));
  const evals = Object.values(result.stats.evals || {});
  assert.equal(evals.length, 1, `${jobDirectory} must contain exactly one eval summary`);
  assert.equal(evals[0].metrics.length, 1, `${jobDirectory} must contain exactly one trial metric`);
  const metric = evals[0].metrics[0];
  return {
    completed_trials: result.stats.n_completed_trials,
    errored_trials: result.stats.n_errored_trials,
    score: metric.score,
    pass: Boolean(metric.pass)
  };
}

async function open(app, role, label) {
  const client = new Client(app, role, 'task', stateDir, label, {registry});
  await client.initialize();
  return client;
}

async function snapshot(client) {
  const result = await client.call('env.snapshot');
  return {state: result.snapshot, version: result.version};
}

async function main() {
  const env = {...process.env, PALE_ROOT: paleRoot, PALE_TASK_DIR: taskDir, PALE_STATE_DIR: stateDir};
  const init = spawnSync(process.execPath, [path.join(taskDir, 'pale-task.cjs'), 'init'], {env, encoding: 'utf8'});
  assert.equal(init.status, 0, init.stderr);
  assert.match(init.stdout, /initialized 3 Apps at 2026-11-02T08:10:00-07:00/);

  const apps = ['files', 'messages', 'corvane-provider'];
  const infra = {}, agent = {};
  for (const app of apps) {
    infra[app] = await open(app, 'infra', `reset-infra-${app}`);
    agent[app] = await open(app, 'agent', `reset-agent-${app}`);
  }

  try {
    const baseline = {};
    for (const app of apps) baseline[app] = (await snapshot(infra[app])).state;

    const bytes = Buffer.from('reset verification temporary file\n', 'utf8');
    const fileWrite = await agent.files.call('files.put', {
      parent_id: 'folder-breakdowns', source: 'reset verification',
      file: {filename: 'reset-proof.txt', mime_type: 'text/plain', base64: bytes.toString('base64'), sha256: sha(bytes)},
      expected_version: {epoch: baseline.files.epoch, revision: baseline.files.revision}, request_id: 'reset-proof-files'
    });
    assert.equal(fileWrite.status, 'committed');

    const portalWrite = await agent['corvane-provider'].call('corvane-provider.threads.send', {
      subject: 'Reset verification', text: 'Temporary write used only in the isolated reset verification.',
      request_id: 'reset-proof-portal', expected_version: {epoch: baseline['corvane-provider'].epoch, revision: baseline['corvane-provider'].revision}
    });
    assert.equal(portalWrite.status, 'committed');

    const dirty = {};
    for (const app of apps) {
      const current = await snapshot(infra[app]);
      const advanced = await infra[app].call('env.advance_time', {
        expected_version: current.version,
        request_id: `reset-proof-clock-${app}`,
        virtual_now: '2026-11-03T08:10:00-07:00'
      });
      assert.equal(advanced.status, 'committed');
      dirty[app] = (await snapshot(infra[app])).state;
    }

    assert.notEqual(sha(dirty.files.data), sha(baseline.files.data));
    assert.notEqual(sha(dirty.files.resources), sha(baseline.files.resources));
    assert.notEqual(sha(dirty['corvane-provider'].data), sha(baseline['corvane-provider'].data));
    assert.equal(sha(dirty.messages.data), sha(baseline.messages.data));

    const reset = {};
    for (const app of apps) {
      const current = await snapshot(infra[app]);
      const result = await infra[app].call('env.reset', {expected_version: current.version});
      assert.equal(result.status, 'ready');
      reset[app] = (await snapshot(infra[app])).state;
      assert.equal(sha(reset[app].data), sha(baseline[app].data));
      assert.equal(sha(reset[app].resources), sha(baseline[app].resources));
      assert.equal(reset[app].virtual_now, baseline[app].virtual_now);
      assert.equal(reset[app].initial_virtual_now, baseline[app].initial_virtual_now);
      assert.equal(reset[app].epoch, baseline[app].epoch + 1);
      assert.equal(reset[app].revision, 0);
      assert.equal(reset[app].next_id, 1);
      assert.equal(reset[app].audit.length, 1);
      assert.equal(reset[app].audit[0].tool, 'env.reset');
      assert.equal(reset[app].audit[0].actor, 'infra');
      assert.equal(reset[app].audit[0].state_changed, true);
      assert.deepEqual(reset[app].receipts, {});
    }

    const nop = read(findOne(path.join(jobsRoot, 'main-nop'), path.join('artifacts', 'pale-state.json')));
    const reference = read(findOne(path.join(jobsRoot, 'main-reference'), path.join('artifacts', 'pale-state.json')));
    const nopResult = harborSummary(path.join(jobsRoot, 'main-nop'));
    const referenceResult = harborSummary(path.join(jobsRoot, 'main-reference'));
    assert.deepEqual(nopResult, {completed_trials: 1, errored_trials: 0, score: 0, pass: false});
    assert.deepEqual(referenceResult, {completed_trials: 1, errored_trials: 0, score: 30, pass: true});
    const fresh = {};
    for (const app of apps) {
      const baseData = sha(baseline[app].data), baseResources = sha(baseline[app].resources);
      assert.equal(sha(nop.apps[app].initial_data), baseData);
      assert.equal(sha(nop.apps[app].data), baseData);
      assert.equal(sha(reference.apps[app].initial_data), baseData);
      assert.equal(nop.apps[app].virtual_now, baseline[app].virtual_now);
      assert.equal(reference.apps[app].virtual_now, baseline[app].virtual_now);
      fresh[app] = {
        baseline_data_sha256: baseData,
        baseline_resources_sha256: baseResources,
        nop_data_matches_baseline: true,
        nop_initial_data_matches_baseline: true,
        reference_initial_data_matches_baseline: true,
        reference_final_data_matches_baseline: sha(reference.apps[app].data) === baseData,
        clocks_match: true
      };
    }
    assert.equal(fresh.files.reference_final_data_matches_baseline, false);
    assert.equal(fresh.messages.reference_final_data_matches_baseline, true);
    assert.equal(fresh['corvane-provider'].reference_final_data_matches_baseline, true);

    const seeds = {};
    for (const app of apps) seeds[app] = sha(fs.readFileSync(path.join(taskDir, 'private', 'seed', `${app}.json`)));
    const build = read(path.join(built, 'lifepack-build.json'));
    const scorerTestSha = sha(fs.readFileSync(path.join(built, 'tests', 'test_outcomes.test.cjs')));
    const sourceScorer = path.join(sourceRoot, 'tasks', 'clinic-benefits-breakdown', 'tests', 'test_outcomes.test.cjs');
    assert.equal(sha(fs.readFileSync(sourceScorer)), scorerTestSha, 'source and packaged scorer tests differ');

    const runtimeOutput = runTest(process.execPath,
      ['--test', 'runtime/tests/extensibility.test.cjs', 'runtime/web/host.test.cjs'],
      paleRoot, /# fail 0/);
    const businessOutput = runTest(process.execPath, ['tests/business.test.cjs'],
      path.join(paleRoot, 'apps', 'corvane-provider'), /# fail 0/);
    const scorerOutput = runTest(process.execPath,
      ['tasks/clinic-benefits-breakdown/tests/test_outcomes.test.cjs'],
      sourceRoot, /clinic-benefits-breakdown scorer: all offline tests passed/);
    const runtimeCounts = tapCounts(runtimeOutput);
    const businessCounts = tapCounts(businessOutput);
    assert.match(scorerOutput, /clinic-benefits-breakdown scorer: all offline tests passed/);
    const output = {
      schema: 'clinic-benefits-breakdown.reset-verification/1.0',
      status: 'passed',
      scope: {
        management_reset: 'Per-App Infra env.reset in an isolated initialized task state.',
        fresh_trial: 'Independent Harbor nop and oracle containers built from the same frozen task package.',
        distinction: 'The adapter has no task-wide in-place reset command. Harbor fresh-state isolation is a new trial container; env.reset is the App management contract.'
      },
      frozen_versions: {
        package_version: '0.1.0',
        manifest_sha256: build.integrity.manifest_sha256,
        adapter_revision: build.integrity.dependencies['lifepack-harbor-steps'].revision,
        runtime_revision: build.integrity.dependencies['pale-runtime'].revision,
        apps_revision: build.integrity.dependencies['pale-apps'].revision,
        seed_file_sha256: seeds
      },
      management_reset: {
        start: '2026-11-02T08:10:00-07:00',
        dirty_clock: '2026-11-03T08:10:00-07:00',
        business_writes: [
          {app: 'files', operation: 'files.put', result: fileWrite.status, data_changed: true, resources_changed: true},
          {app: 'corvane-provider', operation: 'corvane-provider.threads.send', result: portalWrite.status, data_changed: true},
          {app: 'messages', operation: null, reason: 'Task policy exposes Messages as read-only; clock and management receipts were dirtied instead.'}
        ],
        apps: Object.fromEntries(apps.map(app => [app, {
          baseline: summarize(baseline[app]), dirty: summarize(dirty[app]), reset: summarize(reset[app]),
          data_restored: true, resources_restored: true, clock_restored: true,
          reset_epoch_incremented: true, revision_zeroed: true, next_id_reset: true,
          prior_audit_cleared: true, reset_audit_retained: true, receipts_cleared: true
        }]))
      },
      fresh_trial_comparison: {
        nop_result: nopResult,
        reference_result: referenceResult,
        apps: fresh
      },
      regression_tests: {
        runtime_reset_and_web_boundary: {
          command: 'node --test runtime/tests/extensibility.test.cjs runtime/web/host.test.cjs',
          result: 'passed', ...runtimeCounts,
          coverage: [
            'task clock loads the configured start and env.reset restores that exact baseline',
            'the business web boundary denies env.reset to the agent role',
            'concurrent host initialization does not trigger an obsolete reset'
          ]
        },
        corvane_business_contract: {
          command: 'node tests/business.test.cjs',
          result: 'passed', ...businessCounts
        },
        scorer_receipt_and_selection: {
          command: 'node tasks/clinic-benefits-breakdown/tests/test_outcomes.test.cjs',
          result: 'passed',
          packaged_test_sha256: scorerTestSha,
          source_and_packaged_test_hash_match: true,
          coverage: [
            'same virtual timestamp is resolved deterministically by access-trace receipt order and revision',
            'Core receipt authority validates the selected original file',
            'selection ordering is epoch, revision, receipt index, item id, then version rather than timestamp alone'
          ]
        }
      },
      reproduction: [
        'harbor_jobs=<directory-containing-main-nop-and-main-reference>',
        'node demo/clinic-benefits-breakdown/evidence/harbor/reset-verify.cjs --assembly "$trial_source/build/clinic-trial" --source "$trial_source/lifepacks/clinic-benefits-breakdown" --jobs-root "$harbor_jobs" --output demo/clinic-benefits-breakdown/evidence/harbor/reset-verification.json'
      ],
      secrets_or_machine_paths_included: false
    };
    fs.mkdirSync(path.dirname(outputPath), {recursive: true});
    fs.writeFileSync(outputPath, JSON.stringify(output, null, 2) + '\n');
    console.log(JSON.stringify({status: output.status, apps, seeds, fresh}, null, 2));
  } finally {
    await Promise.all([...Object.values(agent), ...Object.values(infra)].map(client => client.close()));
    fs.rmSync(stateDir, {recursive: true, force: true});
  }
}

main().catch(error => { console.error(error.stack || error.message); process.exit(1); });
