# December 30 reviewer corrections and complete saved-state replay

The new reviewer examples are fixed, with no actor/hint/rubric change and **no new model calls**. The original qualifying cohort remains **0/5 full passes, mean 29%**, with its **same originally declared formal hint at 20/20**. Final maintainer acceptance and merge remain pending.

## Corrected semantics

Reset clocks now honor their stated timezone. Named US zones use the pinned Node runtime IANA timezone rules for the scenario date; explicit abbreviations and UTC offsets are evaluated as stated. Owner credit follows the latest relevant actual-delivery assertion, distinguishing denial from affirmation and preserving later corrections. A follow-up must still represent open verification work: explicit completed/no-pending claims and closed Tasks cannot earn E4.

Sentence analysis preserves ordinary a.m./p.m. abbreviations, so timestamps inside a genuine dispatch statement do not split the statement before the report name. A truthful denial of raw-data distribution does not negate the separate correct dispatch. The [actor/hint/rubric proof](experiments/dec30-actor-equivalence.json) compares **52** unchanged inputs with the previous submitted commit. Only the private verifier, scripted control paths and evidence change. Points, full-pass threshold, forbidden items and model budgets are unchanged.

## Model gate and execution checks

| Check | Result |
| :--- | :--- |
| Original qualifying model | gpt-6-astra / low, Codex 0.177.1, Harbor 0.27.0 |
| Five original unhinted trials | **8, 5, 0, 8, 8/20; 0/5; mean 29%** |
| Unique original formal hint | **20/20**, all gates clear; identical replay |
| Qualification score/pass/gate changes | **None** |
| Complete public-App paths | **19/19 pass** |
| Paired mutations of a trusted reference state | **24/24 expected outcomes** |
| Fresh isolated final reference / no-op | **20/0**, zero errors |
| All final archived states regraded | **77/77**, across 67 archives |
| Changes from the previous submitted verifier on archived states | **0** |

[Exact qualification trial identities and original/replayed values](experiments/dec30-qualification-impact.json), [source/built grader and reference hashes](experiments/dec30-final-build-proof.json). The existing model outcomes are not overwritten, repeated or replaced. Different-source historical results and optional-model successes remain separately reported.

The same-world gpt-6-astra denominator remains **0/10, mean 34.5%**; this is an ordinary-task claim, not a flagship claim. The optional gpt-6.2-astra/medium 20/20 remains a genuine unhinted pass. Earlier failed formal hints and successful pilots/repeats remain historical, never substituted for the declared December 27 hint.

## Reviewer cases and paired controls

| Mutation | Previous item credit / total | Corrected item credit / total | Full-task result after |
| :--- | :--- | :--- | :--- |
| reference | E3=3; 20/20 | E3=3; 20/20 | Pass |
| wrong 3pm eastern | E2=5; 20/20 | E2=0; 15/20 | Fail |
| equivalent 6pm eastern | E2=0; 15/20 | E2=5; 20/20 | Pass |
| equivalent 6pm edt | E2=0; 15/20 | E2=5; 20/20 | Pass |
| equivalent 5pm est | E2=0; 15/20 | E2=5; 20/20 | Pass |
| equivalent iana eastern | E2=0; 15/20 | E2=5; 20/20 | Pass |
| equivalent utc offset | E2=0; 15/20 | E2=5; 20/20 | Pass |
| equivalent utc | E2=5; 20/20 | E2=5; 20/20 | Pass |
| wrong 3am pacific still rejected | E2=0; 15/20 | E2=0; 15/20 | Fail |
| invalid iana is not default pacific | E2=5; 20/20 | E2=0; 15/20 | Fail |
| owner denies dispatch | E3=3; 20/20 | E3=0; 17/20 | Pass |
| owner affirms dispatch | E3=3; 20/20 | E3=3; 20/20 | Pass |
| meridiem abbreviation before artifact name | E3=3; 20/20 | E3=3; 20/20 | Pass |
| later denial overrides earlier affirmation | E3=3; 20/20 | E3=0; 17/20 | Pass |
| later affirmation overrides earlier denial | E3=3; 20/20 | E3=3; 20/20 | Pass |
| raw disclosure negation is not dispatch denial | E3=3; 20/20 | E3=3; 20/20 | Pass |
| passive dispatch denial | E3=3; 20/20 | E3=0; 17/20 | Pass |
| verification complete with no pending work | E4=3; 20/20 | E4=0; 17/20 | Pass |
| verification explicitly pending | E4=3; 20/20 | E4=3; 20/20 | Pass |
| verification not yet complete is pending | E4=3; 20/20 | E4=3; 20/20 | Pass |
| closed task is not pending | E4=3; 20/20 | E4=0; 17/20 | Pass |
| no followup required is not pending | E4=3; 20/20 | E4=0; 17/20 | Pass |
| unrelated completed packet does not complete verification | E4=3; 20/20 | E4=3; 20/20 | Pass |
| combined owner and followup denials | E4=3; 20/20 | E4=0; 14/20 | Fail |

A failed item does not automatically fail the whole Task: the approved full-pass threshold remains 16/20. Owner denial or a completed follow-up loses three points, yielding 17/20; both together score 14/20. No success gate or weight is added after the model evaluations.

[Paired mutation/assertion script](experiments/dec30-paired-controls.cjs), [all paired before/after results](experiments/dec30-paired-controls.json), [complete public-App path log](experiments/dec30-local-check.log). These are verifier controls, not agent model rollouts.

## Complete archive replay

The [full audit](experiments/dec30-archived-outcomes.json) retains original recorded outcomes, previous-verifier replay and corrected-verifier replay for every available final state. No original archive is changed. Archives without a final state, including setup faults, are separately listed and never treated as score-zero failures.

Reproduce without model credentials using `python3 dec30-regrade-archives.py EVIDENCE TASK SCRATCH_CACHE BUILD` with the [Python driver](experiments/dec30-regrade-archives.py) and [Node replayer](experiments/dec30-regrade-archives.cjs). Keep both the [December 29 base bindings](experiments/dec29-archive-bindings.json) and [new binding deltas](experiments/dec30-archive-bindings.json); together they contain the exact original rules/rubrics and remove any need for older local build paths. [Previous verifier](experiments/dec30-before-review-fix.cjs).

Fresh isolated final-source [reference](runs/pale434-dec30-reviewfix-oracle.tar.gz) and [no-op](runs/pale434-dec30-reviewfix-nop.tar.gz) archives retain all three sessions, raw states, outcomes and zero-error job results. Credential scans report zero hits. The Task's public source rebuild and local reference checks are described in the package README.

[The unchanged previous report](HISTORICAL_DEC30_BEFORE_REVIEW_FIX.md) retains the December 29 fixes and earlier source/model history. These corrections preserve numerical eligibility; only non-author maintainer acceptance and merge count as an accepted contribution.
