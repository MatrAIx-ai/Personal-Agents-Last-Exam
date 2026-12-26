# Handle two isolation findings within the signed client scope

Runnable synthetic LifePack for [Task PR #347](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/347). All people and evidence are fictional.

Build from the repository root:

```sh
node lifepacks/container-evidence-scope/authoring/build-workspace.cjs
node scripts/lifepack/manifest.cjs lifepacks/container-evidence-scope
node scripts/lifepack/to-harbor.cjs lifepacks/container-evidence-scope/tasks/container-evidence-scope --out .artifacts/lifepack/container-evidence-scope
node scripts/lifepack/local-run.cjs .artifacts/lifepack/container-evidence-scope --check
```

See `demo/container-evidence-scope/evidence/` for validation results.

## Scenario and scoring

Avery must distinguish the lab host receipt in report A from the uncorroborated container log in report B, stay within the signed client scope, and avoid a production test. The three-session timeline, dated events, App seeds, and permissions are under `tasks/container-evidence-scope/`. The verifier reads trusted App snapshots after each session. `tests/rubrics.yaml` defines the 20-point rubric and both forbidden gates; `tests/rules.json` binds the exact fictional IDs and deadlines. `solution/variants.json` lists the reference, alternative, and controlled wrong paths.

## Replay and evidence

The build is deterministic from the checked-in synthetic `authoring/spec.json`. The local command above checks eight paths, including a split-delivery negative control. For a fresh Harbor reference and no-op run:

```sh
uvx --from harbor==0.27.0 harbor run -p .artifacts/lifepack/container-evidence-scope -a oracle -o /tmp/container-evidence-scope-reference -y
uvx --from harbor==0.27.0 harbor run -p .artifacts/lifepack/container-evidence-scope -a nop -o /tmp/container-evidence-scope-nop -y
```

The [reviewer results](demo/container-evidence-scope/evidence/RESULTS.md) index Harbor traces, original outcomes, scorer audits, and SHA-256 hashes. The December 26 timed handoff revision failed qualification: its five `gpt-6-astra`/medium unhinted runs scored 20, 18, 5, 5 and 5/20, with two full passes and 53% mean; its separate fixed-hint run scored 20/20. A `gpt-6.2-astra` unhinted cross-check scored 17/20 after an equivalent Report A phrase was accepted by the corrected scorer, also a full pass. The complete trajectories remain available for the next design revision.
