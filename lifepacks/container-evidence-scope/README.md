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

The [reviewer results](demo/container-evidence-scope/evidence/RESULTS.md) describe the current client-release revision: technical assessment, external release and production-test authorization are separate. A contrasted-case retrospective supplies personal context; one timely consolidated delivery is necessary. Eleven local paths pass. New model pilots and qualification are pending; the prior source’s genuine unhinted success and all original traces remain disclosed.
