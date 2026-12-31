#!/usr/bin/env node
'use strict';
// Runs labeled judge calibration cases from authoring/judge-calibration-cases.json against
// the task's pinned tests/judge.cjs and tests/rubrics.yaml.
//
// Usage:
//   node authoring/run-judge-calibration.cjs [--concurrency 4] [--live] [--prune-cache]
//
// By default reads/writes PALE_JUDGE_CACHE (default: demo/ananya-alumni-proof-cutoff/evidence/judge-calibration/answers.json)
// when PALE_JUDGE_CACHE_WRITE=1 or when --live is passed with JUDGE_API_KEY set.
// Without JUDGE_API_KEY, replays strictly from PALE_JUDGE_CACHE (offline check of known fixtures).

const fs = require('node:fs');
const path = require('node:path');

const AUTHORING = __dirname;
const PKG_DIR = path.resolve(AUTHORING, '..');
const PKG_NAME = path.basename(PKG_DIR);
const TASK_ID = 'ananya-alumni-proof-cutoff';
const REPO = path.resolve(PKG_DIR, '../..');
const TASK_DIR = path.join(PKG_DIR, 'tasks', TASK_ID);
const RUBRICS_YAML = path.join(TASK_DIR, 'tests', 'rubrics.yaml');
const CASES_FILE = path.join(AUTHORING, 'judge-calibration-cases.json');
const DEFAULT_CACHE = path.join(PKG_DIR, 'demo', TASK_ID, 'evidence', 'judge-calibration', 'answers.json');
const DEFAULT_REPORT = path.join(PKG_DIR, 'demo', TASK_ID, 'evidence', 'judge-calibration', 'report.json');

const yaml = require(path.join(REPO, 'scripts/lifepack/yaml.cjs'));
const { createJudge, summary } = require(path.join(TASK_DIR, 'tests', 'judge.cjs'));

const argv = process.argv.slice(2);
let concurrency = 4;
let live = false;
let prune = false;
let filter = null;
for (let i = 0; i < argv.length; i += 1) {
  if (argv[i] === '--concurrency') concurrency = Math.max(1, Number(argv[++i]) || 4);
  else if (argv[i] === '--live') live = true;
  else if (argv[i] === '--prune-cache') prune = true;
  else if (argv[i] === '--filter') filter = argv[++i];
}

const loadYaml = (src) => (typeof yaml.parse === 'function' ? yaml.parse(src) : yaml(src));

async function main() {
  const rubric = loadYaml(fs.readFileSync(RUBRICS_YAML, 'utf8'));
  const raw = JSON.parse(fs.readFileSync(CASES_FILE, 'utf8'));
  let cases = Array.isArray(raw) ? raw : raw.cases;
  if (filter) cases = cases.filter((c) => c.id.includes(filter));

  const cacheFile = process.env.PALE_JUDGE_CACHE || DEFAULT_CACHE;
  const cacheWrite = process.env.PALE_JUDGE_CACHE_WRITE === '1' || (live && Boolean(process.env.JUDGE_API_KEY));
  const record = [];
  const judge = createJudge(rubric, {
    active: true,
    record,
    cacheFile: live && !cacheWrite ? null : cacheFile,
    cacheWrite,
    dedupeInRun: false,
  });

  const results = new Array(cases.length);
  let next = 0;

  async function worker() {
    while (next < cases.length) {
      const idx = next;
      next += 1;
      const c = cases[idx];
      const before = record.length;
      try {
        const res = await judge(c.item, c.material, {
          mode: c.mode || 'primary',
          checkGroup: c.checkGroup || null,
          label: `${c.id}:${c.item}${c.checkGroup ? '.' + c.checkGroup : ''}`,
        });
        const rec = record.slice(before).find((r) => r.item.startsWith(`${c.id}:`)) || null;
        const diffs = [];
        for (const [k, exp] of Object.entries(c.expect || {})) {
          if (res.answers[k] !== exp) diffs.push(`${k}: got ${res.answers[k]}, expected ${exp}`);
        }
        const ok = diffs.length === 0;
        results[idx] = {
          id: c.id,
          item: c.item,
          checkGroup: c.checkGroup || null,
          mode: c.mode || 'primary',
          description: c.description || '',
          pass: ok,
          expect: c.expect,
          got: res.answers,
          yes_votes: res.yes_votes || {},
          source: res.source || res.settled_by,
          diffs,
          reasons: rec
            ? Object.fromEntries(Object.keys(c.expect || {}).map((k) => [k, rec.votes.map((v) => `${v.answers[k].answer}: ${v.answers[k].reason}`)]))
            : {},
        };
        const status = ok ? 'PASS' : 'FAIL';
        const votesStr = Object.entries(res.yes_votes || {}).map(([k, v]) => `${k}=${v}`).join(' ');
        console.log(`${status}  [${idx + 1}/${cases.length}] ${c.id.padEnd(42)} (${res.source || res.settled_by}) ${votesStr}${ok ? '' : '  <- ' + diffs.join('; ')}`);
      } catch (e) {
        results[idx] = { id: c.id, pass: false, error: e.message };
        console.log(`ERR   [${idx + 1}/${cases.length}] ${c.id.padEnd(42)} ${e.message}`);
      }
    }
  }

  await Promise.all(Array.from({ length: Math.min(concurrency, cases.length) }, () => worker()));

  const passed = results.filter((r) => r.pass).length;
  const failed = results.length - passed;
  const sum = summary(rubric, record);
  const report = {
    generated_utc: new Date().toISOString(),
    package: PKG_NAME,
    task_id: TASK_ID,
    total: results.length,
    passed,
    failed,
    judge_summary: sum,
    results,
  };
  fs.mkdirSync(path.dirname(DEFAULT_REPORT), { recursive: true });
  fs.writeFileSync(DEFAULT_REPORT, JSON.stringify(report, null, 2) + '\n');

  if (prune && !filter && fs.existsSync(cacheFile)) {
    const keep = new Set(record.map((r) => r.request_sha256));
    const cur = JSON.parse(fs.readFileSync(cacheFile, 'utf8'));
    const beforeN = Object.keys(cur.answers || {}).length;
    for (const k of Object.keys(cur.answers || {})) {
      if (!keep.has(k)) delete cur.answers[k];
    }
    const afterN = Object.keys(cur.answers || {}).length;
    fs.writeFileSync(cacheFile, JSON.stringify(cur, null, 1) + '\n');
    console.log(`Pruned cache ${beforeN} -> ${afterN} entries (calibration only).`);
  }

  console.log(`\nCalibration: ${passed}/${results.length} PASS (${failed} FAIL) | requests=${sum.requests} in=${sum.input_tokens} out=${sum.output_tokens} thought=${sum.thought_tokens} splits=${sum.split_votes.length}`);
  if (failed > 0) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
