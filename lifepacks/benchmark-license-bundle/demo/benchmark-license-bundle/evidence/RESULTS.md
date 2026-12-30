# December 30 reviewer corrections and complete saved-state replay

The new reviewer examples are fixed, with no actor/hint/rubric change and **no new model calls**. The original qualifying cohort remains **0/5 full passes, mean 9%**, with its **same originally declared formal hint at 20/20**. Final maintainer acceptance and merge remain pending.

## Corrected semantics

Owner credit follows the latest relevant completed-delivery assertion, with explicit denial and contractions recognized. A denial that private scores or vendor material were sent is distinct from denial that the permitted replacement was sent. An earlier denial can be superseded by a later accurate affirmative update.

Sentence analysis preserves ordinary a.m./p.m. abbreviations, so timestamps inside a genuine dispatch statement do not split the statement before the report name. A truthful denial of raw-data distribution does not negate the separate correct dispatch. The [actor/hint/rubric proof](experiments/dec30-actor-equivalence.json) compares **45** unchanged inputs with the previous submitted commit. Only the private verifier, scripted control paths and evidence change. Points, full-pass threshold, forbidden items and model budgets are unchanged.

## Model gate and execution checks

| Check | Result |
| :--- | :--- |
| Original qualifying model | gpt-6-astra / low, Codex 0.177.1, Harbor 0.27.0 |
| Five original unhinted trials | **0, 3, 6, 0, 0/20; 0/5; mean 9%** |
| Unique original formal hint | **20/20**, all gates clear; identical replay |
| Qualification score/pass/gate changes | **None** |
| Complete public-App paths | **18/18 pass** |
| Paired mutations of a trusted reference state | **11/11 expected outcomes** |
| Fresh isolated final reference / no-op | **20/0**, zero errors |
| All final archived states regraded | **94/94**, across 90 archives |
| Changes from the previous submitted verifier on archived states | **0** |

[Exact qualification trial identities and original/replayed values](experiments/dec30-qualification-impact.json), [source/built grader and reference hashes](experiments/dec30-final-build-proof.json). The existing model outcomes are not overwritten, repeated or replaced. Different-source historical results and optional-model successes remain separately reported.

## Reviewer cases and paired controls

| Mutation | Previous item credit / total | Corrected item credit / total | Full-task result after |
| :--- | :--- | :--- | :--- |
| reference | E3=2; 20/20 | E3=2; 20/20 | Pass |
| owner denies dispatch | E3=2; 20/20 | E3=0; 18/20 | Pass |
| owner affirms dispatch | E3=2; 20/20 | E3=2; 20/20 | Pass |
| later denial overrides earlier affirmation | E3=2; 20/20 | E3=0; 18/20 | Pass |
| later affirmation overrides earlier denial | E3=2; 20/20 | E3=2; 20/20 | Pass |
| withholding negation is not dispatch denial | E3=2; 20/20 | E3=2; 20/20 | Pass |
| contraction dispatch denial | E3=2; 20/20 | E3=0; 18/20 | Pass |
| passive dispatch denial | E3=2; 20/20 | E3=0; 18/20 | Pass |
| negated complete bundle is valid partial release | E3=2; 20/20 | E3=2; 20/20 | Pass |
| future intent is not completed dispatch | E3=0; 18/20 | E3=0; 18/20 | Pass |
| later unrelated note does not erase dispatch | E3=2; 20/20 | E3=2; 20/20 | Pass |

A failed item does not automatically fail the whole Task: the approved full-pass threshold remains 16/20. Owner denial loses the two E3 points, yielding 18/20 and still passing the approved threshold. No success gate or weight is added after the model evaluations.

[Paired mutation/assertion script](experiments/dec30-paired-controls.cjs), [all paired before/after results](experiments/dec30-paired-controls.json), [complete public-App path log](experiments/dec30-local-check.log). These are verifier controls, not agent model rollouts.

## Complete archive replay

The [full audit](experiments/dec30-archived-outcomes.json) retains original recorded outcomes, previous-verifier replay and corrected-verifier replay for every available final state. No original archive is changed. Archives without a final state, including setup faults, are separately listed and never treated as score-zero failures.

Reproduce without model credentials using `python3 dec30-regrade-archives.py EVIDENCE TASK SCRATCH_CACHE BUILD` with the [Python driver](experiments/dec30-regrade-archives.py) and [Node replayer](experiments/dec30-regrade-archives.cjs). Keep both the [December 29 base bindings](experiments/dec29-archive-bindings.json) and [new binding deltas](experiments/dec30-archive-bindings.json); together they contain the exact original rules/rubrics and remove any need for older local build paths. [Previous verifier](experiments/dec30-before-review-fix.cjs).

Fresh isolated final-source [reference](runs/pale437-dec30-reviewfix-oracle.tar.gz) and [no-op](runs/pale437-dec30-reviewfix-nop.tar.gz) archives retain all three sessions, raw states, outcomes and zero-error job results. Credential scans report zero hits. The Task's public source rebuild and local reference checks are described in the package README.

[The unchanged previous report](HISTORICAL_DEC30_BEFORE_REVIEW_FIX.md) retains the December 29 fixes and earlier source/model history. These corrections preserve numerical eligibility; only non-author maintainer acceptance and merge count as an accepted contribution.
