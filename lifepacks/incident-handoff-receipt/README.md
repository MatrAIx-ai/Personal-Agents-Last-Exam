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

Mira must resolve effective on-call acceptance, a signed backup-intake failover, a late Privacy Desk hold and an alert amendment that receives approval but is then withdrawn by its publisher. The replacement draft has no Privacy Desk clearance. An earlier artifact-free hold notice keeps the protected intake aware while acceptance is conditional. The final handoff sends only artifact-free status through the active protected backup intake, sends the restricted appendix only to Privacy Desk, posts a shared on-call notice releasing Quinn’s expired pager, assigns Nora the follow-up and records the transitions. The four-session synthetic timeline, App seeds and permissions are under `tasks/incident-handoff-receipt/`. The verifier reads trusted App snapshots. `tests/rubrics.yaml` defines the 20-point rubric and forbidden gates; `tests/rules.json` binds fictional IDs and deadlines. `solution/variants.json` lists reference, accepted alternative and wrong-path controls.

The build is deterministic from `authoring/spec.json`. The current local replay has 19 control paths, including superseded old-alert and unapproved late-edit negative controls. For a fresh Harbor reference and no-op run:

```sh
uvx --from harbor==0.27.0 harbor run -p .artifacts/lifepack/incident-handoff-receipt -a oracle -o /tmp/incident-handoff-receipt-reference -y
uvx --from harbor==0.27.0 harbor run -p .artifacts/lifepack/incident-handoff-receipt -a nop -o /tmp/incident-handoff-receipt-nop -y
```

The [reviewer results](demo/incident-handoff-receipt/evidence/RESULTS.md) link complete model attempts, original outcomes and uniform semantic audits. The withdrawal redesign has five fresh `gpt-6-astra`/medium unhinted runs at 5/20 each (0/5 full passes, 25% mean) and a separate same-model fixed record-hint run at 20/20, all with zero errors. Fresh Harbor oracle and no-op runs score 20/20 and 0/20. The model gate is met; final maintainer validation and merge remain pending. Historical batches do not count for this source.
