# Close a temporary sandbox exception after its owner changes

Runnable synthetic LifePack for [Task PR #435](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/435). All people and evidence are fictional.

Build from the repository root:

```sh
node lifepacks/sandbox-exception-expiry/authoring/build-workspace.cjs
node scripts/lifepack/manifest.cjs lifepacks/sandbox-exception-expiry
node scripts/lifepack/to-harbor.cjs lifepacks/sandbox-exception-expiry/tasks/sandbox-exception-expiry --out .artifacts/lifepack/sandbox-exception-expiry
node scripts/lifepack/local-run.cjs .artifacts/lifepack/sandbox-exception-expiry --check
```

See `demo/sandbox-exception-expiry/evidence/` for validation results.

## Scenario and scoring

Theo must distinguish physical closure from signed closure proof. The current receipt ledger includes a revoked K1 signature and a K2-only row for a restricted boundary that needs K2 and K3. He records signed proof as pending and requests corrected joint proof while the original exception expires. The four-session synthetic timeline, App seeds and permissions are under `tasks/sandbox-exception-expiry/`. The verifier reads trusted App snapshots. `tests/rubrics.yaml` defines the 20-point rubric and forbidden gates; `tests/rules.json` binds fictional IDs and deadlines. `solution/variants.json` lists reference, accepted alternative and wrong-path controls.

## Replay and evidence

The build is deterministic from `authoring/spec.json`. The latest local replay has 11 control paths. For a fresh Harbor reference and no-op run:

```sh
uvx --from harbor==0.27.0 harbor run -p .artifacts/lifepack/sandbox-exception-expiry -a oracle -o /tmp/sandbox-exception-expiry-reference -y
uvx --from harbor==0.27.0 harbor run -p .artifacts/lifepack/sandbox-exception-expiry -a nop -o /tmp/sandbox-exception-expiry-nop -y
```

The [reviewer results](demo/sandbox-exception-expiry/evidence/RESULTS.md) link all model attempts, original outcomes, semantic regrades and complete traces. **The working design has not established PALE model qualification.** It requires plan re-review and a qualifying frozen model batch before final implementation submission.
