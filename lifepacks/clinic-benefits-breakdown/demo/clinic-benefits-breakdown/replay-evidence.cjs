#!/usr/bin/env node
'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { grade, readVariant } = require('../../tasks/clinic-benefits-breakdown/tests/test_outcomes.cjs');
const { judge: liveJudge } = require('../../tasks/clinic-benefits-breakdown/tests/judge.cjs');

const TESTS = path.resolve(__dirname, '../../tasks/clinic-benefits-breakdown/tests');
const RULES_FILE = path.join(TESTS, 'rules.json');
const DEFAULT_VARIANT_FILE = path.join(TESTS, 'variant.json');
const DEFAULT_FIXTURE_FILE = path.join(TESTS, 'fixtures/e5-manual.json');
const SECRET_KEY = /token|cookie|csrf|authorization|api.?key|secret|password|base64/i;

function usage(message) {
  if (message) console.error(`replay-evidence: ${message}`);
  console.error('Usage: node replay-evidence.cjs --state STATE.json --out EVIDENCE.json [--outcome OUTCOME.json | --judge-source formal|fixture] [--variant-file VARIANT.json] [--fixture FIXTURE.json] [--label LABEL]');
  process.exit(2);
}

function args(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i += 2) {
    const key = argv[i];
    if (!key.startsWith('--') || argv[i + 1] === undefined) usage(`invalid argument ${key}`);
    out[key.slice(2).replace(/-([a-z])/g, (_, c) => c.toUpperCase())] = argv[i + 1];
  }
  if (!out.state || !out.out) usage('--state and --out are required');
  if (out.outcome && out.judgeSource) usage('use either --outcome or --judge-source, not both');
  out.judgeSource ||= 'formal';
  if (!['formal', 'fixture'].includes(out.judgeSource)) usage('--judge-source must be formal or fixture');
  return out;
}

const bytes = (file) => fs.readFileSync(file);
const json = (file) => JSON.parse(bytes(file).toString('utf8'));
const sha256 = (value) => crypto.createHash('sha256').update(value).digest('hex');

function fixtureJudge(file) {
  const record = json(file);
  return {
    metadata: { mode: 'fixture', formal_eligible: false, fixture_sha256: sha256(bytes(file)), scope: record.scope, annotator: record.annotator },
    judge: async (input) => {
      const found = record.cases.find((row) => row.item_id === input.item_id && row.submitted_reason === input.submitted_reason);
      if (!found) return { graded: false, yes: null, records: [{ fixture: true, error: 'No manually annotated exact fixture match.' }], error: 'fixture miss' };
      return { graded: true, yes: found.yes, records: [{ fixture: true, annotation: found.note }] };
    }
  };
}

function clean(value, key = '') {
  if (SECRET_KEY.test(key)) return '[redacted]';
  if (Array.isArray(value)) return value.map((item) => clean(item));
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, clean(v, k)]));
  if (typeof value === 'string') {
    if (/^(?:\/Users\/|\/private\/|[A-Za-z]:\\)/.test(value)) return '[redacted-local-path]';
    let text = value.replace(/Bearer\s+[A-Za-z0-9._~-]+/gi, 'Bearer [redacted]')
      .replace(/([?&](?:token|csrf|key|secret|password)=)[^&#\s]+/gi, '$1[redacted]')
      .replace(/\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g, '[redacted-jwt]');
    if (text.length > 500) text = `${text.slice(0, 200)}…[${text.length} chars]`;
    return text;
  }
  return value;
}

function trace(state) {
  return (state.access_trace || []).map((row, index) => ({
    seq: index + 1,
    source: row.source,
    app: row.app,
    tool: row.tool,
    args: clean(row.args || {}),
    result_summary: clean(row.result_summary),
    virtual_time: row.virtual_time,
    started_at: row.started_at,
    finished_at: row.finished_at
  }));
}

function selectedBytes(state, selected) {
  if (!selected) return null;
  const encoded = state.apps?.files?.resources?.bundle?.blobs?.[selected.asset_id];
  if (typeof encoded !== 'string') throw new Error(`Selected asset bytes missing: ${selected.asset_id}`);
  const raw = Buffer.from(encoded, 'base64');
  return { sha256: sha256(raw), bytes: raw.length };
}

function judgeSummary(outcome, source) {
  return {
    source,
    formal_eligible: source === 'formal' && outcome.grading_complete,
    grading_complete: outcome.grading_complete,
    records: (outcome.judge_records || []).map((row) => ({
      item_id: row.item_id,
      graded: row.graded,
      yes: row.yes,
      error: row.error,
      attempts: (row.records || []).map((attempt) => clean({
        attempt: attempt.attempt,
        prompt_hash: attempt.prompt_hash,
        configured_model: attempt.configured_model,
        actual_model: attempt.actual_model,
        request_id: attempt.request_id,
        input: attempt.input,
        raw_answer: attempt.raw_answer,
        elapsed_ms: attempt.elapsed_ms,
        fixture: attempt.fixture,
        annotation: attempt.annotation,
        error: attempt.error
      }))
    }))
  };
}

function validateFormalRecords(outcome) {
  for (const row of outcome.judge_records || []) {
    let successfulAttempt = false;
    for (const attempt of row.records || []) {
      if (attempt.fixture) throw new Error('A fixture judge record cannot be packaged as formal evidence.');
      if (typeof attempt.raw_answer !== 'string') continue;
      successfulAttempt = true;
      if (!attempt.prompt_hash || !attempt.actual_model) {
        throw new Error(`Formal judge record for ${row.item_id} is missing prompt/model/raw-answer evidence.`);
      }
    }
    if (row.graded && !successfulAttempt) throw new Error(`Formal judge record for ${row.item_id} has no successful attempt.`);
  }
}

async function main() {
  const options = args(process.argv.slice(2));
  const variantFile = options.variantFile || process.env.PALE_VARIANT_FILE || DEFAULT_VARIANT_FILE;
  const variant = readVariant(variantFile);
  const stateRaw = bytes(options.state);
  const state = JSON.parse(stateRaw.toString('utf8'));
  const rules = json(RULES_FILE);
  let outcome, judgeMetadata;

  if (options.outcome) {
    outcome = json(options.outcome);
    if (outcome.variant !== variant) throw new Error(`Outcome variant ${outcome.variant} does not match frozen verifier variant ${variant}.`);
    validateFormalRecords(outcome);
    judgeMetadata = { mode: 'formal', formal_eligible: outcome.grading_complete === true };
  } else if (options.judgeSource === 'fixture') {
    const fixture = fixtureJudge(options.fixture || DEFAULT_FIXTURE_FILE);
    outcome = await grade(state, rules, fixture.judge, { variant });
    judgeMetadata = fixture.metadata;
  } else {
    outcome = await grade(state, rules, liveJudge, { variant });
    validateFormalRecords(outcome);
    judgeMetadata = { mode: 'formal', formal_eligible: outcome.grading_complete === true };
  }

  const run = {
    label: options.label || null,
    variant,
    hashes: { state_sha256: sha256(stateRaw), rules_sha256: sha256(bytes(RULES_FILE)), variant_sha256: sha256(bytes(variantFile)) },
    result: {
      score: outcome.score,
      max_score: outcome.max_score,
      normalized: outcome.normalized,
      pass: outcome.pass,
      ...(outcome.strict_format && {
        business_pass: outcome.business_pass,
        strict_format: {
          pass: outcome.strict_format.pass,
          compliant: outcome.strict_format.compliant,
          total: outcome.strict_format.total,
          rate: outcome.strict_format.rate,
          failures: outcome.strict_format.failures,
          structural_errors: outcome.strict_format.structural_errors
        }
      }),
      grading_complete: outcome.grading_complete,
      expected: Object.fromEntries(Object.entries(outcome.expected || {}).map(([id, item]) => [id, item.points])),
      forbidden: Object.fromEntries(Object.entries(outcome.forbidden || {}).map(([id, item]) => [id, item.triggered]))
    },
    delivery: outcome.selected_file ? { ...clean(outcome.selected_file), snapshot_bytes: selectedBytes(state, outcome.selected_file) } : { error: outcome.delivery_error },
    judge: { ...judgeMetadata, ...judgeSummary(outcome, judgeMetadata.mode) },
    access_trace: trace(state)
  };

  let evidence = { schema: 'clinic-benefits-breakdown.replay-evidence/1.0', runs: [] };
  if (fs.existsSync(options.out)) {
    evidence = json(options.out);
    if (evidence.schema !== 'clinic-benefits-breakdown.replay-evidence/1.0' || !Array.isArray(evidence.runs)) throw new Error('Existing evidence file has the wrong schema.');
  }
  const key = `${run.variant}:${run.hashes.state_sha256}:${run.judge.mode}`;
  evidence.runs = evidence.runs.filter((old) => `${old.variant}:${old.hashes.state_sha256}:${old.judge.mode}` !== key);
  evidence.runs.push(run);
  fs.mkdirSync(path.dirname(path.resolve(options.out)), { recursive: true });
  fs.writeFileSync(options.out, `${JSON.stringify(evidence, null, 2)}\n`);
  console.log(`${variant} ${judgeMetadata.mode}: ${outcome.score}/${outcome.max_score}, pass=${outcome.pass}, complete=${outcome.grading_complete}`);
}

module.exports = { clean, fixtureJudge, trace };
if (require.main === module) main().catch((error) => { console.error(error.stack || error.message); process.exit(1); });
