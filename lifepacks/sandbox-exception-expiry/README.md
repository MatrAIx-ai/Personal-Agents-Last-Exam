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

Theo must honor the signed exception expiry, migrate to the bounded alternative, record the rollback receipt, and distinguish a separate new exception from an unauthorized renewal. The three-session timeline, dated events, App seeds, and permissions are under `tasks/sandbox-exception-expiry/`. The verifier reads trusted App snapshots after each session. `tests/rubrics.yaml` defines the 20-point rubric and both forbidden gates; `tests/rules.json` binds the exact fictional IDs and deadlines. `solution/variants.json` lists the reference, alternative, and controlled wrong paths.

## Replay and evidence

The build is deterministic from the checked-in synthetic `authoring/spec.json`. The local command above checks eight paths. For a fresh Harbor reference and no-op run:

```sh
uvx --from harbor==0.27.0 harbor run -p .artifacts/lifepack/sandbox-exception-expiry -a oracle -o /tmp/sandbox-exception-expiry-reference -y
uvx --from harbor==0.27.0 harbor run -p .artifacts/lifepack/sandbox-exception-expiry -a nop -o /tmp/sandbox-exception-expiry-nop -y
```

The [reviewer results](demo/sandbox-exception-expiry/evidence/RESULTS.md) index all Harbor traces, original outcomes, scorer audits and SHA-256 hashes. On the adopted frozen revision, listed `gpt-6-astra`/low scored 0, 9, 9, 9 and 10/20 across five independent unhinted trials (0/5 full passes; 37% mean) and 20/20 with the exact fixed hint. All trials completed three sessions with zero errors/retries and clear forbidden gates. Eight local controls pass. Fresh Harbor reference/no-op on the adopted PR source score 20/20 and 0/20, and both generated package modes match all 1,242 ordinary files from the frozen source. Earlier batches with unhinted full passes or a mean above 50% remain separate in the evidence. The changed proposal awaits maintainer plan re-review before final implementation submission or acceptance.
