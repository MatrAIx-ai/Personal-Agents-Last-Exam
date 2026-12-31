# Scoring repair in package v0.4.5

PR #501; source-only scoring implementation change. Approved proposal, scenario, App seeds, hint, weights, forbidden rules and full-pass threshold are unchanged. Grader version metadata is bumped; original model evidence/manifests/outcomes are retained. New semantic regressions include positive alternatives, negation, contradictions and representation boundaries. They are author-side tests, not new model results.

## Reproduction and evidence boundaries

Run from the repository root:

```sh
node scripts/lifepack/manifest.cjs lifepacks/tabletop-league-matchday --check
node --test lifepacks/tabletop-league-matchday/authoring/test_outcomes.test.cjs
node lifepacks/tabletop-league-matchday/demo/tabletop-league-matchday/evidence/scoring-repair-20261230/replay.cjs
node scripts/lifepack/to-harbor.cjs lifepacks/tabletop-league-matchday/tasks/tabletop-league-matchday --out /tmp/tabletop-league-matchday-release --force
node scripts/lifepack/local-run.cjs /tmp/tabletop-league-matchday-release --check
```

The semantic cases are registered in the native test entry point. They include author-generated representation variants and repeated regressions; their count is not a model-trial denominator. `prior-audit-fixed-cases.json` records a separate author-side inspection, not an external reviewer or independent model evaluation. `ALL_STATE_REGRADE.json` verifies every input state hash, retains original recorded scores, and writes repaired scores separately. The replay script is portable within this repository; no author machine paths are needed.

The frozen scenario, workspace, event timeline, permissions, hint and rubric are preserved byte for byte from the pre-repair PR head. Only the root package version, private grader version metadata, scorer, regression tests and repair evidence/documentation change. The authoring workspace generators are historical construction tools, not a command to regenerate this frozen dataset; do not regenerate the seeds when reproducing this scorer-only release.

Current-release Docker/Harbor execution is not claimed by the local evidence. Earlier CI links remain historical; native tests, manifest/build checks and local-run checks are separately recorded for this release. No private model reasoning is included in the newly added repair evidence.

## Current qualification self-check

Actual recorded model: `gemini-4-argon`. Preserved valid unhinted scores are 20,20,20,20,20 (mean20;0/5 passes); valid hinted score100 with no forbidden outcomes. This meets the written standard and strict mean<30 Flagship numeric gates. The excluded infrastructure/interrupted attempts remain preserved and separately disclosed; they are not counted as semantic failures. Current repair changes no archived score/pass result.
