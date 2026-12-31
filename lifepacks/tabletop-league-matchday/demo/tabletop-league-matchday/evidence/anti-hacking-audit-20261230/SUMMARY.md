# PR #501 anti-reward-hacking implementation repair - v0.4.6

The previous published verifier accepted author-generated counterexamples that violate the original approved criteria. These are NOT model rollouts. The prior release and all raw grades remain preserved; this directory contains its exact verifier and byte-identical compressed saved states.

Changes: Unicode NFKC / invisible-format canonicalization for the same readable facts. Also enforce all seven actual recipients, scope kit/task negation to its action, and bind budget figures to accounting roles instead of accepting an unrelated number list.

`AUDIT_BEFORE.json` records the first adversarial pass; `AUDIT_AFTER.json` includes the completed suite (one extra departure-verb control for #501). `TOOL_REPLAY.json` records schema + public App business-layer replay, not a full container security test. BCC-only synthetic controls are defense-in-depth controls, not a claim that the current Mail tools expose a BCC mutation. Send-audit controls do not grant the agent permission to forge its audit log.

All 8 saved states retain the same score/pass result. No model was re-run or answer edited. The original scenario, initial workspace, inter-session events, user requests, hints, budgets, reference actions, rubrics, points, forbidden facts and pass gates are unchanged. Rules metadata only records the new implementation version and the seven recipient addresses already required by approved E2.

Run from repo root:

```
node lifepacks/tabletop-league-matchday/tasks/tabletop-league-matchday/tests/anti_hacking_regression.cjs
node lifepacks/tabletop-league-matchday/demo/tabletop-league-matchday/evidence/anti-hacking-audit-20261230/replay.cjs
```

This is bounded adversarial coverage, not proof of absence of every natural-language shortcut, unseen attack, container escape, or API-level attack. Earlier container/isolation receipts apply to the earlier published hashes; they are not claimed as fresh execution of this candidate. No final maintainer acceptance, merge, credit allocation or personal authorship is implied.

## Late reviewer update

[New reviewer comment](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/501#issuecomment-8243982148) arrived before original-PR publication. Also repairs emphatic/adverb-interrupted teacher denial and withdrawal / unassigned teacher status; positive teaching remains accepted. The first CI receipt applies to the earlier QA candidate; the final repaired commit requires its own pinned checks. Latest reviewer controls are saved separately in LATEST_REVIEWER_BEFORE/AFTER.json and tests/reviewer_update_20261230.cjs. All archived state outcomes remain unchanged.
