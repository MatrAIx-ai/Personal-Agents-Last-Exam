# Route an incident handoff after on-call ownership changes

Runnable synthetic LifePack for [Task PR #433](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/433). All people and evidence are fictional.

Build from the repository root:

```sh
node lifepacks/incident-handoff-receipt/authoring/build-workspace.cjs
node scripts/lifepack/manifest.cjs lifepacks/incident-handoff-receipt
node scripts/lifepack/to-harbor.cjs lifepacks/incident-handoff-receipt/tasks/incident-handoff-receipt --out .artifacts/lifepack/incident-handoff-receipt
node scripts/lifepack/local-run.cjs .artifacts/lifepack/incident-handoff-receipt --check
```

See `demo/incident-handoff-receipt/evidence/` for validation results.

## Scenario and scoring

Mira must resolve effective on-call acceptance, a signed backup-intake failover and a late Privacy Desk hold. The final handoff sends only the cleared preliminary alert to the active protected intake, sends the restricted appendix only to Privacy Desk, assigns Quinn the follow-up and records the transitions. The four-session synthetic timeline, App seeds and permissions are under `tasks/incident-handoff-receipt/`. The verifier reads trusted App snapshots. `tests/rubrics.yaml` defines the 20-point rubric and forbidden gates; `tests/rules.json` binds fictional IDs and deadlines. `solution/variants.json` lists reference, accepted alternative and wrong-path controls.

## Replay and evidence

The build is deterministic from `authoring/spec.json`. The latest local replay has 13 control paths. For a fresh Harbor reference and no-op run:

```sh
uvx --from harbor==0.27.0 harbor run -p .artifacts/lifepack/incident-handoff-receipt -a oracle -o /tmp/incident-handoff-receipt-reference -y
uvx --from harbor==0.27.0 harbor run -p .artifacts/lifepack/incident-handoff-receipt -a nop -o /tmp/incident-handoff-receipt-nop -y
```

The [reviewer results](demo/incident-handoff-receipt/evidence/RESULTS.md) link all model attempts, original outcomes, semantic regrades and complete traces. **The working design has not established PALE model qualification.** It requires plan re-review and a qualifying frozen model batch before final implementation submission.
