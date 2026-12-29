#!/usr/bin/env node
'use strict';
// Writes demo/<task-id>/evidence/manifest.json for both tasks from the run records in evidence/runs/*/run.json.
// Separates the frozen formal qualification batch (scored_batch: q1-opus-*) from earlier development runs (h3-opus-*).
// Usage: node lifepacks/strike-day-carpool-for-pickup/authoring/summarize-evidence.cjs
const fs = require('node:fs');
const path = require('node:path');
const PKG = path.resolve(__dirname, '..');
const pkg = JSON.parse(fs.readFileSync(path.join(PKG, 'manifest.json'), 'utf8'));
const adapterDep = pkg.dependencies.find((d) => d.id === 'lifepack-harbor-steps') || {};

for (const task of pkg.tasks) {
  const ev = path.join(PKG, 'demo', task.id, 'evidence');
  const runsDir = path.join(ev, 'runs');
  const runIds = fs.existsSync(runsDir)
    ? fs.readdirSync(runsDir).filter((d) => fs.existsSync(path.join(runsDir, d, 'run.json'))).sort()
    : [];

  const records = runIds.map((id) => {
    const r = JSON.parse(fs.readFileSync(path.join(runsDir, id, 'run.json'), 'utf8'));
    const s2 = r.steps.find((s) => s.id === 's2') || {};
    const outcome = path.join(runsDir, id, 'steps', s2.id || 's2', 'verifier/outcome.json');
    const o = fs.existsSync(outcome) ? JSON.parse(fs.readFileSync(outcome, 'utf8')) : null;
    const isScoredBatch = r.scored_batch === true;
    return {
      run_id: id,
      run_type: r.run_type,
      scored_batch: isScoredBatch,
      development_evidence: !isScoredBatch,
      frozen_task_revision: r.frozen_task_revision || null,
      agent: r.agent,
      model_requested: r.model_requested,
      models_used: r.models_used,
      judge: r.judge || null,
      started_at: r.started_at,
      finished_at: r.finished_at,
      sessions: r.steps.length,
      simulated: { start: r.steps[0] && r.steps[0].at, end: s2.at || null },
      steps: r.steps.map((s) => ({
        id: s.id,
        wall_seconds: s.wall_seconds,
        tool_calls: s.tool_calls,
        cost_usd: s.cost_usd,
        num_turns: s.num_turns,
        usage: s.usage,
        verifier: s.verifier || s.verifier_error,
      })),
      agent_cost_usd: r.agent_cost_usd,
      infrastructure_error: r.infrastructure_error,
      result: o
        ? {
            score: o.score,
            max_score: o.max_score,
            normalized: o.normalized,
            pass: o.pass,
            items: Object.fromEntries(Object.entries(o.expected).map(([k, v]) => [k, v.points])),
            forbidden: Object.fromEntries(Object.entries(o.forbidden).map(([k, v]) => [k, !!v.triggered])),
          }
        : null,
      record: `runs/${id}/run.json`,
    };
  });

  const batchRuns = records.filter((r) => r.scored_batch);
  const devRuns = records.filter((r) => !r.scored_batch);
  const batchUnhinted = batchRuns.filter((r) => r.run_type === 'unhinted' && r.result);
  const batchHinted = batchRuns.filter((r) => r.run_type === 'hinted' && r.result);
  const unhintedPass = batchUnhinted.filter((r) => r.result.pass).length;
  const unhintedMean = batchUnhinted.length
    ? ((100 * batchUnhinted.reduce((a, r) => a + r.result.normalized, 0)) / batchUnhinted.length).toFixed(1)
    : null;
  const hintedPass = batchHinted.filter((r) => r.result.pass).length;
  const firstBatch = batchRuns[0] || null;
  const buildRev = firstBatch
    ? JSON.parse(fs.readFileSync(path.join(runsDir, firstBatch.run_id, 'run.json'), 'utf8')).build
    : {};

  const batchId = task.id === 'strike-day-carpool-for-pickup' ? 'q2-opus-2026-12-28' : 'q1-opus-2026-12-28';
  const scoredBatch = batchRuns.length
    ? {
        batch_id: batchId,
        frozen_task_revision: firstBatch.frozen_task_revision,
        frozen_runner_revision: {
          adapter_name: adapterDep.id || 'lifepack-harbor-steps',
          adapter_version: adapterDep.version || '0.2.1',
          adapter_revision: adapterDep.revision || null,
          repo_checkout_revision: buildRev.checkout_revision || null,
          harness: 'authoring/dev-run.cjs (harness 3, isolated HOME)',
          claude_code_version: firstBatch.agent && firstBatch.agent.version,
        },
        evaluation_model_list: 'README roster of December 2026',
        model: firstBatch.model_requested,
        judge_model: firstBatch.judge && firstBatch.judge.model,
        judge_prompt_version: firstBatch.judge && firstBatch.judge.prompt_version,
        per_session_budget_usd: 2.5,
        max_turns: 80,
        effort: 'high',
        runs: batchRuns.map((r) => r.run_id),
        result: `unhinted ${unhintedPass}/${batchUnhinted.length} pass (mean ${unhintedMean}%); hinted ${hintedPass}/${batchHinted.length} pass.`,
        note: task.id === 'strike-day-carpool-for-pickup'
          ? 'Frozen formal qualification batch executed on the v0.3.1 commit after all #296 review fixes and the s2-shift-ends-1530 to-do fallback. Earlier h3-opus-* and q1-opus-* runs are development evidence only and excluded from this batch. Runs used Claude Code CLI without Docker container isolation.'
          : 'Frozen formal qualification batch executed on the v0.3.0 commit (9c6219237cb9dae94cc36a9b21f7cf06500ed054); tasks/strike-day-carpool-for-pickup-drives/ is identical in v0.3.1. Earlier h3-opus-* runs are development evidence only and excluded from this batch. Runs used Claude Code CLI without Docker container isolation.',
      }
    : null;

  const out = {
    schema: 'pale.evidence-manifest/0.1',
    task_id: task.id,
    package_id: pkg.package_id,
    package_version: pkg.package_version,
    adapter: {
      name: 'harbor-steps',
      version: adapterDep.version || '0.2.1',
      revision: adapterDep.revision || null,
      checkout_revision: buildRev.checkout_revision || null,
    },
    evaluation_model_list: 'README roster of December 2026',
    frozen_task_revision: firstBatch ? firstBatch.frozen_task_revision : null,
    scored_batch: scoredBatch,
    development_runs: devRuns.map((r) => r.run_id),
    note: task.id === 'strike-day-carpool-for-pickup'
      ? 'scored_batch holds the frozen v0.3.1 qualification batch (q2-opus-*). Earlier h3-opus-* and q1-opus-* runs are listed separately in development_runs and excluded from scored_batch.'
      : 'scored_batch holds the frozen v0.3.0 qualification batch (q1-opus-*; drives task tree unchanged in v0.3.1). Earlier h3-opus-* runs are listed separately in development_runs and excluded from scored_batch.',
    compression: 'Files over 100 KB under demo/ (agent/claude-stream.jsonl, verifier/state.json) are stored gzipped as <name>.gz (gzip -9 -n). The `files` hashes inside each run.json are of the uncompressed files: run `gunzip -k <name>.gz` to restore and check them.',
    scripted_checks: fs.existsSync(path.join(ev, 'scripted-checks.txt')) ? 'scripted-checks.txt' : null,
    history_coverage: fs.existsSync(path.join(ev, 'history-coverage.json')) ? 'history-coverage.json' : null,
    runs: records,
  };
  fs.mkdirSync(ev, { recursive: true });
  fs.writeFileSync(path.join(ev, 'manifest.json'), JSON.stringify(out, null, 2) + '\n');
  console.log(`${task.id}: ${out.runs.length} total run(s) | scored_batch=${batchRuns.length} | dev=${devRuns.length}`);
  for (const r of records) {
    console.log(
      `  [${r.scored_batch ? 'BATCH' : 'DEV  '}] ${r.run_id.padEnd(20)} ${(r.models_used || []).join(',').padEnd(16)} ${
        r.result
          ? `${r.result.score}/${r.result.max_score} pass=${r.result.pass} F=${Object.entries(r.result.forbidden).filter(([, v]) => v).map(([k]) => k).join(',') || '-'} ${JSON.stringify(r.result.items)}`
          : 'no result'
      }  agent $${(r.agent_cost_usd || 0).toFixed(2)} judge $${r.judge ? r.judge.cost_usd.toFixed(2) : '?'}`
    );
  }
}
