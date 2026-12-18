#!/usr/bin/env node
'use strict';
// Replays every scenario walkthrough of data/scenarios/ on the public runtime.
//
//   node examples/scenarios.cjs                     replay all, check, print a summary
//   node examples/scenarios.cjs backorder-alternative   one scenario
//   node examples/scenarios.cjs --write             also write evidence/scenarios/replay.json
//
// For each scenario: a fresh run; its seed is loaded through the Infra
// connection (env.load_seed, at the seed time of index.json); then every line
// of the walkthrough is sent as it is written: env.advance_time and
// env.apply_event through the Infra connection, tool calls through a separate
// Agent connection, a write with the line's request_id and the version the
// previous result returned. Each result must be the line's `expect`; a refused
// line must leave the version and the records unchanged. At the end the stored
// records must be the walkthrough's expected.json, to the SHA-256 of every
// record, and env.reset must return the run to the seed.
//
// It reads only the files of data/scenarios/; the values it compares for a
// read are taken from the runtime's result the same way dev/scenarios.cjs took
// them from the App's (`project`). Needs the public checkout (or
// PALE_RUNTIME_ROOT). Run state goes to a temporary directory, or to a new
// subdirectory of ARS_STATE_DIR.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {dataHash, project} = require('../dev/scenarios.cjs');

const pkg = path.resolve(__dirname, '..');
const APP = require('../app.json').app_id;
const DIR = 'data/scenarios';
const read = file => JSON.parse(fs.readFileSync(path.join(pkg, file), 'utf8'));
const lines = file => fs.readFileSync(path.join(pkg, file), 'utf8').trim().split('\n').map(l => JSON.parse(l));
function runtimeRoot() {
  if (process.env.PALE_RUNTIME_ROOT) return path.resolve(process.env.PALE_RUNTIME_ROOT);
  for (let dir = pkg; ; dir = path.dirname(dir)) {
    if (fs.existsSync(path.join(dir, 'runtime/launch.cjs'))) return path.join(dir, 'runtime');
    if (path.dirname(dir) === dir) throw Error('Run inside the public PALE checkout, or set PALE_RUNTIME_ROOT to its runtime directory.');
  }
}
const versionText = v => v.epoch + '.' + v.revision;

async function replayAll({only = null, stateDir} = {}) {
  const runtime = runtimeRoot(), {Client} = require(path.join(runtime, 'client.cjs'));
  const registry = path.join(pkg, 'registry.local.json');
  const keep = Boolean(stateDir || process.env.ARS_STATE_DIR), parent = stateDir || process.env.ARS_STATE_DIR || os.tmpdir();
  fs.mkdirSync(parent, {recursive: true});
  const state = fs.mkdtempSync(path.join(parent, keep ? 'scenarios-' : 'ars-scenarios-'));
  const index = read(DIR + '/index.json'), binding = read(index.binding), policies = read(index.policies);
  const clients = [], results = [];
  let checks = 0;
  const same = (actual, expected, what) => { assert.deepEqual(actual, expected, what); checks++; };
  try {
    for (const scenario of index.scenarios.filter(s => !only || s.id === only)) {
      const connect = async role => {
        const client = new Client(APP, role, 'scenario-' + scenario.id, state, 'ars-scenario-replay', {registry, ...(role === 'infra' ? {initialProfile: 'sandbox'} : {})});
        clients.push(client);
        await client.initialize();
        return client;
      };
      const infra = await connect('infra'), agent = await connect('agent');
      const seed = read(scenario.seed.file), expected = read(scenario.expected.file), walk = lines(scenario.walkthrough.file);
      same(dataHash(seed) !== '', true, scenario.id + ': seed read');
      const loaded = await infra.call('env.load_seed', {data: seed, binding, policies, virtual_now: scenario.seed_at,
        expected_version: (await infra.call('env.snapshot')).version, request_id: 'load-' + scenario.id});
      same(loaded.status, 'ready', scenario.id + ': the seed loads');
      let version = (await infra.call('env.snapshot')).version;
      const steps = [];
      for (const line of walk) {
        const where = scenario.id + ' line ' + line.n;
        let result;
        if (line.operation === 'env.advance_time') {
          result = await infra.call('env.advance_time', {...line.arguments, expected_version: version, request_id: scenario.id + '-clock-' + line.n});
        } else if (line.operation === 'env.apply_event') {
          result = await infra.call('env.apply_event', {event: line.event, expected_version: version});
        } else if (line.request_id) {
          result = await agent.call(line.tool, {...line.arguments, request_id: line.request_id, expected_version: version});
        } else {
          result = await agent.call(line.tool, line.arguments);
        }
        same(result.status, line.expect.status, where + ': ' + (line.tool || line.operation) + (result.message ? ' (' + result.message + ')' : ''));
        if (line.expect.applied === false) {
          same([result.applied, (await infra.call('env.snapshot')).version], [false, version], where + ': refused, and the records are unchanged');
        }
        if (line.expect.result) {
          const tool = line.tool.slice(APP.length + 1);
          same(project(tool, result, line.expect.result.lines ? Object.keys(line.expect.result.lines) : undefined), line.expect.result, where + ': what ' + tool + ' shows');
        }
        if (result.version) version = result.version;
        steps.push({n: line.n, status: result.status, version: versionText(version)});
      }
      const stored = await infra.call('env.snapshot');
      same([stored.snapshot.virtual_now, dataHash(stored.snapshot.data), require('../plugin.cjs').records(stored.snapshot.data).length],
        [expected.virtual_now, expected.data_sha256, expected.records], scenario.id + ': the run ends with the records of expected.json');
      const reset = await infra.call('env.reset', {expected_version: stored.version});
      const after = await infra.call('env.snapshot');
      same([reset.status, dataHash(after.snapshot.data), after.snapshot.virtual_now], ['ready', dataHash(seed), scenario.seed_at], scenario.id + ': reset returns to the seed');
      results.push({id: scenario.id, seed_sha256: scenario.seed.sha256, walkthrough_sha256: scenario.walkthrough.sha256,
        lines: walk.length, refused: steps.filter((s, i) => walk[i].expect.applied === false).length,
        final: {virtual_now: expected.virtual_now, version: versionText(stored.version), data_sha256: expected.data_sha256}, reset: reset.status, steps});
    }
  } finally {
    await Promise.allSettled(clients.map(c => c.close()));
    if (!keep) fs.rmSync(state, {recursive: true, force: true});
  }
  return {
    schema: 'auto-repair-shop.scenario-replay.v1',
    versions: {app: require('../app.json').version, runtime: require(path.join(runtimeRoot(), 'package.json')).version, core_api: require('../app.json').core_api_version},
    interface: {load: 'env.load_seed, env.advance_time, env.apply_event, env.snapshot, env.reset (Infra MCP connection)', act: 'the App\'s tools (Agent MCP connection)'},
    totals: {scenarios: results.length, lines: results.reduce((n, r) => n + r.lines, 0), refused: results.reduce((n, r) => n + r.refused, 0), checks_passed: checks},
    scenarios: results
  };
}

module.exports = {replayAll};

if (require.main === module) {
  const only = process.argv.slice(2).find(a => !a.startsWith('--')) || null;
  replayAll({only}).then(report => {
    const t = report.totals;
    console.log('scenarios: ' + t.scenarios + ' replayed on runtime ' + report.versions.runtime + ' (' + t.lines + ' walkthrough lines, ' + t.refused
      + ' refused as expected, every run ending with its expected records and reset to its seed; ' + t.checks_passed + ' checks passed)');
    if (process.argv.includes('--write')) {
      if (only) throw Error('--write records every scenario; run it without a scenario name.');
      const file = path.join(pkg, 'evidence/scenarios/replay.json');
      fs.mkdirSync(path.dirname(file), {recursive: true});
      fs.writeFileSync(file, JSON.stringify({...report, node: process.version}, null, 2) + '\n');
      console.log('wrote ' + path.relative(pkg, file));
    }
  }).catch(error => { console.error(error); process.exitCode = 1; });
}
