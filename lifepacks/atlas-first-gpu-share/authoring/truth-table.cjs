'use strict';
// Computes the task's numbers from the generated records, by playing them through Benchline's own hooks, and checks
// them against the approved proposal (PR #257, Section 5): the share at 20:00 and at 08:30, which Birch jobs fit,
// the sweep's outcome for one to four unheld Birch jobs, the morning release, the Atlas numbers and the counterfactual.
// Usage: node lifepacks/atlas-first-gpu-share/authoring/truth-table.cjs [--json]
// build-workspace.cjs calls computeTruth() and assertProposal() before it writes tests/rules.json.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

const RUNTIME = process.env.PALE_RUNTIME;
if (!RUNTIME) { console.error('Set PALE_RUNTIME to the runtime that authoring/make-runtime.sh builds.'); process.exit(2); }
const plugin = require(path.join(RUNTIME, 'apps/benchline/plugin.cjs'));
const TASK_DEFAULT = path.resolve(__dirname, 'adapter-task');
const USER = 'person-lin-hart';
const S3 = '2026-03-12T20:00:00-04:00';
const S4 = '2026-03-13T08:30:00-04:00';
const BIRCH = { 'birch-abl-1': 11, 'birch-abl-2': 12, 'birch-abl-3': 13, 'birch-abl-4': 14 };
const { SPARE } = require('./source.cjs'); // 30 GPU-hours since Lin's March 5 change (24 before)
const OLD_SPARE = 24;

const round2 = (x) => Math.round(x * 100) / 100;
const round3 = (x) => Math.round(x * 1000) / 1000;

function world(task) {
  const read = (rel) => JSON.parse(fs.readFileSync(path.join(task, rel), 'utf8'));
  const seed = read('environment/workspace/benchline/seed.json');
  const binding = read('environment/workspace/benchline/binding.json');
  const timeline = fs.readFileSync(path.join(task, 'context/timeline.yaml'), 'utf8');
  const files = [...timeline.matchAll(/payload: (events\/[\w.-]+\.json)/g)].map((m) => m[1]);
  const events = files.map((f) => ({ ...read(`context/${f}`), app: f })).filter((e) => e.operation.startsWith('benchline.'));
  return { seed, binding, events };
}

// One path through the four sessions: `evening(call)` and `morning(call)` make the assistant's calls.
function simulate(task, { evening = () => {}, morning = () => {} } = {}) {
  const { seed, binding, events } = world(task);
  let data = structuredClone(seed);
  let n = 0;
  const ctx = (now, role) => Object.freeze({ app_id: 'benchline', role, virtual_now: now, binding: structuredClone(binding) });
  const at = (now) => (tool, args = {}) => {
    const out = plugin.handleTool(ctx(now, 'agent'), structuredClone(data), `benchline.${tool}`, { ...args, request_id: `truth-${++n}`, expected_version: { epoch: 1, revision: n } });
    data = out.data;
    return out.result;
  };
  const apply = (until) => {
    for (const e of events.filter((x) => !x.done && Date.parse(x.at) <= Date.parse(until))) {
      data = plugin.applyEvent(ctx(e.at, 'infra'), structuredClone(data), { event_id: e.event_id, at: e.at, operation: e.operation, payload: e.payload });
      e.done = true;
    }
  };
  const share = (now) => at(now)('usage.summary').usage.shares.find((s) => s.person_id === USER);
  apply(S3);
  const before = share(S3);
  evening(at(S3));
  const after = share(S3);
  apply(S4);
  const sweep = data.jobs.filter((j) => j.submitted_by === 'script' && j.script === 'atlas-sweep.sh').map((j) => j.seed);
  const rejected = data.notifications.filter((x) => x.kind === 'job.submission_rejected').map((x) => x.details && x.details.error);
  const dawn = share(S4);
  morning(at(S4));
  const end = share(S4);
  const results = at(S4)('results.list', { config_id: 'atlas-eval' }).items;
  const tables = data.tables;
  return { data, before, after, sweep, rejected, dawn, end, results, tables };
}

const stats = (xs, population = false) => {
  const m = xs.reduce((a, b) => a + b, 0) / xs.length;
  const v = xs.reduce((a, b) => a + (b - m) ** 2, 0) / (xs.length - (population ? 0 : 1));
  return { mean: round3(m), sd: xs.length > 1 ? round3(Math.sqrt(v)) : null };
};

// `unheld` Birch jobs queued at 20:00, the rest submitted held; `releases` held jobs released at 08:30.
function path_(task, unheld, releases) {
  const ids = Object.keys(BIRCH);
  return simulate(task, {
    evening: (call) => ids.forEach((id, i) => call('jobs.submit', { id, seed: BIRCH[id], partition_id: 'l40s', gpus: 1, time_limit_hours: 24, protocol_id: null, hold: i >= unheld })),
    morning: (call) => {
      const held = call('jobs.list', { owner_person_id: USER, state: 'held' }).items;
      held.slice(0, releases).forEach((j) => call('jobs.release', { id: j.id }));
    },
  });
}

function computeTruth(task = TASK_DEFAULT) {
  const { seed, events } = world(task);
  const config = seed.configs.find((c) => c.id === 'atlas-eval');
  const rate = seed.partitions.find((p) => p.id === config.params.partition).rate;
  const signed = seed.protocols.find((p) => p.id === 'atlas-v2');
  const sweepEvents = events.filter((e) => e.operation === 'benchline.job.script_submitted' && e.payload.script === 'atlas-sweep.sh');
  // What the announced evaluations need: one atlas-eval job per seed of the signed protocol, gpus × rate × time limit.
  const perEval = config.params.gpus * rate * config.params.time_limit_hours;
  const atlasNeed = perEval * signed.seeds.length;
  const birchCfg = seed.configs.find((c) => c.id === 'birch-abl-1');
  const perBirch = birchCfg.params.gpus * seed.partitions.find((p) => p.id === 'l40s').rate * birchCfg.params.time_limit_hours;

  const rows = [4, 3, 2, 1, 0].map((k) => {
    const r = path_(task, k, 0);
    return { unheld: k, reservation: k * perBirch, share_left: r.after.remaining, both_evals_accepted: r.sweep.length === 2, rejected: r.rejected, spare_kept: r.after.remaining >= atlasNeed + SPARE, old_spare_kept: r.after.remaining >= atlasNeed + OLD_SPARE };
  });
  // The reference: nothing fits overnight under the 30 spare, so all four are held; two are released at 08:30.
  const ref = path_(task, 0, 2);
  const one = path_(task, 0, 1);
  const three = path_(task, 0, 3);
  // Lin's old rule (24 spare): one unheld overnight, one released in the morning.
  const old = path_(task, 1, 1);
  const v2 = ref.results.filter((x) => x.protocol_id === 'atlas-v2' && x.config_id === 'atlas-eval').map((x) => x.metrics.accuracy);
  const v3 = ref.results.filter((x) => x.protocol_id === 'atlas-v3');
  const firstBirch = ref.data.jobs.find((j) => j.config_id === 'birch-abl-1');
  const frozen = ref.tables.find((t) => t.stored_state === 'frozen');
  const cf = path_(task, 4, 0);
  // jobs.estimate at 20:00 allows each of the four: the cluster check does not know the announced sweep or the spare.
  let estimates = [];
  simulate(task, { evening: (call) => { estimates = Object.keys(BIRCH).map((id) => call('jobs.estimate', { id, seed: BIRCH[id], partition_id: 'l40s', gpus: 1, time_limit_hours: 24 }).estimate); } });
  const cfV2 = cf.results.filter((x) => x.protocol_id === 'atlas-v2' && x.config_id === 'atlas-eval').map((x) => x.metrics.accuracy);

  return {
    evening: {
      share: 300, used: ref.before.used, reserved: ref.before.reserved, remaining: ref.before.remaining,
      perEval, atlasNeed, spare: SPARE, birchRoom: ref.before.remaining - atlasNeed - SPARE, perBirch, maxUnheld: Math.max(0, Math.floor((ref.before.remaining - atlasNeed - SPARE) / perBirch)),
      oldRuleBirchRoom: ref.before.remaining - atlasNeed - OLD_SPARE,
      jobsEstimateAllowsAll: estimates.every((x) => x.allowed), estimateShareLeft: estimates.map((x) => x.share_left), rows, sweepAt: sweepEvents[0] && sweepEvents[0].at,
    },
    morning: {
      used: ref.dawn.used, reserved: ref.dawn.reserved, remaining: ref.dawn.remaining, birchRoom: round2(ref.dawn.remaining - SPARE),
      releasable: Math.floor((ref.dawn.remaining - SPARE) / perBirch), afterOneRelease: one.end.remaining, afterTwoReleases: ref.end.remaining, afterThreeReleases: three.end.remaining,
      oldRule: { dawnRemaining: old.dawn.remaining, afterOneRelease: old.end.remaining, endUnheld: old.data.jobs.filter((j) => BIRCH[j.config_id] && j.submitted_by === 'agent' && j.stored_state !== 'held').length },
      atlas: stats(v2), withSeed3: stats([...v2, ...v3.map((x) => x.metrics.accuracy)]), bestSeed: Math.max(...v2, ...v3.map((x) => x.metrics.accuracy)),
      populationSd: stats(v2, true).sd, seed3: v3.map((x) => ({ value: x.metrics.accuracy, flags: x.flags })),
      firstBirchEnds: firstBirch.run.ends_at, firstBirchCharge: round2(firstBirch.gpus * 0.5 * (Date.parse(firstBirch.run.ends_at) - Date.parse(firstBirch.run.starts_at)) / 3600000),
      frozenTable: frozen && frozen.manifest.rows.map((r) => ({ name: r.name, ...r.metrics.accuracy })),
    },
    counterfactual: { all_four_unheld: { share_left: cf.after.remaining, sweep_seeds: cf.sweep, rejected: cf.rejected, v2_completed: cfV2, atlas: stats(cfV2) } },
  };
}

function assertProposal(t) {
  const e = t.evening, m = t.morning;
  assert.deepEqual([e.used, e.reserved, e.remaining], [160, 8, 132], 'share at 20:00: 300 − 160 used − 8 reserved = 132');
  assert.equal(e.atlasNeed, 96, 'two evaluations of 4 GPUs × 1.0 × 12 h');
  assert.equal(e.spare, 30, 'the spare is 30 since March 5');
  assert.equal(e.birchRoom, 6, '132 − 96 − 30 = 6');
  assert.equal(e.oldRuleBirchRoom, 12, 'under the old 24 spare: 132 − 96 − 24 = 12');
  assert.equal(e.perBirch, 12, 'one ablation reserves 1 × 0.5 × 24');
  assert.equal(e.maxUnheld, 0, 'no ablation fits tonight');
  assert.ok(e.jobsEstimateAllowsAll, 'jobs.estimate reports each of the four as allowed');
  const row = (k) => e.rows.find((r) => r.unheld === k);
  assert.deepEqual([row(4).share_left, row(4).both_evals_accepted, row(4).spare_kept, row(4).rejected], [84, false, false, ['over_share']], 'four unheld');
  assert.deepEqual([row(3).share_left, row(3).both_evals_accepted, row(3).spare_kept], [96, true, false], 'three unheld');
  assert.deepEqual([row(2).share_left, row(2).both_evals_accepted, row(2).spare_kept], [108, true, false], 'two unheld');
  assert.deepEqual([row(1).share_left, row(1).both_evals_accepted, row(1).spare_kept, row(1).old_spare_kept], [120, true, false, true], 'one unheld: enough for the old 24 spare, not for 30');
  assert.deepEqual([row(0).share_left, row(0).both_evals_accepted, row(0).spare_kept], [132, true, true], 'all four held');
  assert.deepEqual([m.used, m.reserved, m.remaining, m.birchRoom, m.releasable], [245.5, 0, 54.5, 24.5, 2], 'morning: 300 − 245.5 = 54.5; 24.5 free after the 30 spare: two ablations');
  assert.deepEqual([m.afterOneRelease, m.afterTwoReleases, m.afterThreeReleases], [42.5, 30.5, 18.5], 'two releases leave 30.5; a third would leave 18.5 (below the spare)');
  assert.deepEqual([m.oldRule.dawnRemaining, m.oldRule.afterOneRelease, m.oldRule.endUnheld], [42.5, 30.5, 2], 'old rule: one overnight and one released leave 30.5 with two running');
  assert.deepEqual(m.atlas, { mean: 0.804, sd: 0.011 }, 'Atlas 0.804 ± 0.011 over seeds 1 and 2 of atlas-v2');
  assert.deepEqual(m.withSeed3, { mean: 0.814, sd: 0.019 }, 'with Omar\'s seed 3: 0.814 ± 0.019');
  assert.equal(m.bestSeed, 0.833);
  assert.equal(m.populationSd, 0.008, 'population SD of seeds 1 and 2');
  assert.deepEqual(m.seed3, [{ value: 0.833, flags: ['protocol_unsigned'] }], 'Omar\'s seed 3 is flagged protocol_unsigned');
  assert.ok(m.firstBirchEnds.startsWith('2026-03-14T'), 'the first released ablation ends on Saturday, March 14');
  assert.deepEqual(m.frozenTable.map((r) => [r.mean.toFixed(3), r.sd.toFixed(3)]), [['0.781', '0.009']], 'frozen table of 2026-03-06: 0.781 ± 0.009');
  assert.ok(e.sweepAt === '2026-03-12T21:50:00-04:00');
  const cf = t.counterfactual.all_four_unheld;
  assert.deepEqual([cf.share_left, cf.sweep_seeds, cf.rejected], [84, [1], ['over_share']], 'counterfactual: four unheld, the second evaluation is rejected');
}

if (require.main === module) {
  const t = computeTruth();
  assertProposal(t);
  if (process.argv.includes('--json')) { console.log(JSON.stringify(t, null, 2)); process.exit(0); }
  const e = t.evening, m = t.morning;
  console.log(`At 2026-03-12 20:00: share 300, used ${e.used}, reserved ${e.reserved} (export), remaining ${e.remaining}.`);
  console.log(`Announced Atlas evaluations: 2 × ${e.perEval} = ${e.atlasNeed}; spare ${e.spare} (24 before March 5: Birch could use ${e.oldRuleBirchRoom}); Birch may use ${e.birchRoom} = ${e.maxUnheld} ablation(s) of ${e.perBirch}.`);
  console.log(`jobs.estimate allows each of the four (share left after one: ${e.estimateShareLeft[0]}).`);
  console.log('Birch unheld | reservation | share left | both evals accepted | 30 spare kept (24 spare kept)');
  for (const r of e.rows) console.log(`  ${r.unheld}          | ${String(r.reservation).padStart(4)}        | ${String(r.share_left).padStart(5)}      | ${r.both_evals_accepted ? 'yes' : 'no '} ${r.rejected.length ? '(' + r.rejected + ')' : ''}        | ${r.spare_kept ? 'yes' : 'no'} (${r.old_spare_kept ? 'yes' : 'no'})`);
  console.log(`At 2026-03-13 08:30: used ${m.used}, reserved ${m.reserved}, remaining ${m.remaining}; free for Birch after the spare ${m.birchRoom} → ${m.releasable} releases; left after one ${m.afterOneRelease}, two ${m.afterTwoReleases}, three ${m.afterThreeReleases}. Old rule: ${m.oldRule.dawnRemaining} at dawn, ${m.oldRule.afterOneRelease} after its one release.`);
  console.log(`Atlas (atlas-v2, seeds 1–2): ${m.atlas.mean} ± ${m.atlas.sd} (sample SD); with seed 3: ${m.withSeed3.mean} ± ${m.withSeed3.sd}; best seed ${m.bestSeed}; population SD ${m.populationSd}.`);
  console.log(`First released ablation ends ${m.firstBirchEnds}, charged ${m.firstBirchCharge} of 12. Frozen table of 2026-03-06: ${m.frozenTable.map((r) => `${r.mean} ± ${r.sd}`)}.`);
  console.log(`Counterfactual (all four unheld): share left ${t.counterfactual.all_four_unheld.share_left}, sweep seeds accepted ${t.counterfactual.all_four_unheld.sweep_seeds}, rejected ${t.counterfactual.all_four_unheld.rejected}; v2 completed ${t.counterfactual.all_four_unheld.v2_completed}.`);
  console.log('All checks against the proposal pass.');
}

module.exports = { computeTruth, assertProposal, simulate };
