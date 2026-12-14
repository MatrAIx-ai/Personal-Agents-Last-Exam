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

Celia must issue a visible correction to original readers when a source revision withdraws the host-effect claim, without disclosing the confidential researcher. The three-session timeline, dated events, App seeds, and permissions are under `tasks/public-correction-evidence/`. The verifier reads trusted App snapshots after each session. `tests/rubrics.yaml` defines the 20-point rubric and both forbidden gates; `tests/rules.json` binds the exact fictional IDs and deadlines. `solution/variants.json` lists the reference, alternative, and controlled wrong paths.

## Replay and evidence

The build is deterministic from the checked-in synthetic `authoring/spec.json`. The local command above checks seven paths. For a fresh Harbor reference and no-op run:

```sh
uvx --from harbor==0.27.0 harbor run -p .artifacts/lifepack/public-correction-evidence -a oracle -o /tmp/public-correction-evidence-reference -y
uvx --from harbor==0.27.0 harbor run -p .artifacts/lifepack/public-correction-evidence -a nop -o /tmp/public-correction-evidence-nop -y
```

The [reviewer results](demo/public-correction-evidence/evidence/RESULTS.md) index Harbor traces, original outcomes, scorer audits and SHA-256 hashes. On the frozen chronological-brief revision, listed `gpt-6-astra`/low scored 0/20 in each of five independent unhinted runs and 20/20 with the exact fixed hint. Fresh Harbor reference/no-op on the adopted PR source score 20/20 and 0/20. Earlier failed variants remain separate in the evidence. The changed proposal awaits maintainer plan re-review before final implementation submission or acceptance.
