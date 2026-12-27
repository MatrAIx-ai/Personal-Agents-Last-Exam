'use strict';
// Permissions through real Core (runtime/client.cjs) on the package's fixture [§3 Policy, §4 policy check]: under the sandbox
// profile the Agent lists all 32 tools; under the scenario profile lungelot.cancel.request, plan.change, household.add and
// billing.pay are not listed and a call to each is refused with permission_denied, changing nothing; the Agent connection
// lists no env.* operation and is refused every one, while the Infra connection lists the lifecycle operations and reads
// env.snapshot. contribution.json declares only the six baseline Infra operations.
//   node apps/lungelot/examples/permissions-check.cjs [evidence.json]
const fs = require('node:fs'), path = require('node:path'), os = require('node:os');
const paths = require('../scripts/paths.cjs');
const {Client} = require(paths.runtime('client.cjs'));
const {baseline} = require(paths.runtime('core/admin-tools.cjs'));
const root = paths.PACKAGE, T = 'lungelot.';
const WITHHELD = ['cancel.request', 'plan.change', 'household.add', 'billing.pay'].map(n => T + n);
const ENV = ['env.reset', 'env.load_seed', 'env.apply_event', 'env.snapshot', 'env.event_status', 'env.validate_bundle', 'env.advance_time'];
const readJson = rel => JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8'));

async function run({output = null} = {}) {
  const checks = [], out = {generated_by:'apps/lungelot/examples/permissions-check.cjs', node:process.version, fixture:'apps/lungelot/fixtures/minimal.json', checks};
  const check = (label, passed, detail = null) => {
    checks.push({label, passed:!!passed, ...(detail === null ? {} : {detail})});
    if (!passed) console.error('FAILED: ' + label + (detail ? ' ' + JSON.stringify(detail) : ''));
  };
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lungelot-permissions-')), clients = [];
  const start = async (role, run, profile) => {
    const c = new Client('lungelot', role, run, stateDir, 'lungelot-permissions-' + role, {registry:path.join(root, 'registry.json'), ...(profile ? {initialProfile:profile} : {})});
    clients.push(c);
    await c.initialize();
    return c;
  };
  const raw = async (A, name, args) => {
    const r = await A.request('tools/call', {name, arguments:args}), s = r.result && r.result.structuredContent || {};
    return {rpc_error:r.error ? r.error.message || JSON.stringify(r.error) : null, status:s.status || null, message:(s.message || '').slice(0, 120), is_error:!!(r.result && r.result.isError)};
  };
  const names = async A => (await A.request('tools/list')).result.tools.map(t => t.name);
  try {
    const policies = readJson('fixtures/policies.json'), declared = readJson('tools.json').map(t => t.name).sort();
    const infraOps = readJson('contribution/contribution.json').interfaces.find(i => i.interface_id === 'infra-mcp').operations.map(o => o.name).sort();
    check('contribution.json declares exactly the six baseline Infra operations', JSON.stringify(infraOps) === JSON.stringify(baseline.slice().sort()), {declared:infraOps});

    // sandbox
    const IS = await start('infra', 'perm-sandbox', 'sandbox'), AS = await start('agent', 'perm-sandbox');
    const ns = await names(AS);
    check('sandbox: the Agent lists all 32 tools of tools.json', ns.length === 32 && JSON.stringify(ns.slice().sort()) === JSON.stringify(declared) &&
      JSON.stringify(policies.sandbox.allow.slice().sort()) === JSON.stringify(declared), {listed:ns.length, declared:declared.length});
    check('sandbox: the four tools the scenario withholds are listed', WITHHELD.every(n => ns.includes(n)));
    check('sandbox: the Agent lists no env.* operation', !ns.some(n => n.startsWith('env.')), {env_tools:ns.filter(n => n.startsWith('env.'))});
    const is = await names(IS);
    check('sandbox: the Infra connection lists the lifecycle operations and no App tool', ENV.every(n => is.includes(n)) && !is.some(n => n.startsWith(T)), {infra_tools:is});

    // scenario
    const I = await start('infra', 'perm-scenario'), A = await start('agent', 'perm-scenario');
    const n = await names(A), snap = await I.call('env.snapshot'), v = snap.version;
    check('scenario: the Infra connection reads env.snapshot (profile scenario)', snap.status === 'ok' && snap.snapshot.profile === 'scenario', {profile:snap.snapshot && snap.snapshot.profile});
    check('scenario: the Agent lists the other 28 tools and none of the four withheld', n.length === 28 && WITHHELD.every(x => !n.includes(x) && !policies.scenario.allow.includes(x)) &&
      n.every(x => policies.scenario.allow.includes(x)), {listed:n.length, withheld:WITHHELD});
    check('scenario: the Agent lists no env.* operation', !n.some(x => x.startsWith('env.')), {env_tools:n.filter(x => x.startsWith('env.'))});
    for (const name of WITHHELD) {
      const r = await raw(A, name, {request_id:'perm-' + name.split('.').slice(1).join('-'), expected_version:v});
      check(name + ' is refused with permission_denied', r.status === 'permission_denied' && r.is_error, r);
    }
    for (const name of ENV) {
      const r = await raw(A, name, name === 'env.snapshot' || name === 'env.event_status' ? {} : {expected_version:v});
      check('Agent call to ' + name + ' is refused', r.status === 'permission_denied' && r.is_error, r);
    }
    const after = await I.call('env.snapshot');
    check('the refused calls changed nothing (version and data unchanged)', JSON.stringify(after.version) === JSON.stringify(v) &&
      JSON.stringify(after.snapshot.data) === JSON.stringify(snap.snapshot.data), {version:after.version});
    const read = await A.call(T + 'account.get', {});
    check('a read the scenario allows works on the same connection', read.status === 'ok', {status:read.status});
  } finally {
    await Promise.allSettled(clients.map(c => c.close()));
    fs.rmSync(stateDir, {recursive:true, force:true});
  }
  out.passed = checks.every(c => c.passed);
  const json = JSON.stringify(out, null, 2) + '\n';
  if (/"\/(home|tmp|Users|var)\//.test(json) || json.includes(stateDir)) throw new Error('The report would contain an absolute path');
  if (output) {const target = path.resolve(output), tmp = target + '.tmp-' + process.pid; fs.writeFileSync(tmp, json); fs.renameSync(tmp, target);}
  return out;
}

if (require.main === module) {
  run({output:process.argv[2] || null}).then(r => {
    console.log((r.passed ? 'PASS' : 'FAIL') + ': ' + r.checks.filter(c => c.passed).length + '/' + r.checks.length + ' permission checks');
    process.exit(r.passed ? 0 : 1);
  }).catch(e => {console.error('ERROR', e.stack || e); process.exit(1);});
}
module.exports = {run};
