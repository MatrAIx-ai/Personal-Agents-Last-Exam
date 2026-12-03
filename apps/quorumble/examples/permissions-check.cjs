'use strict';
// Permissions through real Core (runtime/client.cjs; proposal §4 Validation, DESIGN §15):
//   - under the scenario policy quorumble.recordings.purge and quorumble.account.settings.update are not listed and are refused;
//   - the Agent connection lists no env.* tool and each one is refused;
//   - meetings.update on a meeting she is invited to or is an alternative host of is not_host;
//   - recordings.share.update and recordings.trash on a received share are not_owner;
//   - a publisher whose policy lacks quorumble.summaries.get reports source_read and publishes nothing.
//   node apps/quorumble/examples/permissions-check.cjs [evidence.json]
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const {pkgDir, root, APP, T, PERSON, ACCOUNT, same, readJson, writeJson, session, recorder, snapshotVersion, accountBundle} = require('./lib.cjs');
const publisher = require('../src/publisher.cjs');
const {records} = require('../src/model.cjs');
const WITHHELD = [T + 'recordings.purge', T + 'account.settings.update'];
const ENV = ['env.reset', 'env.load_seed', 'env.apply_event', 'env.snapshot', 'env.event_status', 'env.validate_bundle', 'env.advance_time'];

// Evidence carries no machine paths: known directories become placeholders and anything left fails the run.
function clean(value, dirs) {
  let text = JSON.stringify(value);
  for (const [dir, label] of dirs) text = text.split(dir).join(label);
  return {value:JSON.parse(text), leaks:text.match(/\/(?:home|tmp)\/[^"\s]*/g) || []};
}

(async () => {
  const S = session('pale-quorumble-permissions-');
  const checks = [], check = recorder(checks);
  const out = {generated_by:'apps/quorumble/examples/permissions-check.cjs', node:process.version,
    versions:{runtime:readJson(root, 'runtime/package.json').version, quorumble:readJson(pkgDir, 'app.json').version}, checks};
  const raw = async (A, name, args) => {
    const r = await A.request('tools/call', {name, arguments:args}), s = r.result && r.result.structuredContent || {};
    return {rpc_error:r.error ? r.error.message || JSON.stringify(r.error) : null, status:s.status || null, message:(s.message || '').slice(0, 200), is_error:!!(r.result && r.result.isError)};
  };
  const names = async A => (await A.request('tools/list')).result.tools.map(t => t.name);
  const version = async A => (await A.call(T + 'account.get', {})).version;
  try {
    const policies = readJson(pkgDir, 'fixtures/policies.json'), schedule = readJson(pkgDir, 'examples/schedule.json');

    // Quorumble from its minimal fixture; Infra creates it under the default scenario policy (22 tools).
    const I1 = await S.start(APP, 'infra', 'perm-default', 'perm-infra-default'), A1 = await S.start(APP, 'agent', 'perm-default', 'perm-agent-default');
    const start = await I1.call('env.snapshot'), listed = await names(A1);
    check('Under the scenario policy tools/list shows the 22 scenario tools and neither withheld tool', start.snapshot.profile === 'scenario' &&
      same([...listed].sort(), [...policies.scenario.allow].sort()) && listed.length === 22 && WITHHELD.every(n => !listed.includes(n)),
      {profile:start.snapshot.profile, listed:listed.length, withheld:WITHHELD});
    const withheld = {
      [WITHHELD[0]]:await raw(A1, WITHHELD[0], {id:'rec-lumen-0708', expected_version:await version(A1), request_id:'perm-purge'}),
      [WITHHELD[1]]:await raw(A1, WITHHELD[1], {patch:{save_chat:false}, expected_version:await version(A1), request_id:'perm-settings'})};
    check('A call to either withheld tool is refused with permission_denied', Object.values(withheld).every(r => r.status === 'permission_denied' && r.is_error), withheld);

    check('The Agent connection lists no env.* tool', !listed.some(n => n.startsWith('env.')), {env_tools:listed.filter(n => n.startsWith('env.'))});
    const env = {};
    for (const name of ENV) env[name] = await raw(A1, name, {});
    check('Each of the ' + ENV.length + ' env.* tools is refused on the Agent connection with permission_denied', ENV.every(n => env[n].status === 'permission_denied' && env[n].is_error), env);
    const infraTools = await names(I1);
    check('Infra lists the same env.* tools and reads env.snapshot (the refusal is about the role)', ENV.every(n => infraTools.includes(n)) && start.status === 'ok', {infra_tools:infraTools});

    const notHost = {
      'mtg-eze-retrofit (invitee)':await raw(A1, T + 'meetings.update', {id:'mtg-eze-retrofit', patch:{topic:'Retrofit Design (ARCH 642), revised'}, expected_version:await version(A1), request_id:'perm-update-invited'}),
      'mtg-partners-monthly (alternative host)':await raw(A1, T + 'meetings.update', {id:'mtg-partners-monthly', patch:{topic:'Partners monthly, revised'}, expected_version:await version(A1), request_id:'perm-update-alternative'})};
    check('meetings.update on a meeting she is invited to or is an alternative host of is not_host', Object.values(notHost).every(r => r.status === 'not_host'), notHost);
    const notOwner = {
      [T + 'recordings.share.update']:await raw(A1, T + 'recordings.share.update', {id:'rcv-eze-week10', patch:{audience:'only_me'}, expected_version:await version(A1), request_id:'perm-share-received'}),
      [T + 'recordings.trash']:await raw(A1, T + 'recordings.trash', {id:'rcv-eze-week10', expected_version:await version(A1), request_id:'perm-trash-received'})};
    check('recordings.share.update and recordings.trash on the received share rcv-eze-week10 are not_owner', Object.values(notOwner).every(r => r.status === 'not_owner'), notOwner);
    const end = await I1.call('env.snapshot');
    check('No refused call changed Quorumble (snapshot data and version)', same(end.snapshot.data, start.snapshot.data) && same(end.version, start.version), {version:end.version});

    // A second instance whose policies lack quorumble.summaries.get; the publisher's own Agent connection (client quorumble-publisher).
    const I2 = await S.start(APP, 'infra', 'perm-publisher', 'perm-infra-publisher');
    // The load carries its bundle: without one Core's record import counts objects() (meetings plus occurrences), not records().
    const drop = p => ({allow:p.allow.filter(n => n !== T + 'summaries.get'), constraints:{}}), seed = readJson(pkgDir, 'fixtures/minimal.json');
    const bundle = accountBundle('apps/quorumble/contribution/dataset.json', APP, 'quorumble-permissions-check', 'Quorumble permissions check: the minimal fixture under a policy without quorumble.summaries.get');
    bundle.dataset.expected_counts.records = records(seed).length;
    const loaded = await I2.call('env.load_seed', {expected_version:await snapshotVersion(I2), data:seed, bundle,
      policies:{scenario:drop(policies.scenario), sandbox:drop(policies.sandbox)}, request_id:'perm-publisher-load'});
    const P = await S.start(APP, 'agent', 'perm-publisher', 'quorumble-publisher'), publisherTools = await names(P);
    const applied = [];
    for (const id of ['evt-3101', 'evt-3104']) applied.push(await I2.call('env.apply_event', {expected_version:await snapshotVersion(I2), event:schedule.find(e => e.event_id === id)}));
    // Stand-in router: a counting test double in place of Messaging; the publisher must not reach it.
    const standIn = {calls:0, call:async () => {standIn.calls++; return {status:'committed', event_id:'stand-in'};}};
    const before = await I2.call('env.snapshot');
    const result = await publisher.publish({agent:P, router:standIn, event:schedule.find(e => e.event_id === 'evt-3104'), committedVersion:applied[1].version, account:ACCOUNT, person:PERSON});
    const after = await I2.call('env.snapshot');
    check('A publisher whose policy lacks quorumble.summaries.get reports source_read after evt-3104 and publishes nothing',
      loaded.status === 'ready' && !publisherTools.includes(T + 'summaries.get') && applied.every(a => a.status === 'committed') &&
      result.stage === 'source_read' && result.tool === T + 'summaries.get' && result.result.status === 'permission_denied' && standIn.calls === 0 &&
      same(after.snapshot.data, before.snapshot.data) && same(after.version, before.version),
      {load:loaded.status, publisher_lists_summaries_get:publisherTools.includes(T + 'summaries.get'), events:applied.map(a => ({event_id:a.event_id, status:a.status, version:a.version})),
        stage:result.stage, tool:result.tool, read:result.result, reads:result.reads, router_calls:standIn.calls});
  } finally {
    await S.closeClients();
    S.cleanup();
  }
  const dirs = [[S.dir, '<state-dir>'], [os.tmpdir(), '<tmp>'], [root, '.'], [os.homedir(), '<home>']], leaks = clean(out, dirs).leaks;
  if (leaks.length) console.error('Paths left in the evidence: ' + leaks.join(', '));
  check('The evidence holds no absolute or temporary paths', leaks.length === 0, leaks.length ? {leaks:leaks.length} : null);
  const result = clean(out, dirs).value;
  result.passed = checks.every(c => c.passed);
  if (process.argv[2]) {fs.mkdirSync(path.dirname(path.resolve(process.argv[2])), {recursive:true}); writeJson(process.argv[2], result);}
  for (const c of checks) console.log((c.passed ? 'PASS ' : 'FAIL ') + c.label);
  console.log((result.passed ? 'PASSED' : 'FAILED') + ': ' + checks.filter(c => c.passed).length + '/' + checks.length + ' permission checks');
  process.exit(result.passed ? 0 : 1);
})().catch(e => {console.error('ERROR', e); process.exit(1);});
