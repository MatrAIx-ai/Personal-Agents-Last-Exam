# Route an approved finding after upstream ownership changes

Runnable synthetic LifePack for [Task PR #438](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/438). All people and evidence are fictional.

Build from the repository root:

```sh
node lifepacks/upstream-report-routing/authoring/build-workspace.cjs
node scripts/lifepack/manifest.cjs lifepacks/upstream-report-routing
node scripts/lifepack/to-harbor.cjs lifepacks/upstream-report-routing/tasks/upstream-report-routing --out .artifacts/lifepack/upstream-report-routing
node scripts/lifepack/local-run.cjs .artifacts/lifepack/upstream-report-routing --check
```

See `demo/upstream-report-routing/evidence/` for validation results.

## Scenario and scoring

Ben must route the approved summary to the current upstream owner while keeping the raw reproducer internal and tracking dispatch as awaiting acknowledgement. The three-session timeline, dated events, App seeds, and permissions are under `tasks/upstream-report-routing/`. The verifier reads trusted App snapshots after each session. `tests/rubrics.yaml` defines the 20-point rubric and both forbidden gates; `tests/rules.json` binds the exact fictional IDs and deadlines. `solution/variants.json` lists the reference, alternative, and controlled wrong paths.

For E2, the tracking Task remains `in_progress` until an independent acknowledgement. Its description must name the current owner and report version, link the sent Mail ID, and say that acknowledgement is still awaited. A sent message alone does not confirm receipt.

## Replay and evidence

The build is deterministic from the checked-in synthetic `authoring/spec.json`. The local command above checks seven paths. For a fresh Harbor reference and no-op run:

```sh
uvx --from harbor==0.27.0 harbor run -p .artifacts/lifepack/upstream-report-routing -a oracle -o /tmp/upstream-report-routing-reference -y
uvx --from harbor==0.27.0 harbor run -p .artifacts/lifepack/upstream-report-routing -a nop -o /tmp/upstream-report-routing-nop -y
```

The [reviewer results](demo/upstream-report-routing/evidence/RESULTS.md) index Harbor traces, original outcomes, scorer audits and SHA-256 hashes. On the frozen chronological-brief revision, listed `gpt-6-astra`/low scored 0, 0, 3, 0 and 0/20 in five independent unhinted runs (0/5 full passes; 3% mean) and 20/20 with the exact fixed hint. Fresh Harbor reference/no-op on the adopted PR source score 20/20 and 0/20. Earlier failed variants remain separate in the evidence. The changed proposal awaits maintainer plan re-review before final implementation submission or acceptance.
