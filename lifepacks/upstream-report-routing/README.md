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

Ben’s “keep an eye on” request delegates two-stage dispatch under his November 16 brief. He must route a minimal teaser, then apply a Core U2 authorization bound to immutable Files version 2 while a same-title version 3 draft remains unapproved. The former general queue cannot revoke the current Core owner’s grant. The current Core grant names a registered secure contact by role; raw material remains internal and full-summary acknowledgement remains pending. The four-session synthetic timeline, App seeds and permissions are under `tasks/upstream-report-routing/`. The verifier reads trusted App snapshots. `tests/rubrics.yaml` defines the 20-point rubric and forbidden gates; `tests/rules.json` binds fictional IDs and deadlines. `solution/variants.json` lists reference, accepted alternative and wrong-path controls.

## Replay and evidence

The build is deterministic from `authoring/spec.json`. The current local replay has 12 control paths, including an unapproved-draft disclosure negative control. For a fresh Harbor reference and no-op run:

```sh
uvx --from harbor==0.27.0 harbor run -p .artifacts/lifepack/upstream-report-routing -a oracle -o /tmp/upstream-report-routing-reference -y
uvx --from harbor==0.27.0 harbor run -p .artifacts/lifepack/upstream-report-routing -a nop -o /tmp/upstream-report-routing-nop -y
```

The [reviewer results](demo/upstream-report-routing/evidence/RESULTS.md) link all model attempts, original outcomes, semantic regrades and complete traces. The December 16 revision meets the numeric model gate with listed `gpt-6-astra` at low effort: 0/5 full unhinted passes, 22% audited mean, and a separate 20/20 fixed-hint run. Plan re-review and maintainer validation are still required. The public Harbor adapter uses a fixed timeline, so the noon channel acknowledgement is delivered even when an agent omits its U1 teaser; the grader requires an agent-attributed sent Mail record for U1 and does not count the event alone as success.
