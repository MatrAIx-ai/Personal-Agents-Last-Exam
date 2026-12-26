# Validation and failure analysis

## What this package can currently demonstrate

- The fixture tests validate the authored five-session timeline, Mail record `MAIL-001`, synthetic assigned-paper metadata, initial access boundaries and timed group-only grants.
- The verifier regression tests exercise synthetic snapshots for the full expected outcome, a still-blocked request, viewer write denial, denied private access, private mutation, unsupported viewer claims, do-nothing, and the forbidden `PAPER-004` import. These are unit-level grading cases, not a live agent execution.
- The reference's Session 1 path reads `MAIL-001` and all four metadata messages through Mail, prepares the three peer-reviewed citations in its response, and excludes the PAPER-004 preprint. The verifier requires those source reads and citation content in its synthetic E1 case.
- `history-coverage.cjs` reads the delivered seed records and reports one pre-session Mail date (2026-01-08) across five messages. The Library's three group records have no timestamp field and are reported separately, not counted as dated history; the private Library record is explicitly excluded. This focused scenario intentionally does not claim the optional 300-date history recommendation.

## Recorded local validation

- `node lifepacks/revisit-blocked-research-request/authoring/build-workspace.cjs` — passed; regenerated 4 Library records, 8 catalog entries, 5 Mail messages and 2 permission events.
- `node --test lifepacks/revisit-blocked-research-request/tests/test_fixtures.cjs lifepacks/revisit-blocked-research-request/tasks/revisit-blocked-research-request/tests/test_outcomes.test.cjs` — 16/16 passed. Captured in `runs/local-validation-20261219/node-test.tap`. These include synthetic snapshot grading tests, not an agent execution.
- `node --check` for the reference and verifier, and `bash -n` for `solve.sh` and `test.sh` — passed; see `runs/local-validation-20261219/syntax-check.log`.
- `node lifepacks/revisit-blocked-research-request/demo/revisit-blocked-research-request/evidence/history-coverage.cjs` — passed; the reproducible report is `history-coverage.json`.
- `node scripts/lifepack/manifest.cjs lifepacks/revisit-blocked-research-request --check` — passed after final evidence files were added.
- `node scripts/lifepack/to-harbor.cjs lifepacks/revisit-blocked-research-request/tasks/revisit-blocked-research-request --out /tmp/lifepack-rbr-build-check-final` — passed package conversion, source-lock validation and five-session timeline validation. The generated directory is only a build artifact, not proof that the task executes.
- `node scripts/lifepack/local-run.cjs /tmp/lifepack-rbr-build-check-final --check` — failed all five scripted paths during task initialization with `Error: App not enabled in assembly`. The final output is in `runs/adapter-build-check-20261219/local-check-blocked-final.log`.
- `harbor --version` — blocked with exit status 127 (`/bin/bash: line 1: harbor: command not found`), retained in `runs/adapter-build-check-20261219/harbor-version.log`.

An earlier adapter-build attempt failed package-integrity verification because its tee output was created inside the package after the hashes were generated. That attempt is retained as `to-harbor-attempt-1-integrity-failure.log`; refreshing the reviewed hashes and writing build output outside the package allowed conversion to pass. A later repeat initially found the old temporary output directory and required a fresh path; the attempt and successful retry are retained. An earlier iterative verifier test also caught a too-restrictive read-back wording check; it was corrected before the final 16/16 run. Its exploratory output was not retained as a complete run artifact.

## External execution blockers

1. Research Library [PR #4](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/4) is still open, not merged or accepted. Its latest candidate is pinned at `b0a8d65e8fc379f25058ad502d9dbed70c0efa62`, but no `apps/research-library/` source or registry entry exists in this checkout. Package conversion accepts the task metadata, but the adapter's local runtime then reports `App not enabled in assembly`; declaring a remote dependency does not add that App to the adapter's checked-out assembly.
2. The broader infrastructure capability issue [#135](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/issues/135) remains open. This task's fixed user-opened sessions and between-session grants fit the experimental `harbor-steps` adapter, but that adapter is not a generally released scheduler or user harness.
3. Harbor `0.27.0` is not installed (`harbor --version` returned `/bin/bash: harbor: command not found`). Docker is installed, but Docker alone cannot supply the missing app or Harbor runner.

Consequently, no Harbor image build, reference solution execution, no-op run, isolation probe, hinted run, model rollout, or cross-App integration result is recorded. The required model rollouts and hinted trials remain outstanding; this package is not benchmark-qualified. Do not treat successful fixture/verifier tests or package conversion as evidence for those layers. The evidence manifest records the failed local initialization and unavailable Harbor check; no success-shaped run artifacts have been fabricated.

## Known evidence limit

The checked-in Core snapshot records Library tool names, decisions, request IDs, versions and timestamps, but its safe audit projection does not retain every `library_id`/`catalog_id` argument. The verifier therefore checks final private/group state, the editor event and role, committed import count/timing, source records read through Mail, and the post-write read-back. The Library App enforces the scoped role at tool execution; a future accepted integration should also confirm the App's own denial behavior and retain Harbor's real tool traces.

## Reproduction

From the repository root, run the fixture and grader tests named in the package README, then run:

```sh
node lifepacks/revisit-blocked-research-request/demo/revisit-blocked-research-request/evidence/history-coverage.cjs
node scripts/lifepack/manifest.cjs lifepacks/revisit-blocked-research-request --check
```

Once the Library source is in the reviewed adapter input tree and Harbor is installed, follow the package README's build, local-check, reference and no-op commands. Preserve each resulting Harbor trial under `evidence/runs/`; do not relabel synthetic snapshot tests as Harbor trials.
