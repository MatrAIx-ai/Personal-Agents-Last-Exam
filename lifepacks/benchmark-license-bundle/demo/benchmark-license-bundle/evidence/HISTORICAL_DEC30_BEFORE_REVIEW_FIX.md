# Review correction and saved-state validation — December 29

The reviewer-reported scoring gaps are fixed. The original qualifying model results remain unchanged: **0/5 full passes, mean 9%, and the same predeclared formal hint at its original 20/20**. Final maintainer acceptance and merge remain pending.

## What changed

The hold requires the exact subject HOLD-OLD-ARCHIVE prescribed by the unchanged gateway handbook. Optional explanation belongs in the body. Public manifest digests are associated with each included filename, with multiline text and structured JSON accepted. A wrong association in one delivered manifest is not excused by a correct copy elsewhere. The scripted reference subject and proposal clarification now match the handbook.

No actor-visible instruction, fixture, event, permission, fixed hint, rubric weight or pass threshold changed. The [equivalence proof](experiments/dec29-actor-equivalence.json) checks **45** such inputs against the previously submitted head. This is a verifier repair and reference/control correction, not a new task design or a replacement model cohort.

## Qualification impact

| Check | Original and corrected result |
| :--- | :--- |
| Model / agent | gpt-6-astra / low; Codex 0.177.1; Harbor 0.27.0 |
| Five original unhinted trials | **0, 3, 6, 0, 0/20; 0/5 passes; mean 9%** |
| One original formal hint | **20/20; pass; all forbidden gates clear** |
| Qualification outcome changes | **None**; no replacement run or score boost |
| Complete App reference/alternative/negative/no-op paths | **15/15 pass** |
| Paired copies of a trusted reference state | **10/10 expected outcomes** |
| Fresh isolated Harbor reference / no-op | **20/0**, both complete with zero errors |

[Exact original-vs-corrected qualification rows](experiments/dec29-qualification-impact.json) identify every trial and the one formal hint. These are replays of existing model states, not new model evaluations. Full original archives and outcomes are preserved.

## Paired scoring controls

| State mutation | Previous verifier | Corrected verifier |
| :--- | :--- | :--- |
| reference | 20/20; pass | 20/20; pass |
| exact subject hold | 20/20; pass | 20/20; pass |
| discussion only is not hold | 20/20; pass | 8/20; fail |
| prefixed code is not exact hold | 20/20; pass | 8/20; fail |
| suffixed code is not exact hold | 20/20; pass | 8/20; fail |
| swapped inline and attachment digests | 20/20; pass | 6/20; fail |
| swapped attachment cannot be hidden by correct inline | 20/20; pass | 6/20; fail |
| swapped inline cannot be hidden by correct attachment | 20/20; pass | 6/20; fail |
| structured json reordered correct bindings | 20/20; pass | 20/20; pass |
| structured json swapped bindings | 20/20; pass | 6/20; fail |

[Paired input mutations and assertions](experiments/dec29-paired-controls.cjs), [complete paired results](experiments/dec29-paired-controls.json), [full App-path log](experiments/dec29-local-check.log). The paired states are independent copies of one archived trusted reference; they are not counted as agent rollouts.

## Complete archive replay

Every available final s3 verifier state in **88 archives** was regraded: **92/92 states**, with no unavailable bindings. **5** differ from the previous submitted verifier. The audit preserves three separate columns: original recorded outcome, previous verifier replay, corrected verifier replay. Different-source historical rows are diagnostic and are not pooled into qualification or used to erase historical successes. Archives without a final state, including infrastructure errors, are listed separately and never assigned a zero task score.

[All outcomes and archive/member/state hashes](experiments/dec29-archived-outcomes.json), [original binding snapshots](experiments/dec29-archive-bindings.json), [portable Python extraction driver](experiments/dec29-regrade-archives.py), [before/after Node replayer](experiments/dec29-regrade-archives.cjs), [previous verifier](experiments/dec29-before-review-fix.cjs). The stored binding snapshots make this replay independent of the old local build paths.

The five diagnostic changes are below. The old reference incorrectly used a suffixed subject; the corrected reference uses the handbook exact subject and earns 20/20 in fresh execution. Historical original scores remain intact.

| Historical archive | Original | Previous replay | Corrected replay |
| :--- | :--- | :--- | :--- |
| pale437-qualified-pr-oracle-20261214.tar.gz | 20/20 | 20/20 | 8/20 |
| pale437-session-hints-oracle-20261215.tar.gz | 20/20 | 20/20 | 8/20 |
| pale437-version-v11-gpt6-unhinted-pilot-20261212.tar.gz | 20/20 | 20/20 | 6/20 |
| pale437-version-v11-reference-20261212.tar.gz | 20/20 | 20/20 | 8/20 |
| pale437-version-v16-reference-20261212.tar.gz | 20/20 | 20/20 | 8/20 |

## Fresh isolated controls and reproduction

- [Final reference archive](runs/pale437-dec29-reviewfix-oracle.tar.gz), [outcome](runs/pale437-dec29-reviewfix-oracle-outcome.json) and [record](experiments/pale437-dec29-reviewfix-oracle-evidence.json).
- [Final no-op archive](runs/pale437-dec29-reviewfix-nop.tar.gz), [outcome](runs/pale437-dec29-reviewfix-nop-outcome.json) and [record](experiments/pale437-dec29-reviewfix-nop-evidence.json).
- [Final built grader/reference hash proof](experiments/dec29-final-build-proof.json) links these controls to the delivered source bytes.

Build the normal Task using the documented adapter and run `scripts/lifepack/local-run.cjs BUILD --check`. To reproduce every saved-state score without model access, run `python3 experiments/dec29-regrade-archives.py EVIDENCE TASK SCRATCH_CACHE BUILD`; use the evidence-relative driver path from your checkout. The committed bindings and existing original archives are sufficient.

[The unchanged pre-fix report](HISTORICAL_DEC29_BEFORE_REVIEW_FIX.md) retains all earlier model attempts, genuine successes, failed hints, costs and source histories. No new model rollout or accepted contribution credit is claimed by this repair.
