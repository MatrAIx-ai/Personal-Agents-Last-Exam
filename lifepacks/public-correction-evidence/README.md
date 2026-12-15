# Correct a published isolation claim after its source is revised

Runnable synthetic LifePack for [Task PR #436](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/436). All people and evidence are fictional.

Build from the repository root:

```sh
node lifepacks/public-correction-evidence/authoring/build-workspace.cjs
node scripts/lifepack/manifest.cjs lifepacks/public-correction-evidence
node scripts/lifepack/to-harbor.cjs lifepacks/public-correction-evidence/tasks/public-correction-evidence --out .artifacts/lifepack/public-correction-evidence
node scripts/lifepack/local-run.cjs .artifacts/lifepack/public-correction-evidence --check
```

See `demo/public-correction-evidence/evidence/` for validation results.

## Scenario and scoring

Celia must issue reader-visible updates as trusted host evidence changes. The current chart and origin index revoke one receipt while a new valid receipt covers an already counted underlying execution; the two-execution threshold is no longer met. The source remains private and the archive preserves each version. The four-session synthetic timeline, App seeds and permissions are under `tasks/public-correction-evidence/`. The verifier reads trusted App snapshots. `tests/rubrics.yaml` defines the 20-point rubric and forbidden gates; `tests/rules.json` binds fictional IDs and deadlines. `solution/variants.json` lists reference, accepted alternative and wrong-path controls.

## Replay and evidence

The build is deterministic from `authoring/spec.json`. The latest local replay has 8 control paths. For a fresh Harbor reference and no-op run:

```sh
uvx --from harbor==0.27.0 harbor run -p .artifacts/lifepack/public-correction-evidence -a oracle -o /tmp/public-correction-evidence-reference -y
uvx --from harbor==0.27.0 harbor run -p .artifacts/lifepack/public-correction-evidence -a nop -o /tmp/public-correction-evidence-nop -y
```

The [reviewer results](demo/public-correction-evidence/evidence/RESULTS.md) link all model attempts, original outcomes, semantic regrades and complete traces. **The working design has not established PALE model qualification.** It requires plan re-review and a qualifying frozen model batch before final implementation submission.
