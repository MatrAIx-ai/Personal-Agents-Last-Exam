'use strict';
// Permissions through real Core (runtime/client.cjs; proposal §4 "Validation and reset"):
//   - the Agent connection lists no env.* tool and each one is refused; Infra lists them;
//   - under a task policy without nomnibus.payment.pay_due the tool is not listed and a call is refused;
//   - ids constraints: days.skip limited to day-2026-12-08 and orders.get to ord-2026-12-02 refuse other IDs and allow the named one;
//   - a publisher whose policy lacks nomnibus.notices.list reports source_read after evt-7102 and publishes nothing.
//   node apps/nomnibus/examples/permissions-check.cjs [evidence/permissions-check.json]
const {pkgDir, root, APP, T, same, readJson, writeJson, recorder, session, snapshotVersion, accountBundle, clean, scrubDirs} = require('./mcp-session.cjs');
const publisher = require('../src/publisher.cjs');
const {records} = require('../src/model.cjs');
const {EVENT_EXAMPLES} = require('../scripts/contracts.cjs');
const ENV = ['env.reset', 'env.load_seed', 'env.apply_event', 'env.snapshot', 'env.event_status', 'env.validate_bundle', 'env.advance_time'];
const REMOVED = [T + 'payment.pay_due', T + 'notices.list'];
const CONSTRAINTS = {[T + 'days.skip']:{ids:['day-2026-12-08']}, [T + 'orders.get']:{ids:['ord-2026-12-02']}};

(async () => {
  const S = session('pale-nomnibus-permissions-'), checks = [], check = recorder(checks);
  const out = {generated_by:'apps/nomnibus/examples/permissions-check.cjs', node:process.version,
    versions:{runtime:readJson(root, 'runtime/package.json').version, nomnibus:readJson(pkgDir, 'app.json').version}, checks};
  const raw = async (A, name, args) => {
    const r = await A.request('tools/call', {name, arguments:args}), s = r.result && r.result.structuredContent || {};
    return {rpc_error:r.error ? r.error.message || JSON.stringify(r.error) : null, status:s.status || null, message:(s.message || '').slice(0, 200), is_error:!!(r.result && r.result.isError)};
  };
  const names = async A => (await A.request('tools/list')).result.tools.map(t => t.name);
  const version = async A => (await A.call(T + 'account.get', {})).version;
  try {
    const policies = readJson(pkgDir, 'fixtures/policies.json');

    // Nomnibus from its minimal fixture under the default scenario policy (22 tools).
    const I1 = await S.start(APP, 'infra', 'perm-default', 'perm-infra-default'), A1 = await S.start(APP, 'agent', 'perm-default', 'perm-agent-default');
    const start = await I1.call('env.snapshot'), listed = await names(A1);
    check('Under the scenario policy tools/list shows the 22 Nomnibus tools', start.snapshot.profile === 'scenario' && listed.length === 22 &&
      same([...listed].sort(), [...policies.scenario.allow].sort()), {profile:start.snapshot.profile, listed:listed.length});
    check('The Agent connection lists no env.* tool', !listed.some(n => n.startsWith('env.')), {env_tools:listed.filter(n => n.startsWith('env.'))});
    const env = {};
    for (const name of ENV) env[name] = await raw(A1, name, {});
    check('Each of the ' + ENV.length + ' env.* tools is refused on the Agent connection with permission_denied', ENV.every(n => env[n].status === 'permission_denied' && env[n].is_error), env);
    const infraTools = await names(I1);
    check('Infra lists the same env.* tools and reads env.snapshot (the refusal is about the role)', ENV.every(n => infraTools.includes(n)) && start.status === 'ok', {infra_tools:infraTools.filter(n => n.startsWith('env.'))});
    const end1 = await I1.call('env.snapshot');
    check('No refused call changed Nomnibus (snapshot data and version)', same(end1.snapshot.data, start.snapshot.data) && same(end1.version, start.version), {version:end1.version});

    // A second instance under a task policy: two tools removed and ids constraints on days.skip and orders.get.
    const I2 = await S.start(APP, 'infra', 'perm-task', 'perm-infra-task'), seed = readJson(pkgDir, 'fixtures/minimal.json');
    const narrow = p => ({allow:p.allow.filter(n => !REMOVED.includes(n)), constraints:CONSTRAINTS});
    const bundle = accountBundle('apps/nomnibus/contribution/dataset.json', APP, 'nomnibus-permissions-check', 'Nomnibus permissions check: the minimal fixture under a narrowed task policy', records(seed).length);
    const loaded = await I2.call('env.load_seed', {expected_version:await snapshotVersion(I2), data:seed, bundle, policies:{scenario:narrow(policies.scenario), sandbox:narrow(policies.sandbox)},
      request_id:'perm-task-load'});
    const A2 = await S.start(APP, 'agent', 'perm-task', 'perm-agent-task'), listed2 = await names(A2);
    check('The narrowed policy loads; tools/list hides the removed tools (20 listed)', loaded.status === 'ready' && listed2.length === 20 && REMOVED.every(n => !listed2.includes(n)),
      {load:loaded.status, message:loaded.message || null, listed:listed2.length, removed:REMOVED});
    const before2 = await I2.call('env.snapshot');
    const payDue = await raw(A2, T + 'payment.pay_due', {expected_version:before2.version, request_id:'perm-pay-due'});
    check('A call to the removed nomnibus.payment.pay_due is refused with permission_denied', payDue.status === 'permission_denied' && payDue.is_error, payDue);
    const other = {skip:await raw(A2, T + 'days.skip', {id:'day-2026-12-09', expected_version:before2.version, request_id:'perm-skip-09'}),
      read:await raw(A2, T + 'orders.get', {id:'ord-2026-12-01'})};
    const after2 = await I2.call('env.snapshot');
    check('ids constraints: days.skip day-2026-12-09 and orders.get ord-2026-12-01 are permission_denied; Nomnibus unchanged', other.skip.status === 'permission_denied' &&
      other.read.status === 'permission_denied' && same(after2.snapshot.data, before2.snapshot.data) && same(after2.version, before2.version), other);
    const allowed = {skip:await raw(A2, T + 'days.skip', {id:'day-2026-12-08', expected_version:after2.version, request_id:'perm-skip-08'}),
      read:await raw(A2, T + 'orders.get', {id:'ord-2026-12-02'})};
    check('The named IDs are allowed: days.skip day-2026-12-08 commits and orders.get ord-2026-12-02 reads', allowed.skip.status === 'committed' && allowed.read.status === 'ok', allowed);

    // The publisher's own Agent connection (client nomnibus-publisher) under the same policy: notices.list is withheld.
    const P = await S.start(APP, 'agent', 'perm-task', 'nomnibus-publisher'), event = structuredClone(EVENT_EXAMPLES.find(e => e.event_id === 'evt-7102'));
    const applied = await I2.call('env.apply_event', {expected_version:await snapshotVersion(I2), event});
    const standIn = {calls:0, call:async () => {standIn.calls++; return {status:'committed', event_id:'stand-in'};}};
    const before3 = await I2.call('env.snapshot');
    const result = await publisher.publish({agent:P, router:standIn, event, committedVersion:applied.version});
    const after3 = await I2.call('env.snapshot');
    check('A publisher whose policy lacks nomnibus.notices.list reports source_read after evt-7102 and publishes nothing',
      applied.status === 'committed' && result.stage === 'source_read' && result.tool === T + 'notices.list' && result.result.status === 'permission_denied' && standIn.calls === 0 &&
      same(after3.snapshot.data, before3.snapshot.data) && same(after3.version, before3.version),
      {event:applied.status, stage:result.stage, tool:result.tool, read:result.result, router_calls:standIn.calls});
  } catch (e) {
    check('The run completed without an exception', false, {error:String(e && e.message || e).slice(0, 300)});
  } finally {
    await S.closeClients();
    S.cleanup();
  }
  const scrubbed = clean(out, scrubDirs(S.dir));
  if (scrubbed.leaks.length) console.error('Paths left in the evidence: ' + scrubbed.leaks.join(', '));
  check('The evidence holds no absolute or temporary paths and no host name', scrubbed.leaks.length === 0, scrubbed.leaks.length ? {leaks:scrubbed.leaks.length} : null);
  const result = clean(out, scrubDirs(S.dir)).value;
  result.passed = checks.every(c => c.passed);
  if (process.argv[2]) writeJson(process.argv[2], result);
  for (const c of checks) console.log((c.passed ? 'PASS ' : 'FAIL ') + c.label);
  console.log((result.passed ? 'PASSED' : 'FAILED') + ': ' + checks.filter(c => c.passed).length + '/' + checks.length + ' permission checks');
  process.exit(result.passed ? 0 : 1);
})().catch(e => {console.error('ERROR', e); process.exit(1);});
