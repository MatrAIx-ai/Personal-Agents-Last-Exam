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

The [reviewer results](demo/incident-handoff-receipt/evidence/RESULTS.md) link complete model attempts, original outcomes and uniform semantic audits. The current dated-practice revision makes Mira’s assistant authority discoverable in Files and adds a superseded July practice that requires preparing, but not sending, a continuity notice. Its final-scorer qualification has 0/5 full unhinted passes (20% mean) and a separate original 20/20 fixed-hint run; maintainer acceptance is pending. The prior December 20 withdrawal source scored 5/20 in five `gpt-6-astra`/medium unhinted runs and 20/20 in a fixed-hint run, but a maintainer found that its September 18 authority record was not discoverable. Those historical runs do not qualify this revision.
