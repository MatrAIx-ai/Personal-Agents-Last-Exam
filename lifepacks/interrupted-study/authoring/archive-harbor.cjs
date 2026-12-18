#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { gzipSync } = require('node:zlib');

const [jobsArg, ...names] = process.argv.slice(2);
if (!jobsArg || !names.length) {
  throw new Error('Usage: node archive-harbor.cjs JOBS_DIR JOB_NAME [JOB_NAME...]');
}
const jobs = path.resolve(jobsArg);
const base = path.resolve(__dirname, '../demo/interrupted-study/evidence');
const manifestFile = path.join(base, 'manifest.json');
const read = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
const write = (file, value) => fs.writeFileSync(file, JSON.stringify(value, null, 2) + '\n');
const manifest = fs.existsSync(manifestFile) ? read(manifestFile) : {
  schema: 'pale.evidence-manifest/0.1',
  task_id: 'interrupted-study',
  package_version: '0.1.0',
  dependencies: {
    harbor: '0.27.0',
    host: 'macOS arm64 with Colima',
    docker_engine: '29.5.2',
    docker_compose: '5.8.1',
    image: 'node@sha256:be979e5523c76fa4d5ca4ebd3099078f220aa47ec39c48ad5b5df9314debd6eb',
  },
  sessions: 2,
  simulated_start: '2026-12-08T09:00:00-05:00',
  simulated_end: '2026-12-08T13:30:00-05:00',
  runs: [],
};

for (const name of names) {
  if (!/^[a-z0-9-]+$/.test(name)) throw new Error('Invalid job name ' + name);
  const job = path.join(jobs, name);
  const destination = path.join(base, 'runs', name);
  const trials = fs.readdirSync(job, { withFileTypes: true }).filter((entry) =>
    entry.isDirectory() && fs.existsSync(path.join(job, entry.name, 'result.json')));
  if (trials.length !== 1) throw new Error(name + ' needs one finished trial');
  const trial = path.join(job, trials[0].name);
  const result = read(path.join(trial, 'result.json'));
  if (!result.finished_at) throw new Error(name + ' is still running');
  const config = read(path.join(trial, 'config.json'));
  fs.mkdirSync(destination, { recursive: true });
  const copy = (source, relative) => {
    if (!fs.existsSync(source)) return;
    const target = path.join(destination, relative);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    if (/\/(?:state\.json|codex\.txt|trajectory\.json|rollout-.*\.jsonl)$/.test(relative)) {
      fs.writeFileSync(target + '.gz', gzipSync(fs.readFileSync(source)));
    } else fs.copyFileSync(source, target);
  };
  // Select public evaluation records. Runtime config may contain private environment
  // settings, so the record below retains only the configuration fields reviewers need.
  copy(path.join(trial, 'lock.json'), 'trial-lock.json');
  if (config.task.path && fs.existsSync(path.join(config.task.path, 'lifepack-build.json'))) {
    copy(path.join(config.task.path, 'lifepack-build.json'), 'lifepack-build.json');
  }
  for (const step of ['s1', 's2']) {
    for (const file of ['outcome.json', 'reward.json', 'state.json', 'test-stdout.txt']) {
      const relative = path.join('steps', step, 'verifier', file);
      copy(path.join(trial, relative), relative);
    }
    for (const file of ['oracle.txt', 'trajectory.json', 'codex.txt']) {
      const relative = path.join('steps', step, 'agent', file);
      copy(path.join(trial, relative), relative);
    }
    const agentDir = path.join(trial, 'steps', step, 'agent');
    const sessionDir = path.join(agentDir, 'sessions');
    function copyRollouts(dir) {
      if (!fs.existsSync(dir)) return;
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) copyRollouts(full);
        else if (entry.isFile() && /^rollout-.*\.jsonl$/.test(entry.name)) {
          copy(full, path.join('steps', step, 'agent', path.relative(agentDir, full)));
        }
      }
    }
    copyRollouts(sessionDir);
  }
  const configSummary = {
    task: config.task.path,
    agent: config.agent.name,
    model: config.agent.model_name,
    agent_version: config.agent.kwargs?.version ?? null,
    reasoning_effort: config.agent.kwargs?.reasoning_effort ?? null,
    web_search: config.agent.kwargs?.web_search ?? null,
    resume_trajectory: config.agent.resume_trajectory,
    timeout_sec: config.agent.override_timeout_sec ?? config.agent.max_timeout_sec ?? 1800,
    environment: config.environment.type,
  };
  write(path.join(destination, 'config.json'), configSummary);
  const rewards = result.verifier_result?.rewards ?? null;
  const usage = (result.step_results || []).flatMap(({ step_name, agent_result }) =>
    agent_result ? [{ session: step_name, ...agent_result }] : []);
  const outcome = {
    run_id: name,
    task_checksum: result.task_checksum,
    trial_id: result.id,
    trial_name: result.trial_name,
    started_at: result.started_at,
    finished_at: result.finished_at,
    real_duration_sec: (Date.parse(result.finished_at) - Date.parse(result.started_at)) / 1000,
    rewards,
    usage,
    infrastructure_error: result.exception_info?.exception_message?.split('\n')[0] ?? null,
    config: configSummary,
  };
  write(path.join(destination, 'result.json'), outcome);
  const row = {
    run_id: name,
    run_type: name === 'probe' ? 'isolation-probe' : config.agent.name === 'codex' ? 'model-pilot' : config.agent.name,
    path: 'runs/' + name,
    trial_id: result.id,
    task_checksum: result.task_checksum,
    executed_at: result.started_at,
    real_duration_sec: outcome.real_duration_sec,
    reward: rewards?.reward ?? null,
    score: rewards?.score ?? null,
    pass: rewards ? Boolean(rewards.pass) : null,
    model: config.agent.model_name,
    hinted: /(^|\/)interrupted-study-hinted$/.test(config.task.path ?? ''),
    outcome: 'runs/' + name + '/result.json',
    infrastructure_error: outcome.infrastructure_error,
  };
  manifest.runs = [...manifest.runs.filter((record) => record.run_id !== name), row];
}
write(manifestFile, manifest);
