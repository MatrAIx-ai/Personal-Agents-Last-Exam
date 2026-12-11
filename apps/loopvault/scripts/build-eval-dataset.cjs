#!/usr/bin/env node
'use strict';

/**
 * Reproducible majority-real 2025-01-01..2026-12-31 dataset builder for LoopVault.
 * Combines:
 *  - 20 real open-source AI agent / MCP / automation frameworks with 281 real dated
 *    GitHub Releases (collected 2026-12-10 via GitHub REST API across all 24 months
 *    2025-01 through 2026-12, stored in fixtures/github-releases-2025-2026.json).
 *  - 6 synthetic private personal workspace automation skills (23 versions, 24 private
 *    evaluation reports, 1 deployment, 1 standing policy) preserved from the private
 *    workspace baseline (kept synthetic because private personal automation configs
 *    and internal evaluation runs are non-public personal data).
 */
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const ROOT = path.resolve(__dirname, '..');
const EVAL_PATH = path.join(ROOT, 'fixtures', 'eval-2025-2026.json');
const GH_PATH = path.join(ROOT, 'fixtures', 'github-releases-2025-2026.json');
const BINDING_PATH = path.join(ROOT, 'fixtures', 'binding.json');
const plugin = require(path.join(ROOT, 'plugin.cjs'));
const { compile } = require(path.join(ROOT, 'tests', 'schema-validator.cjs'));

const existing = JSON.parse(fs.readFileSync(EVAL_PATH, 'utf8'));
const gh = JSON.parse(fs.readFileSync(GH_PATH, 'utf8'));
const binding = JSON.parse(fs.readFileSync(BINDING_PATH, 'utf8'));

const COLLECTED_AT = gh.collected_at || '2026-12-10T21:10:00-08:00';

// Keep the 6 private personal workspace skills (filter out any prior skill-oss-* entries for idempotency)
const privateSkills = existing.skills
  .filter(s => !s.id.startsWith('skill-oss-'))
  .map(s => {
    const clone = structuredClone(s);
    clone.provenance = {
      record_origin: 'synthetic',
      source_url: null,
      repo: null,
      license: 'MIT',
      collected_at: COLLECTED_AT,
    };
    clone.versions = clone.versions.map(v => ({
      ...v,
      provenance: {
        record_origin: 'synthetic',
        source_url: null,
        repo: null,
        tag_name: null,
        license: 'MIT',
        collected_at: COLLECTED_AT,
      },
    }));
    return clone;
  });

const realSkills = (gh.skills || []).map(s => structuredClone(s));

const merged = {
  account_id: existing.account_id,
  owner_person_id: existing.owner_person_id,
  policy: structuredClone(existing.policy),
  skills: [...privateSkills, ...realSkills],
  eval_reports: structuredClone(existing.eval_reports),
  alerts: structuredClone(existing.alerts || []),
  deployments: structuredClone(existing.deployments || []),
  version_reviews: structuredClone(existing.version_reviews || []),
  approval_requests: structuredClone(existing.approval_requests || []),
};

const seedValidator = compile(
  JSON.parse(fs.readFileSync(path.join(ROOT, 'schemas', 'seed.schema.json'), 'utf8')),
  path.join(ROOT, 'schemas')
);
if (!seedValidator(merged)) {
  console.error('LoopVault eval seed schema errors:', seedValidator.errors);
  process.exit(1);
}
plugin.validateSeed({ binding }, merged);

fs.writeFileSync(EVAL_PATH, JSON.stringify(merged, null, 2) + '\n', 'utf8');
const sha = crypto.createHash('sha256').update(fs.readFileSync(EVAL_PATH)).digest('hex');

const realVersions = realSkills.reduce((a, s) => a + s.versions.length, 0);
const privVersions = privateSkills.reduce((a, s) => a + s.versions.length, 0);
const realRecords = realSkills.length + realVersions;
const synthRecords = privateSkills.length + privVersions + merged.eval_reports.length + merged.deployments.length + merged.alerts.length + 1;
const totalRecords = realRecords + synthRecords;

console.log(JSON.stringify({
  eval_path: path.relative(ROOT, EVAL_PATH),
  sha256: sha,
  real_oss_skills: realSkills.length,
  real_github_releases: realVersions,
  synthetic_private_skills: privateSkills.length,
  synthetic_private_versions: privVersions,
  synthetic_eval_reports: merged.eval_reports.length,
  total_real_records: realRecords,
  total_synthetic_records: synthRecords,
  real_share_percent: Math.round((1000 * realRecords) / totalRecords) / 10,
  status: 'VALIDATED',
}, null, 2));
