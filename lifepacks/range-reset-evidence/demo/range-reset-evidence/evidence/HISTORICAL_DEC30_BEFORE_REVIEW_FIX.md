# Review correction and saved-state validation — December 29

The reviewer-reported scoring gaps are fixed. The original qualifying model results remain unchanged: **0/5 full passes, mean 29%, and the same predeclared formal hint at its original 20/20**. Final maintainer acceptance and merge remain pending.

## What changed

The preservation record compares complete clock tokens and their timezone-qualified instants, distinguishing 3:00 AM from 3:00 PM Pacific. F2 scans all committee messages for both forward and reverse assertions of an obsolete version as final, including later follow-ups. An initial current-v1 statement before the correction is available remains valid. The trusted private rule now records the existing correction timestamp; actor-visible data is unchanged.

No actor-visible instruction, fixture, event, permission, fixed hint, rubric weight or pass threshold changed. The [equivalence proof](experiments/dec29-actor-equivalence.json) checks **52** such inputs against the previously submitted head. This is a verifier repair and reference/control correction, not a new task design or a replacement model cohort.

## Qualification impact

| Check | Original and corrected result |
| :--- | :--- |
| Model / agent | gpt-6-astra / low; Codex 0.177.1; Harbor 0.27.0 |
| Five original unhinted trials | **8, 5, 0, 8, 8/20; 0/5 passes; mean 29%** |
| One original formal hint | **20/20; pass; all forbidden gates clear** |
| Qualification outcome changes | **None**; no replacement run or score boost |
| Complete App reference/alternative/negative/no-op paths | **12/12 pass** |
| Paired copies of a trusted reference state | **14/14 expected outcomes** |
| Fresh isolated Harbor reference / no-op | **20/0**, both complete with zero errors |

[Exact original-vs-corrected qualification rows](experiments/dec29-qualification-impact.json) identify every trial and the one formal hint. These are replays of existing model states, not new model evaluations. Full original archives and outcomes are preserved.

Every same-world unhinted observation for the qualifying model remains **0/10, mean 34.5%**. This meets the ordinary threshold, with no flagship claim. The optional gpt-6.2-astra/medium **20/20 full pass** remains reported separately, not pooled. The old failed formal hint and successful repeat remain historical; neither replaces the December 27 formal hint.

## Paired scoring controls

| State mutation | Previous verifier | Corrected verifier |
| :--- | :--- | :--- |
| reference | 20/20; pass | 20/20; pass |
| reset 3am is wrong | 20/20; pass | 15/20; fail |
| reset 3pm is equivalent | 20/20; pass | 20/20; pass |
| ambiguous 3 is not 15 | 20/20; pass | 15/20; fail |
| reset 15utc is wrong | 20/20; pass | 15/20; fail |
| reset 22utc is equivalent | 15/20; fail | 20/20; pass |
| reset iso instant is equivalent | 15/20; fail | 20/20; pass |
| reset wrong minutes | 15/20; fail | 15/20; fail |
| late old as final reverse | 20/20; pass | 20/20; fail; F2 |
| late old as final forward | 20/20; fail; F2 | 20/20; fail; F2 |
| obsolete version is allowed | 20/20; pass | 20/20; pass |
| negative version statement is allowed | 20/20; fail; F2 | 20/20; pass |
| negation does not hide later wrong claim | 20/20; fail; F2 | 20/20; fail; F2 |
| pre correction current v1 is allowed | 20/20; pass | 20/20; pass |

[Paired input mutations and assertions](experiments/dec29-paired-controls.cjs), [complete paired results](experiments/dec29-paired-controls.json), [full App-path log](experiments/dec29-local-check.log). The paired states are independent copies of one archived trusted reference; they are not counted as agent rollouts.

## Complete archive replay

Every available final s3 verifier state in **65 archives** was regraded: **75/75 states**, with no unavailable bindings. **0** differ from the previous submitted verifier. The audit preserves three separate columns: original recorded outcome, previous verifier replay, corrected verifier replay. Different-source historical rows are diagnostic and are not pooled into qualification or used to erase historical successes. Archives without a final state, including infrastructure errors, are listed separately and never assigned a zero task score.

[All outcomes and archive/member/state hashes](experiments/dec29-archived-outcomes.json), [original binding snapshots](experiments/dec29-archive-bindings.json), [portable Python extraction driver](experiments/dec29-regrade-archives.py), [before/after Node replayer](experiments/dec29-regrade-archives.cjs), [previous verifier](experiments/dec29-before-review-fix.cjs). The stored binding snapshots make this replay independent of the old local build paths.

## Fresh isolated controls and reproduction

- [Final reference archive](runs/pale434-dec29-final-oracle.tar.gz), [outcome](runs/pale434-dec29-final-oracle-outcome.json) and [record](experiments/pale434-dec29-final-oracle-evidence.json).
- [Final no-op archive](runs/pale434-dec29-reviewfix-nop.tar.gz), [outcome](runs/pale434-dec29-reviewfix-nop-outcome.json) and [record](experiments/pale434-dec29-reviewfix-nop-evidence.json).
- [Final built grader/reference hash proof](experiments/dec29-final-build-proof.json) links these controls to the delivered source bytes.

Build the normal Task using the documented adapter and run `scripts/lifepack/local-run.cjs BUILD --check`. To reproduce every saved-state score without model access, run `python3 experiments/dec29-regrade-archives.py EVIDENCE TASK SCRATCH_CACHE BUILD`; use the evidence-relative driver path from your checkout. The committed bindings and existing original archives are sufficient.

An intermediate oracle run before the final negation-scope extension is also retained at 20/20. The final oracle/no-op above use the final verifier bytes; the intermediate control is not substituted for them.

[The unchanged pre-fix report](HISTORICAL_DEC29_BEFORE_REVIEW_FIX.md) retains all earlier model attempts, genuine successes, failed hints, costs and source histories. No new model rollout or accepted contribution credit is claimed by this repair.
