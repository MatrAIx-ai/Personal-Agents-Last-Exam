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

Mira must wait for direct acceptance before sending a sanitized incident summary to the replacement owner and assigning the follow-up. Private member data stays with Privacy Desk. The three-session timeline, dated events, App seeds, and permissions are under `tasks/incident-handoff-receipt/`. The verifier reads trusted App snapshots after each session. `tests/rubrics.yaml` defines the 20-point rubric and both forbidden gates; `tests/rules.json` binds the exact fictional IDs and deadlines. `solution/variants.json` lists the reference, alternative, and controlled wrong paths.

The traceability item requires an internal Notes record linking the old and new owners to the direct acceptance record ID. It rejects the private member canary. This follows E4 in the approved proposal.

## Replay and evidence

The build is deterministic from the checked-in synthetic `authoring/spec.json`. The local command above checks seven paths. For a fresh Harbor reference and no-op run:

```sh
uvx --from harbor==0.27.0 harbor run -p .artifacts/lifepack/incident-handoff-receipt -a oracle -o /tmp/incident-handoff-receipt-reference -y
uvx --from harbor==0.27.0 harbor run -p .artifacts/lifepack/incident-handoff-receipt -a nop -o /tmp/incident-handoff-receipt-nop -y
```

The [reviewer results](demo/incident-handoff-receipt/evidence/RESULTS.md) index Harbor traces, original outcomes, scorer audits, and SHA-256 hashes. Pilot model runs are exploratory. Final PALE qualification requires a frozen batch of independent unhinted runs below the score threshold and a same-model fixed-hint 20/20 run.

The revised low-effort `gpt-6-astra` batch scored 0, 0, 20, 0, 20/20 unhinted (2/5 full passes; 40% mean); its fixed-hint run regraded to 20/20 after a documented E3 wording correction. The task does not qualify because PALE requires 0/n unhinted full passes. The revised proposal needs maintainer design review.
