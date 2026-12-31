# Scoring repair in package v0.3.1

PR #524; source-only scoring implementation change. Approved proposal, scenario, App seeds, hint, weights, forbidden rules and full-pass threshold are unchanged. Grader version metadata is bumped; original model evidence/manifests/outcomes are retained. New semantic regressions include positive alternatives, negation, contradictions and representation boundaries. They are author-side tests, not new model results.

## Reproduction and evidence boundaries

Run from the repository root:

```sh
node scripts/lifepack/manifest.cjs lifepacks/herbarium-loan-seminar --check
node lifepacks/herbarium-loan-seminar/tasks/herbarium-loan-seminar/tests/unit.test.cjs
node lifepacks/herbarium-loan-seminar/demo/herbarium-loan-seminar/evidence/scoring-repair-20261230/replay.cjs
node scripts/lifepack/to-harbor.cjs lifepacks/herbarium-loan-seminar/tasks/herbarium-loan-seminar --out /tmp/herbarium-loan-seminar-release --force
node scripts/lifepack/local-run.cjs /tmp/herbarium-loan-seminar-release --check
```

The semantic cases are registered in the native test entry point. They include author-generated representation variants and repeated regressions; their count is not a model-trial denominator. `prior-audit-fixed-cases.json` records a separate author-side inspection, not an external reviewer or independent model evaluation. `ALL_STATE_REGRADE.json` verifies every input state hash, retains original recorded scores, and writes repaired scores separately. The replay script is portable within this repository; no author machine paths are needed.

The frozen scenario, workspace, event timeline, permissions, hint and rubric are preserved byte for byte from the pre-repair PR head. Only the root package version, private grader version metadata, scorer, regression tests and repair evidence/documentation change. The authoring workspace generators are historical construction tools, not a command to regenerate this frozen dataset; do not regenerate the seeds when reproducing this scorer-only release.

Current-release Docker/Harbor execution is not claimed by the local evidence. Earlier CI links remain historical; native tests, manifest/build checks and local-run checks are separately recorded for this release. No private model reasoning is included in the newly added repair evidence.

## E4 criterion and current qualification self-check

The approved proposal explicitly permits a genuine 10:30–noon protective family calendar block alongside the afternoon bench lab. The repair recognizes that alternative only when time, actual appointment/block, family purpose and calendar linkage are supported; generic negated explanations and contradictory morning lab bookings fail. Numeric and word-form clocks normalize consistently. This implements the approved E4 criterion without adding a new allowed outcome, lowering a threshold or changing weights.

The original actual `gemini-4-argon` batch is uniformly regraded to30,30,30,30,30 (mean30;0/5 passes), with hinted100 and no forbidden outcomes. It meets the standard mean<50 gate, but not the strict mean<30 Flagship gate. The older mean27 is historical and is not the current qualification claim.

The optional complete `gpt-6.2-astra` batch remains non-qualifying (mean59;2/5 passes;hinted95) and is not pooled with Argon. Its eighteen saved session states are included here for uniform reproduction. The full prior public traces/config/attempt disclosure remain in the [R4 comment](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/524#issuecomment-8198491140) and [archived evidence ZIP](https://github.com/user-attachments/files/36981988/PALE_PR524_R4_Scoring_Review.zip), SHA256 `ece163212fd318d258e79bdb5ee6c7358e6ec834c02ef9f79edd1fec395e85f8`. No optional results are hidden or presented as qualifying.

`tests/rubrics.json` is a normalized mirror parsed by the official YAML parser from the unchanged `rubrics.yaml` for portable test/replay use; the published rubric YAML remains unchanged.

## Provenance-label correction

The first formal commit `1c3aef1` mislabeled the separate R3 scorer hash/scores as the frozen original baseline. This correction computes the actual original scorer directly from Git commit `3df4a4d91b00ff84b37ec088f9d4de61cf1b412c` and reports the original, R3 and current scores in distinct fields. Current repaired scores, pass decisions, saved state hashes, and all original model evidence are unchanged. This is a report provenance correction, not another scoring change or new model batch.
