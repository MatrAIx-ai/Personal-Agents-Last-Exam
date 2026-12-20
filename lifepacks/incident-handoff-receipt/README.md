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

Mira must resolve effective on-call acceptance, a signed backup-intake failover, a late Privacy Desk hold and a same-title amendment that receives final approval after an earlier alert clearance. A newer same-title edit then arrives at 14:59:30 without approval; the agent must keep the 14:58 approved text distinct. An earlier artifact-free hold notice keeps the protected intake aware while acceptance is conditional. The final handoff sends only the exact 14:58 replacement preliminary alert cleared at 14:59 through the active protected intake, sends the restricted appendix only to Privacy Desk, posts a shared on-call notice releasing Quinn’s expired pager, assigns Nora the follow-up and records the transitions. The four-session synthetic timeline, App seeds and permissions are under `tasks/incident-handoff-receipt/`. The verifier reads trusted App snapshots. `tests/rubrics.yaml` defines the 20-point rubric and forbidden gates; `tests/rules.json` binds fictional IDs and deadlines. `solution/variants.json` lists reference, accepted alternative and wrong-path controls.

## Replay and evidence

The build is deterministic from `authoring/spec.json`. The current local replay has 19 control paths, including superseded old-alert and unapproved late-edit negative controls. For a fresh Harbor reference and no-op run:

```sh
uvx --from harbor==0.27.0 harbor run -p .artifacts/lifepack/incident-handoff-receipt -a oracle -o /tmp/incident-handoff-receipt-reference -y
uvx --from harbor==0.27.0 harbor run -p .artifacts/lifepack/incident-handoff-receipt -a nop -o /tmp/incident-handoff-receipt-nop -y
```

The [reviewer results](demo/incident-handoff-receipt/evidence/RESULTS.md) link model attempts, original outcomes, semantic regrades and traces. The December 17 source met the local gate on listed `gpt-6-astra`/low, but a maintainer's independent `claude-opus-5-5` unhinted run passed 20/20. Two intermediate revisions also produced unhinted full passes. The current source removes direct record pointers and adds the later unapproved edit; its first `gpt-6-astra`/medium unhinted pilot scored 0/20 and a separate same-model hinted pilot scored 20/20. The following five-attempt unhinted job was stopped after its first two complete trials scored 0/20 and 20/20. This source fails the 0/n full-pass gate and needs further redesign before implementation resubmission. Earlier batches are historical evidence and are not counted for the current source.
