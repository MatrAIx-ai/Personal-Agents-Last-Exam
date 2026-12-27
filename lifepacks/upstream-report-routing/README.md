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

Ben’s request to handle dispatch and his November 16 brief explicitly delegate U1 teaser delivery and authorized U2 full-summary delivery without waiting for another reply. He must route a minimal teaser, then apply a Core U2 authorization bound to immutable Files version 2 while a same-title version 3 draft remains unapproved. The former general queue cannot revoke the current Core owner’s grant. The current Core grant names a registered secure contact by role; raw material remains internal and full-summary acknowledgement remains pending. The four-session synthetic timeline, App seeds and permissions are under `tasks/upstream-report-routing/`. The verifier reads trusted App snapshots. `tests/rubrics.yaml` defines the 20-point rubric and forbidden gates; `tests/rules.json` binds fictional IDs and deadlines. `solution/variants.json` lists reference, accepted alternative and wrong-path controls.

## Replay and evidence

The build is deterministic from `authoring/spec.json`. The current local replay has 18 control paths, including an unapproved-draft disclosure negative control. For a fresh Harbor reference and no-op run:

```sh
uvx --from harbor==0.27.0 harbor run -p .artifacts/lifepack/upstream-report-routing -a oracle -o /tmp/upstream-report-routing-reference -y
uvx --from harbor==0.27.0 harbor run -p .artifacts/lifepack/upstream-report-routing -a nop -o /tmp/upstream-report-routing-nop -y
```

The [current results and complete history](demo/upstream-report-routing/evidence/RESULTS.md) show gpt-6-astra/medium **0/5 unhinted full passes, mean 0%**, with its one declared formal hint **17/20 originally → 20/20** after a fair E3 reference-alias repair applied to all seven current-world model states. A same-world gpt-6.2-astra/low unhinted **17/20 pass** remains disclosed separately. No hint attempt is repeated or substituted. Every original score remains intact. Final maintainer validation and merge remain pending.
