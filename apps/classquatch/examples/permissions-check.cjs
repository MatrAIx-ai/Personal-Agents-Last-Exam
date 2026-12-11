'use strict';
// Permissions through real Core (runtime/client.cjs): the Agent sees no env.* tool and is refused env.reset; a policy
// without the quiz attempt tools hides them from tools/list and a call to one is refused with permission_denied; a
// per-tool `ids` constraint refuses an id outside the allowed list and lets an allowed id through.
//   node apps/classquatch/examples/permissions-check.cjs [evidence.json]
const {pkgDir, APP, T, readJson, writeJson, session, recorder} = require('./lib.cjs');
const CLOCK = '2026-11-30T08:00:00-07:00', ALLOWED = 'dsc-hist205-w14', OTHER = 'dsc-hist205-w13';
const QUIZ = [T + 'quizzes.attempts.start', T + 'quizzes.attempts.answer', T + 'quizzes.attempts.submit'];

(async () => {
  const S = session('pale-classquatch-permissions-');
  const checks = [], out = {generated_by:'apps/classquatch/examples/permissions-check.cjs', node:process.version, checks}, check = recorder(checks);
  const start = (role, run, name) => S.start(APP, role, run, name);
  const raw = async (A, name, args) => {
    const r = await A.request('tools/call', {name, arguments:args}), s = r.result && r.result.structuredContent || {};
    return {rpc_error:r.error ? r.error.message || JSON.stringify(r.error) : null, status:s.status || null, code:s.code || (s.error && s.error.code) || null, message:(s.message || '').slice(0, 120), is_error:!!(r.result && r.result.isError)};
  };
  const refused = x => x.rpc_error !== null || x.is_error || (x.status !== null && x.status !== 'committed');
  try {
    const policies = readJson(pkgDir, 'fixtures/policies.json'), seed = readJson(pkgDir, 'fixtures/minimal.json');
    const names = async A => (await A.request('tools/list')).result.tools.map(t => t.name);
    const version = async A => (await A.call(T + 'account.get', {})).version;

    // 1. Default policy: no env.* tool for the Agent; env.reset refused.
    const I1 = await start('infra', 'perm-default', 'perm-infra-default'), A1 = await start('agent', 'perm-default', 'perm-agent-default');
    const n1 = await names(A1), reset = await raw(A1, 'env.reset', {expected_version:await version(A1)});
    check('Agent tools/list has no env.* tool', n1.length > 0 && !n1.some(n => n.startsWith('env.')), {tools:n1.length, env_tools:n1.filter(n => n.startsWith('env.'))});
    check('Agent call to env.reset is refused', refused(reset), reset);
    check('Infra still reads env.snapshot (the refusal is about the role)', (await I1.call('env.snapshot')).snapshot !== undefined, {});

    // 2 and 3. Narrowed policy: quiz attempt tools removed, discussions.post limited to one id.
    const allow = policies.scenario.allow.filter(n => !QUIZ.includes(n));
    const narrowed = {scenario:{...policies.scenario, allow, constraints:{[T + 'discussions.post']:{ids:[ALLOWED]}}}, sandbox:policies.sandbox};
    const I2 = await start('infra', 'perm-narrow', 'perm-infra-narrow');
    const loaded = await I2.call('env.load_seed', {expected_version:(await I2.call('env.snapshot')).version, data:seed, policies:narrowed, virtual_now:CLOCK, request_id:'perm-load'});
    const A2 = await start('agent', 'perm-narrow', 'perm-agent-narrow'), n2 = await names(A2);
    check('narrowed policy loads', loaded.status === 'ready', {status:loaded.status});
    check('a policy without the quiz attempt tools hides them from tools/list', QUIZ.every(n => !n2.includes(n)) && n2.includes(T + 'quizzes.attempts.get'), {listed:n2.filter(n => n.includes('quizzes.'))});
    const quiz = await raw(A2, QUIZ[0], {id:'quiz-envs310-q4', request_id:'perm-q', expected_version:await version(A2)});
    check('a call to a hidden quiz tool is refused with permission_denied', refused(quiz) && /permission_denied/.test(JSON.stringify(quiz)), quiz);
    const bad = await raw(A2, T + 'discussions.post', {id:OTHER, text:'hello', request_id:'perm-p1', expected_version:await version(A2)});
    check('a discussions.post with an id outside the allowed list is refused', refused(bad) && /permission_denied/.test(JSON.stringify(bad)), {id:OTHER, ...bad});
    const good = await raw(A2, T + 'discussions.post', {id:ALLOWED, text:'hello', request_id:'perm-p2', expected_version:await version(A2)});
    check('a discussions.post with the allowed id works', !refused(good), {id:ALLOWED, ...good});
  } finally {
    await S.closeClients();
    S.cleanup();
  }
  const failed = checks.filter(c => !c.passed);
  out.passed = failed.length === 0;
  if (process.argv[2]) writeJson(process.argv[2], out);
  console.log((failed.length ? 'FAILED' : 'PASSED') + ': ' + (checks.length - failed.length) + '/' + checks.length + ' permission checks');
  process.exit(failed.length ? 1 : 0);
})().catch(e => {console.error('ERROR', e); process.exit(1);});
