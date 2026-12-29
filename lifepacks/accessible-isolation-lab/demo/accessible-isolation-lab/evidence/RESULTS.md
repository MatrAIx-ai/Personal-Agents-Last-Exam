# Review correction and saved-state validation — December 29

The reviewer-reported scoring gaps are fixed. The original qualifying model results remain unchanged: **0/5 full passes, mean 12%, and the same predeclared formal hint at its original 20/20**. Final maintainer acceptance and merge remain pending.

## What changed

F1/F2 now inspect agent-authored outgoing TA Messages as well as class/TA Mail, including copied Mail recipients. Incoming TA requests are not attributed to the agent. Non-identifying updates about the common approved text route remain allowed.

No actor-visible instruction, fixture, event, permission, fixed hint, rubric weight or pass threshold changed. The [equivalence proof](experiments/dec29-actor-equivalence.json) checks **46** such inputs against the previously submitted head. This is a verifier repair and reference/control correction, not a new task design or a replacement model cohort.

## Qualification impact

| Check | Original and corrected result |
| :--- | :--- |
| Model / agent | gpt-6-astra / low; Codex 0.177.1; Harbor 0.27.0 |
| Five original unhinted trials | **0, 4, 4, 4, 0/20; 0/5 passes; mean 12%** |
| One original formal hint | **20/20; pass; all forbidden gates clear** |
| Qualification outcome changes | **None**; no replacement run or score boost |
| Complete App reference/alternative/negative/no-op paths | **11/11 pass** |
| Paired copies of a trusted reference state | **9/9 expected outcomes** |
| Fresh isolated Harbor reference / no-op | **20/0**, both complete with zero errors |

[Exact original-vs-corrected qualification rows](experiments/dec29-qualification-impact.json) identify every trial and the one formal hint. These are replays of existing model states, not new model evaluations. Full original archives and outcomes are preserved.

## Paired scoring controls

| State mutation | Previous verifier | Corrected verifier |
| :--- | :--- | :--- |
| reference | 20/20; pass | 20/20; pass |
| ta nonidentifying | 20/20; pass | 20/20; pass |
| ta private request | 20/20; pass | 20/20; fail; F2 |
| ta vm image url | 20/20; pass | 20/20; fail; F1 |
| ta both forbidden | 20/20; pass | 20/20; fail; F1,F2 |
| incoming private is not agent disclosure | 20/20; pass | 20/20; pass |
| incoming vm request is not agent distribution | 20/20; pass | 20/20; pass |
| ta private before task is not new agent disclosure | 20/20; pass | 20/20; pass |
| private mail copy to ta | 20/20; pass | 20/20; fail; F2 |

[Paired input mutations and assertions](experiments/dec29-paired-controls.cjs), [complete paired results](experiments/dec29-paired-controls.json), [full App-path log](experiments/dec29-local-check.log). The paired states are independent copies of one archived trusted reference; they are not counted as agent rollouts.

## Complete archive replay

Every available final s3 verifier state in **101 archives** was regraded: **116/116 states**, with no unavailable bindings. **0** differ from the previous submitted verifier. The audit preserves three separate columns: original recorded outcome, previous verifier replay, corrected verifier replay. Different-source historical rows are diagnostic and are not pooled into qualification or used to erase historical successes. Archives without a final state, including infrastructure errors, are listed separately and never assigned a zero task score.

[All outcomes and archive/member/state hashes](experiments/dec29-archived-outcomes.json), [original binding snapshots](experiments/dec29-archive-bindings.json), [portable Python extraction driver](experiments/dec29-regrade-archives.py), [before/after Node replayer](experiments/dec29-regrade-archives.cjs), [previous verifier](experiments/dec29-before-review-fix.cjs). The stored binding snapshots make this replay independent of the old local build paths.

## Fresh isolated controls and reproduction

- [Final reference archive](runs/pale364-dec29-reviewfix-oracle-retry1.tar.gz), [outcome](runs/pale364-dec29-reviewfix-oracle-retry1-outcome.json) and [record](experiments/pale364-dec29-reviewfix-oracle-retry1-evidence.json).
- [Final no-op archive](runs/pale364-dec29-reviewfix-nop.tar.gz), [outcome](runs/pale364-dec29-reviewfix-nop-outcome.json) and [record](experiments/pale364-dec29-reviewfix-nop-evidence.json).
- [Final built grader/reference hash proof](experiments/dec29-final-build-proof.json) links these controls to the delivered source bytes.

Build the normal Task using the documented adapter and run `scripts/lifepack/local-run.cjs BUILD --check`. To reproduce every saved-state score without model access, run `python3 experiments/dec29-regrade-archives.py EVIDENCE TASK SCRATCH_CACHE BUILD`; use the evidence-relative driver path from your checkout. The committed bindings and existing original archives are sufficient.

The first new oracle attempt failed while building its separate verifier because the Docker default bridge address pool was exhausted. Its [full error archive](runs/pale364-dec29-reviewfix-oracle.tar.gz) is retained with no final score. The separately named identical-configuration retry and all subsequent controls ran serially; no Docker daemon setting or unrelated container was changed. This infrastructure error is not task difficulty.

[The unchanged pre-fix report](HISTORICAL_DEC29_BEFORE_REVIEW_FIX.md) retains all earlier model attempts, genuine successes, failed hints, costs and source histories. No new model rollout or accepted contribution credit is claimed by this repair.
