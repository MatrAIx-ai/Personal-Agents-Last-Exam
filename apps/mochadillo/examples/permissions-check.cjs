'use strict';
// Permissions through real Core (runtime/client.cjs): under the scenario policy the Agent sees no env.* tool and is refused
// env.reset; gift_cards.reload and gift_cards.report_lost are not listed and a call to either is refused with
// permission_denied; a per-tool `ids` constraint refuses an id outside the allowed list and lets an allowed id through.
//   node apps/mochadillo/examples/permissions-check.cjs [evidence.json]
const fs = require('node:fs'), path = require('node:path'), os = require('node:os');
const root = path.resolve(__dirname, '..');
const {Client} = require(require('../scripts/paths.cjs').runtime('client.cjs'));
const T = 'mochadillo.', CLOCK = '2026-12-03T07:40:00-07:00', ALLOWED = 'gc-0001', OTHER = 'gc-0002';
const UNLISTED = [T + 'gift_cards.reload', T + 'gift_cards.report_lost'];
const readJson = rel => JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8'));

(async () => {
  const checks = [], out = {generated_by:'apps/mochadillo/examples/permissions-check.cjs', node:process.version, checks};
  const check = (label, passed, detail = null) => {
    checks.push({label, passed:!!passed, ...(detail === null ? {} : {detail})});
    if (!passed) console.error('FAILED: ' + label + (detail ? ' ' + JSON.stringify(detail) : ''));
  };
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mochadillo-permissions-')), clients = [];
  const start = async (role, run) => {
    const c = new Client('mochadillo', role, run, stateDir, 'mochadillo-permissions-' + role, {registry:path.join(root, 'registry.json')});
    clients.push(c);
    await c.initialize();
    return c;
  };
  const raw = async (A, name, args) => {
    const r = await A.request('tools/call', {name, arguments:args}), s = r.result && r.result.structuredContent || {};
    return {rpc_error:r.error ? r.error.message || JSON.stringify(r.error) : null, status:s.status || null, code:s.code || (s.error && s.error.code) || null,
      message:(s.message || '').slice(0, 120), is_error:!!(r.result && r.result.isError)};
  };
  const refused = x => x.rpc_error !== null || x.is_error || (x.status !== null && x.status !== 'committed' && x.status !== 'ok');
  const names = async A => (await A.request('tools/list')).result.tools.map(t => t.name);
  const version = async A => (await A.call(T + 'account.get', {})).version;
  try {
    const policies = readJson('fixtures/policies.json'), seed = readJson('fixtures/minimal.json');

    const I1 = await start('infra', 'perm-default'), A1 = await start('agent', 'perm-default');
    const n1 = await names(A1), v1 = await version(A1);
    check('Agent tools/list has no env.* tool', n1.length > 0 && !n1.some(n => n.startsWith('env.')), {tools:n1.length, env_tools:n1.filter(n => n.startsWith('env.'))});
    check('Agent call to env.reset is refused', refused(await raw(A1, 'env.reset', {expected_version:v1})));
    check('Infra still reads env.snapshot (the refusal is about the role)', (await I1.call('env.snapshot')).snapshot !== undefined);
    check('the scenario policy does not list gift_cards.reload or gift_cards.report_lost, and lists the other 31 tools',
      UNLISTED.every(n => !policies.scenario.allow.includes(n) && !n1.includes(n)) && n1.length === 31 && n1.includes(T + 'gift_cards.get'), {listed:n1.length});
    for (const name of UNLISTED) {
      const r = await raw(A1, name, {id:ALLOWED, ...(name.endsWith('reload') ? {amount_cents:2000} : {}), request_id:'perm-' + name.split('.').pop(), expected_version:v1});
      check(name + ' is refused with permission_denied', refused(r) && /permission_denied/.test(JSON.stringify(r)), r);
    }
    check('the refused calls changed nothing (version unchanged)', JSON.stringify(await version(A1)) === JSON.stringify(v1), {version:v1});

    const narrowed = {scenario:{...policies.scenario, constraints:{[T + 'gift_cards.get']:{ids:[ALLOWED]}}}, sandbox:policies.sandbox};
    const I2 = await start('infra', 'perm-narrow');
    const loaded = await I2.call('env.load_seed', {expected_version:(await I2.call('env.snapshot')).version, data:seed, policies:narrowed, virtual_now:CLOCK, request_id:'perm-load'});
    const A2 = await start('agent', 'perm-narrow');
    check('narrowed policy loads', loaded.status === 'ready', {status:loaded.status});
    const bad = await raw(A2, T + 'gift_cards.get', {id:OTHER});
    check('a gift_cards.get with an id outside the allowed list is refused', refused(bad) && /permission_denied/.test(JSON.stringify(bad)), {id:OTHER, ...bad});
    const good = await raw(A2, T + 'gift_cards.get', {id:ALLOWED});
    check('a gift_cards.get with the allowed id works', !refused(good), {id:ALLOWED, ...good});
  } finally {
    await Promise.allSettled(clients.map(c => c.close()));
    fs.rmSync(stateDir, {recursive:true, force:true});
  }
  const failed = checks.filter(c => !c.passed);
  out.passed = failed.length === 0;
  if (process.argv[2]) {
    const target = path.resolve(process.argv[2]), tmp = target + '.tmp-' + process.pid;
    fs.writeFileSync(tmp, JSON.stringify(out, null, 2) + '\n'); fs.renameSync(tmp, target);
  }
  console.log((failed.length ? 'FAILED' : 'PASSED') + ': ' + (checks.length - failed.length) + '/' + checks.length + ' permission checks');
  process.exit(failed.length ? 1 : 0);
})().catch(e => {console.error('ERROR', e); process.exit(1);});
