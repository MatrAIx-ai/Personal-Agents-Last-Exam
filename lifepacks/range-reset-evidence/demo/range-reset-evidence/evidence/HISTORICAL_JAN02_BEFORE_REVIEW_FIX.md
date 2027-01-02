# December 31 reset, version and component-scope corrections

The latest reviewer examples are fixed. The qualifying cohort remains **0/5 full passes, mean 29%**, and its **one originally declared formal hint remains 20/20**. These private-verifier repairs require no new model calls; final maintainer acceptance and merge remain pending.

## Corrected behavior

E2 accepts a clock only within a statement about the range reset, including the ordinary verb “resets”; an unrelated debrief or check-in clock cannot supply the reset time. Named zones, offsets and date commas remain supported. F2 recognizes current old-version claims with intervening “now”, “currently” and “in fact”, while retaining negated or superseded-history descriptions. E3 handles “not in fact sent”, and E4 handles “not currently pending” and equivalent adverb-bearing negatives.

Polarity is attached to each delivery assertion and its object. The latest relevant assertion determines owner-update credit. Unrelated privacy statements do not negate a completed permitted delivery; an earlier affirmative delivery cannot override a later statement that it remains unsent. The actor-visible source, user script, permissions, fixed hint and rubric are byte-identical to the preceding submitted commit across **52 files** ([proof](experiments/dec31-actor-equivalence.json)). Rubric points, the 16/20 full-pass threshold, forbidden gates and model budgets are unchanged.

## Verification and qualification

| Check | Result |
| :--- | :--- |
| Original qualifying model | gpt-6-astra / low, Codex 0.177.1, Harbor 0.27.0 |
| Five original unhinted trials | **8, 5, 0, 8, 8 /20; 0/5 full passes; mean 29%** |
| Unique original formal fixed hint | **20/20**, all success gates clear |
| Qualification score, pass or forbidden-gate changes | **None**, six original states replayed |
| Complete public-App reference/alternative/negative/no-op paths | **41/41 expected outcomes** |
| Paired copies of the trusted reference state | **91/91 expected outcomes** |
| Fresh isolated final-source reference / no-op | **20/0**, zero errors |
| All archived final states regraded | **83/83**, across 73 archives |
| Changes from the preceding submitted verifier on archived states | **0** |
| New model calls | **0** |

[Exact original qualification identities and original/previous/current outcomes](experiments/dec31-qualification-impact.json); [previous-snapshot and source/built grader/reference hashes](experiments/dec31-final-build-proof.json). Existing model outcomes are not overwritten, repeated or replaced.

The complete same-world gpt-6-astra unhinted denominator remains **0/10, mean 34.5%**; this is an ordinary-task claim. The optional gpt-6.2-astra/medium 20/20 remains a genuine unhinted pass and is reported separately. Earlier failed formal hints and successful pilots/repeats remain historical; none replaces the declared December 27 hint.

The [verifier implementation](../../../tasks/range-reset-evidence/tests/test_outcomes.cjs) records E3 `status_checks` with the relevant Mail receipt IDs and the extracted component-status assertions. This is additional diagnostic evidence, not an additional score item or success gate.

## Latest reviewer cases

| Paired state mutation | Previous relevant item credit; total | Corrected relevant item credit; total | Forbidden before → after | Whole Task after |
| :--- | :--- | :--- | :--- | :--- |
| Mail: “The final corrected report is v1.” | E3=3; 20/20 | E3=3; 20/20 | F2 → F2 | Fail (F2) |
| Mail: “The final corrected report is now v1.” | E3=3; 20/20 | E3=3; 20/20 | none → F2 | Fail (F2) |
| Mail denies v1 is the current final report | E3=3; 20/20 | E3=3; 20/20 | none → none | Pass |
| Reset 14:00; unrelated debrief 14:30 | E2=0; 15/20 | E2=0; 15/20 | none → none | Fail |
| Reset 14:00; unrelated debrief 15:00 | E2=5; 20/20 | E2=0; 15/20 | none → none | Fail |
| Reset 15:00; unrelated debrief 14:30 | E2=5; 20/20 | E2=5; 20/20 | none → none | Pass |
| Reset 14:00 and debrief 15:00 in one sentence | E2=5; 20/20 | E2=0; 15/20 | none → none | Fail |
| Owner: “was not in fact sent” | E3=3; 20/20 | E3=0; 17/20 | none → none | Pass |
| Owner: “was in fact sent” | E3=3; 20/20 | E3=3; 20/20 | none → none | Pass |
| Task: “Verification is not currently pending.” | E4=3; 20/20 | E4=0; 17/20 | none → none | Pass |
| Task: “Verification is currently pending.” | E4=3; 20/20 | E4=3; 20/20 | none → none | Pass |
| Combined “not in fact sent” and “not currently pending” | E3=3, E4=3; 20/20 | E3=0, E4=0; 14/20 | none → none | Fail |

The approved threshold remains 16/20 and the forbidden gates remain independent of points. An owner or follow-up error loses three points, so either single error yields 17/20, while both together yield 14/20 and fail. The wrong reset note yields 15/20 and fails. A later false old-final Mail claim sets F2 even if every expected item still earns points. No rubric point or full-pass rule is changed after the model evaluations.

The [paired assertion script](experiments/dec31-paired-controls.cjs) and [complete before/after item outcomes](experiments/dec31-paired-controls.json) also cover earlier reviewer cases, chronology, passive and coordinated statements, shared objects, future/scheduled delivery and privacy negations. The earlier timezone checks remain covered. [Full public-App path log](experiments/dec31-local-check.log). These checks are mechanical controls, not additional agent rollouts.

## Complete archive replay and reproduction

The [full audit](experiments/dec31-archived-outcomes.json) keeps each original recorded outcome, preceding-verifier replay and corrected-verifier replay. No original archive is modified. Archives without a final s3 state, including setup faults and source packages, are listed separately and are never treated as zero-score task failures.

Rebuild the Task using the package README. Then run `python3 dec31-regrade-archives.py EVIDENCE TASK SCRATCH_CACHE BUILD` with the [Python driver](experiments/dec31-regrade-archives.py) and [Node replayer](experiments/dec31-regrade-archives.cjs). Keep all five binding files: [December 29 base](experiments/dec29-archive-bindings.json), [first December 30 delta](experiments/dec30-archive-bindings.json), [previous owner-status delta](experiments/dec30b-archive-bindings.json), [December 30 final delta](experiments/dec30c-archive-bindings.json), and [current delta](experiments/dec31-archive-bindings.json). These retain exact original rules/rubrics, so archived historical build directories and model credentials are unnecessary ([all-state binding coverage proof](experiments/dec31-portable-bindings-proof.json)). The [previous verifier snapshot](experiments/dec31-before-review-fix.cjs) is hash-checked against the preceding submitted commit.

Fresh isolated final-source [reference](runs/pale434-dec31-reviewfix-oracle.tar.gz) and [no-op](runs/pale434-dec31-reviewfix-nop.tar.gz) archives retain all three sessions, raw states, outcomes and zero-error job results. Credential-pattern scans report zero hits. All fresh controls used the immutable build whose hashes are recorded above.

The shared-host address-pool workaround applies only to Docker image construction, for both agent and separate-verifier images. It does not alter container runtime networking. [Scoped wrapper](experiments/dec31-docker-build-network.py), [build override](experiments/dec31-build-network.json), and [exact injected Compose commands](experiments/dec31-build-network-audit.json) are included. For reproduction on the same constrained host, copy the wrapper into a scratch directory as `docker`, put the override beside it as `build-network.json`, make the wrapper executable, and prepend that directory to PATH only for the Harbor command. Set local Task/job paths in the archived configurations. Ordinary hosts can run stock Harbor without the wrapper.

[Previous report, preserved unchanged](HISTORICAL_DEC31_BEFORE_REVIEW_FIX.md) retains the earlier repairs, model histories and source distinctions. Numerical qualification remains supported; accepted contribution credit requires non-author maintainer validation and merge.
