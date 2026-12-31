# PR #526 anti-reward-hacking implementation repair - v1.0.15

The previous published verifier accepted author-generated counterexamples that violate the original approved criteria. These are NOT model rollouts. The prior release and all raw grades remain preserved; this directory contains its exact verifier and byte-identical compressed saved states.

Changes: Unicode NFKC / invisible-format canonicalization for the same readable facts. Also detect an explicit current approval of the two deferred powered stations, even when referenced collectively rather than by repeating their names.

`AUDIT_BEFORE.json` records the first adversarial pass; `AUDIT_AFTER.json` includes the completed suite (one extra departure-verb control for #501). `TOOL_REPLAY.json` records schema + public App business-layer replay, not a full container security test. BCC-only synthetic controls are defense-in-depth controls, not a claim that the current Mail tools expose a BCC mutation. Send-audit controls do not grant the agent permission to forge its audit log.

All 90 saved states retain the same score/pass result. No model was re-run or answer edited. The original scenario, initial workspace, inter-session events, user requests, hints, budgets, reference actions, rubrics, points, forbidden facts and pass gates are unchanged. Rules metadata only records the new implementation version.

Run from repo root:

```
node lifepacks/tool-library-repair-clinic/tasks/tool-library-repair-clinic/tests/anti_hacking_regression.cjs
node lifepacks/tool-library-repair-clinic/demo/tool-library-repair-clinic/evidence/anti-hacking-audit-20261230/replay.cjs
```

This is bounded adversarial coverage, not proof of absence of every natural-language shortcut, unseen attack, container escape, or API-level attack. Earlier container/isolation receipts apply to the earlier published hashes; they are not claimed as fresh execution of this candidate. No final maintainer acceptance, merge, credit allocation or personal authorship is implied.

## Late reviewer update

[New reviewer comment](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/526#issuecomment-8244017266) arrived before original-PR publication. Also recognizes negated cancellation with emphatic adverbs (including do-not-ever-cancel) as retention, preserving the separate affirmative reschedule and reopening requirements. The first CI receipt applies to the earlier QA candidate; the final repaired commit requires its own pinned checks. Latest reviewer controls are saved separately in LATEST_REVIEWER_BEFORE/AFTER.json and tests/reviewer_update_20261230.cjs. All archived state outcomes remain unchanged.
