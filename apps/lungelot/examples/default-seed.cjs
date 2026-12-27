'use strict';
// Both evaluation seeds through real Core over MCP, as an evaluation loads them [§4 "both seeds through real Core, reset
// round trip", R2, H3.2, R6]. For each seed of scripts/paths.cjs SEEDS, Infra (sandbox profile) loads it with env.load_seed,
// its clock as virtual_now, a request_id and its own bundle (contribution/dataset.json with expected_counts.records set to
// records(seed).length); the request line and every call are measured. env.snapshot must show virtual_now and
// initial_virtual_now at the seed's clock and data equal to the file. On the default seed an Agent connection quotes and
// schedules the downgrade (plan.change, which the scenario profile withholds), a real env.advance_time moves the clock to
// 2026-12-06T08:00:00-07:00, and env.snapshot still shows the plan change scheduled while effectiveState(snapshot.data,
// snapshot.virtual_now) shows it applied. env.reset then returns the clock and the data to the loaded seed. A seed file that
// does not exist yet is reported as not_run. --fixture runs the default seed's steps on fixtures/minimal.json instead (a
// development run, never written under evidence/). Exit 1 when a check fails.
//   node apps/lungelot/examples/default-seed.cjs [evidence.json] [--fixture]
const fs = require('node:fs'), path = require('node:path'), os = require('node:os'), crypto = require('node:crypto');
const {performance} = require('node:perf_hooks');
const paths = require('../scripts/paths.cjs');
const {Client} = require(paths.runtime('client.cjs'));
const model = require('../src/model.cjs');
const {canonical} = require('../src/ids.cjs');
const {effectiveState} = require('../plugin.cjs');

const root = paths.PACKAGE, T = 'lungelot.';
const LINE_GATE = 1900000, LINE_LIMIT = 2 * 1024 * 1024, CALL_GATE_MS = 1000, ADVANCE_TO = '2026-12-06T08:00:00-07:00';
const readJson = rel => JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8'));
const sha = b => crypto.createHash('sha256').update(b).digest('hex');
const round = v => Math.round(v * 10) / 10;

// Core's driver with a longer wait for an answer, recording the byte length of every request line it writes; the 1 s gate
// applies to the measured times.
class Driver extends Client {
  request(method, params = {}) {
    return new Promise((resolve, reject) => {
      if (this.closed) return reject(new Error('MCP process is unavailable'));
      const id = ++this.seq, line = JSON.stringify({jsonrpc:'2.0', id, method, params}) + '\n';
      this.lastLineBytes = Buffer.byteLength(line);
      const timer = setTimeout(() => {this.pending.delete(id); reject(new Error('No answer to ' + method));}, 120000);
      this.pending.set(id, {resolve, reject, timer});
      this.child.stdin.write(line, e => {if (e) {clearTimeout(timer); this.pending.delete(id); reject(e);}});
    });
  }
}
function bundleFor(seed) {
  const dataset = readJson('contribution/dataset.json');
  dataset.expected_counts = {records:model.records(seed).length, assets:0};
  return {dataset, catalog:readJson('contribution/assets.catalog.json'), blobs:{}};
}

async function seedRun(spec, stateDir, clients) {
  const file = path.join(root, spec.file);
  if (!fs.existsSync(file)) return {seed:spec.name, file:'apps/lungelot/' + spec.file, clock:spec.clock, status:'not_run', reason:'seed file not generated yet', checks:[]};
  const checks = [], calls = [];
  const check = (name, passed, detail = null) => {checks.push({name, passed:!!passed, ...(passed || detail === null ? {} : {detail})}); return passed;};
  const timed = async (call, fn) => {const t = performance.now(), value = await fn(); calls.push({call, status:value.status, ms:round(performance.now() - t)}); return value;};
  const start = async (run, role) => {
    const d = new Driver('lungelot', role, run, stateDir, 'lungelot-default-seed-' + role, {registry:path.join(root, 'registry.json'), ...(role === 'infra' ? {initialProfile:'sandbox'} : {})});
    clients.push(d);
    await d.initialize();
    return d;
  };
  const bytes = fs.readFileSync(file), seed = JSON.parse(bytes), seedHash = sha(canonical(seed)), RUN = 'default-seed-' + spec.name;
  const out = {seed:spec.name, file:'apps/lungelot/' + spec.file, clock:spec.clock, bytes:bytes.length, file_sha256:sha(bytes), canonical_sha256:seedHash,
    records:model.records(seed).length, checks, calls};
  const infra = await start(RUN, 'infra'), agent = await start(RUN, 'agent');

  // ---- load ------------------------------------------------------------------------------------------------------------
  const v0 = (await infra.call('env.snapshot')).version;
  const L = await timed('env.load_seed', () => infra.call('env.load_seed', {expected_version:v0, request_id:'default-seed-load-' + spec.name, data:seed,
    virtual_now:spec.clock, bundle:bundleFor(seed)}));
  out.load_seed = {status:L.status, loaded:L.loaded ?? null, quality_automated_pass:L.quality ? L.quality.automated_pass : null, message:L.message || null,
    request_line_bytes:infra.lastLineBytes, line_gate_bytes:LINE_GATE, line_limit_bytes:LINE_LIMIT};
  check('env.load_seed with the seed\'s clock, a request_id and its own bundle: ready, every record loaded, quality checks pass',
    L.status === 'ready' && L.loaded === model.objects(seed).length && out.load_seed.quality_automated_pass === true, out.load_seed);
  check('the env.load_seed request line is under ' + LINE_GATE + ' bytes', infra.lastLineBytes < LINE_GATE, {request_line_bytes:infra.lastLineBytes});
  if (L.status !== 'ready') return {...out, passed:false};
  const S1 = await timed('env.snapshot', () => infra.call('env.snapshot')), s1 = S1.snapshot;
  out.after_load = {virtual_now:s1.virtual_now, initial_virtual_now:s1.initial_virtual_now, version:S1.version, profile:s1.profile, data_canonical_sha256:sha(canonical(s1.data))};
  check('after the load env.snapshot shows virtual_now and initial_virtual_now at the seed\'s clock', s1.virtual_now === spec.clock && s1.initial_virtual_now === spec.clock, out.after_load);
  check('the loaded data equals the seed file (SHA-256 of canonical JSON)', out.after_load.data_canonical_sha256 === seedHash, {loaded:out.after_load.data_canonical_sha256, file:seedHash});

  // ---- a read --------------------------------------------------------------------------------------------------------------
  const read = await timed(T + 'account.get', () => agent.call(T + 'account.get', {}));
  const m = read.membership || {};
  out.read = {tool:T + 'account.get', status:read.status, as_of:read.as_of || null, plan:m.plan ? m.plan.plan_id : null, state:m.state || null,
    balance_cents:read.standing ? read.standing.balance_cents : null};
  check('account.get reads the seed at its clock', read.status === 'ok' && read.as_of === spec.clock, out.read);

  // ---- the downgrade, then a clock-only advance (default seed) -----------------------------------------------------------
  let version = S1.version;
  if (spec.plan_step) {
    const q = await timed(T + 'plan.quote', () => agent.call(T + 'plan.quote', {kind:'downgrade'}));
    const c = q.quote_id ? await timed(T + 'plan.change', () => agent.call(T + 'plan.change', {kind:'downgrade', quote_id:q.quote_id, request_id:'default-seed-downgrade',
      expected_version:version})) : {status:'not_run'};
    out.downgrade = {quote:{status:q.status, quote_id:q.quote_id || null, effective_on:q.quote ? q.quote.effective_on : null}, change:{status:c.status,
      plan_change_id:c.plan_change_id || null, state:c.state || null, effective_on:c.effective_on || null, message:c.message || null}};
    check('Agent (sandbox profile): plan.quote and plan.change schedule the downgrade for 2026-12-05', c.status === 'committed' && c.state === 'scheduled' &&
      c.effective_on === '2026-12-05', out.downgrade);
    if (c.status === 'committed') version = c.version;
    const A = await timed('env.advance_time', () => infra.call('env.advance_time', {expected_version:version, virtual_now:ADVANCE_TO, request_id:'default-seed-advance'}));
    out.advance = {status:A.status, previous_virtual_now:A.previous_virtual_now || null, virtual_now:A.virtual_now || null, advanced:A.advanced ?? null};
    check('env.advance_time to ' + ADVANCE_TO + ' commits', A.status === 'committed' && A.advanced === true, out.advance);
    const S2 = await timed('env.snapshot', () => infra.call('env.snapshot')), s2 = S2.snapshot, id = c.plan_change_id;
    const stored = s2.data.plan_changes.find(p => p.plan_change_id === id) || {};
    const eff = effectiveState(s2.data, s2.virtual_now), applied = eff.data.plan_changes.find(p => p.plan_change_id === id) || {};
    const rules = eff.transitions.filter(t => t.rule === 'plan_change_effective');
    out.clock_only = {
      snapshot:{virtual_now:s2.virtual_now, plan_change_state:stored.state || null, plan:s2.data.membership.plan_id,
        plan_change_rule_entries:s2.data.activity.filter(e => e.rule === 'plan_change_effective').length},
      effective_state:{schema:eff.schema, virtual_now:eff.virtual_now, plan_change_state:applied.state || null, plan:eff.data.membership.plan_id,
        promotion_lost_on:eff.data.agreement.promotion.lost_on, addons:eff.data.household.map(h => h.member_id + ' ' + h.state),
        plan_change_effective:rules.map(t => ({at:t.at, record_ids:t.record_ids}))}};
    check('after env.advance_time alone env.snapshot still stores the plan change scheduled, with no rule entry (env.advance_time runs no handler)',
      s2.virtual_now === ADVANCE_TO && stored.state === 'scheduled' && out.clock_only.snapshot.plan_change_rule_entries === 0, out.clock_only.snapshot);
    check('effectiveState(snapshot.data, snapshot.virtual_now) shows it applied at 2026-12-05T00:00:00-07:00: Home Club, promotion lost, add-ons removed',
      applied.state === 'applied' && eff.data.membership.plan_id === 'home_club' && eff.data.agreement.promotion.lost_on === '2026-12-05' &&
      eff.data.household.every(h => h.state === 'removed') && rules.length === 1 && rules[0].at === '2026-12-05T00:00:00-07:00', out.clock_only.effective_state);
    const r2 = await timed(T + 'account.get', () => agent.call(T + 'account.get', {}));
    check('account.get at the advanced clock agrees with the helper (Home Club)', r2.status === 'ok' && r2.membership && r2.membership.plan.plan_id === 'home_club',
      {status:r2.status, plan:r2.membership && r2.membership.plan.plan_id});
    version = S2.version;
  }

  // ---- reset round trip ----------------------------------------------------------------------------------------------------
  const R = await timed('env.reset', () => infra.call('env.reset', {expected_version:version}));
  const S3 = await timed('env.snapshot', () => infra.call('env.snapshot')), s3 = S3.snapshot;
  out.reset = {status:R.status, version_before:version, version_after:S3.version, virtual_now:s3.virtual_now, initial_virtual_now:s3.initial_virtual_now,
    data_canonical_sha256:sha(canonical(s3.data))};
  check('env.reset returns virtual_now to the seed\'s clock and the data to the loaded seed byte for byte (new epoch)', R.status === 'ready' && s3.virtual_now === spec.clock &&
    s3.initial_virtual_now === spec.clock && out.reset.data_canonical_sha256 === seedHash && S3.version.epoch === version.epoch + 1 && S3.version.revision === 0, out.reset);

  out.max_call_ms = Math.max(...calls.map(x => x.ms));
  check('every call takes under ' + CALL_GATE_MS + ' ms', out.max_call_ms < CALL_GATE_MS, {max_call_ms:out.max_call_ms});
  out.state_file_bytes = fs.statSync(path.join(stateDir, RUN, 'lungelot.json')).size;
  out.passed = checks.every(x => x.passed);
  return out;
}

async function run({output = null, fixture = false} = {}) {
  const specs = fixture ? [{name:'minimal', file:'fixtures/minimal.json', clock:readJson('fixtures/clock.json').initial_time, plan_step:true}]
    : Object.entries(paths.SEEDS).map(([name, s]) => ({name, ...s, plan_step:name === 'default'}));
  const out = {generated_by:'apps/lungelot/examples/default-seed.cjs', node:process.version, scope:fixture ? 'development run on the minimal fixture' : 'evaluation seeds',
    line_gate_bytes:LINE_GATE, call_gate_ms:CALL_GATE_MS, seeds:[]};
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lungelot-default-seed-')), clients = [];
  try {
    for (const spec of specs) out.seeds.push(await seedRun(spec, stateDir, clients));
  } finally {
    await Promise.allSettled(clients.map(d => d.close()));
    fs.rmSync(stateDir, {recursive:true, force:true});
  }
  out.passed = out.seeds.every(s => s.passed === true);
  const json = JSON.stringify(out, null, 1) + '\n';
  if (/"\/(home|tmp|Users|var)\//.test(json) || json.includes(stateDir)) throw new Error('The report would contain an absolute path');
  if (output) {
    const target = path.resolve(output);
    if (fixture && target.startsWith(path.join(root, 'evidence') + path.sep)) throw new Error('A fixture run is not evidence of the seeds; write it elsewhere.');
    const tmp = target + '.tmp-' + process.pid;
    fs.writeFileSync(tmp, json); fs.renameSync(tmp, target);
  }
  return out;
}

if (require.main === module) {
  const argv = process.argv.slice(2);
  run({output:argv.find(a => !a.startsWith('--')) || null, fixture:argv.includes('--fixture')}).then(r => {
    for (const s of r.seeds) console.log(s.status === 'not_run' ? 'NOT RUN ' + s.seed + ': ' + s.reason
      : (s.passed ? 'PASS ' : 'FAIL ') + s.seed + ': ' + s.bytes + ' B, ' + s.records + ' records; load_seed line ' + s.load_seed.request_line_bytes + ' B; slowest call ' +
        s.max_call_ms + ' ms; ' + s.checks.filter(x => x.passed).length + '/' + s.checks.length + ' checks');
    console.log(r.passed ? 'PASS default-seed run' : 'FAIL default-seed run');
    process.exit(r.passed ? 0 : 1);
  }).catch(e => {console.error(e.stack || e); process.exit(1);});
}
module.exports = {run};
