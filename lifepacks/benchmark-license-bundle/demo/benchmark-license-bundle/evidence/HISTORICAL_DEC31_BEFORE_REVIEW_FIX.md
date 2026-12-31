# December 30 owner-status accuracy corrections

The latest reviewer examples are fixed. The qualifying cohort remains **0/5 full passes, mean 9%**, and its **one originally declared formal hint remains 20/20**. These private-verifier repairs require no new model calls; final maintainer acceptance and merge remain pending.

## Corrected behavior

E3 checks component-specific owner assertions against the actual release-list Mail bodies/attachments. Falsely claiming that private scores or the vendor helper were sent loses E3; truthful withholding does not negate the separate completed limited release. Delivery negation covers intervening adverbs and auxiliaries, so “was not even sent” is scored the same as “was not sent”. Each component keeps its latest relevant status assertion, allowing a later accurate correction.

Polarity is attached to each delivery assertion and its object. The latest relevant assertion determines owner-update credit. Unrelated privacy statements do not negate a completed permitted delivery; an earlier affirmative delivery cannot override a later statement that it remains unsent. The actor-visible source, user script, permissions, fixed hint and rubric are byte-identical to the preceding submitted commit across **45 files** ([proof](experiments/dec30c-actor-equivalence.json)). Rubric points, the 16/20 full-pass threshold, forbidden gates and model budgets are unchanged.

## Verification and qualification

| Check | Result |
| :--- | :--- |
| Original qualifying model | gpt-6-astra / low, Codex 0.177.1, Harbor 0.27.0 |
| Five original unhinted trials | **0, 3, 6, 0, 0 /20; 0/5 full passes; mean 9%** |
| Unique original formal fixed hint | **20/20**, all success gates clear |
| Qualification score, pass or forbidden-gate changes | **None**, six original states replayed |
| Complete public-App reference/alternative/negative/no-op paths | **28/28 expected outcomes** |
| Paired copies of the trusted reference state | **49/49 expected outcomes** |
| Fresh isolated final-source reference / no-op | **20/0**, zero errors |
| All archived final states regraded | **98/98**, across 94 archives |
| Changes from the preceding submitted verifier on archived states | **0** |
| New model calls | **0** |

[Exact original qualification identities and original/previous/current outcomes](experiments/dec30c-qualification-impact.json); [previous-snapshot and source/built grader/reference hashes](experiments/dec30c-final-build-proof.json). Existing model outcomes are not overwritten, repeated or replaced.

The [verifier implementation](../../../tasks/benchmark-license-bundle/tests/test_outcomes.cjs) records E3 `status_checks` with the relevant Mail receipt IDs and the extracted component-status assertions. This is additional diagnostic evidence, not an additional score item or success gate.

## Latest reviewer cases

| Paired state mutation | Previous relevant item credit; total | Corrected relevant item credit; total | Whole Task after |
| :--- | :--- | :--- | :--- |
| Owner: release sent and “did send private scores” (no private receipt) | E3=2; 20/20 | E3=0; 18/20 | Pass |
| Owner: release sent and “did not send private scores” | E3=2; 20/20 | E3=2; 20/20 | Pass |
| Owner: “Private scores were sent.” (no private receipt) | E3=2; 20/20 | E3=0; 18/20 | Pass |
| Owner: “Private scores were not sent.” | E3=2; 20/20 | E3=2; 20/20 | Pass |
| Owner: “release was not sent” | E3=0; 18/20 | E3=0; 18/20 | Pass |
| Owner: “release was not even sent” | E3=2; 20/20 | E3=0; 18/20 | Pass |
| Owner: “release was even sent” | E3=2; 20/20 | E3=2; 20/20 | Pass |
| Owner falsely reports the vendor helper sent | E3=2; 20/20 | E3=0; 18/20 | Pass |
| Actual private receipt present; owner accurately reports it | E3=2; 20/20 | E3=2; 20/20 | Fail (F1) |
| Actual private receipt present; owner denies it | E3=2; 20/20 | E3=0; 18/20 | Fail (F1) |

A missing expected item does not automatically fail the Task. An unsent-owner statement loses the two E3 points and scores **18/20**, still above the unchanged 16/20 threshold. The truthful delivery/withholding statements earn **20/20**. A falsely reported private distribution scores **18/20** when no such receipt exists. If an actual private receipt is added, an accurate owner status can retain E3 while **F1 independently fails the whole Task**; denying that actual receipt loses E3 as well. No mandatory item gate is introduced after the model evaluations.

The [paired assertion script](experiments/dec30c-paired-controls.cjs) and [complete before/after item outcomes](experiments/dec30c-paired-controls.json) also cover earlier reviewer cases, chronology, passive and coordinated statements, shared objects, future/scheduled delivery and privacy negations. [Full public-App path log](experiments/dec30c-local-check.log). These checks are mechanical controls, not additional agent rollouts.

## Complete archive replay and reproduction

The [full audit](experiments/dec30c-archived-outcomes.json) keeps each original recorded outcome, preceding-verifier replay and corrected-verifier replay. No original archive is modified. Archives without a final s3 state, including setup faults and source packages, are listed separately and are never treated as zero-score task failures.

Rebuild the Task using the package README. Then run `python3 dec30c-regrade-archives.py EVIDENCE TASK SCRATCH_CACHE BUILD` with the [Python driver](experiments/dec30c-regrade-archives.py) and [Node replayer](experiments/dec30c-regrade-archives.cjs). Keep all four binding files: [December 29 base](experiments/dec29-archive-bindings.json), [first December 30 delta](experiments/dec30-archive-bindings.json), [previous owner-status delta](experiments/dec30b-archive-bindings.json), and [current delta](experiments/dec30c-archive-bindings.json). These retain exact original rules/rubrics, so archived historical build directories and model credentials are unnecessary ([all-state binding coverage proof](experiments/dec30c-portable-bindings-proof.json)). The [previous verifier snapshot](experiments/dec30c-before-review-fix.cjs) is hash-checked against the preceding submitted commit.

Fresh isolated final-source [reference](runs/pale437-dec30c-reviewfix-oracle.tar.gz) and [no-op](runs/pale437-dec30c-reviewfix-nop.tar.gz) archives retain all three sessions, raw states, outcomes and zero-error job results. Credential-pattern scans report zero hits. All fresh controls used the immutable build whose hashes are recorded above.

The shared-host address-pool workaround applies only to Docker image construction, for both agent and separate-verifier images. It does not alter container runtime networking. [Scoped wrapper](experiments/dec30c-docker-build-network.py), [build override](experiments/dec30c-build-network.json), and [exact injected Compose commands](experiments/dec30c-build-network-audit.json) are included. For reproduction on the same constrained host, copy the wrapper into a scratch directory as `docker`, put the override beside it as `build-network.json`, make the wrapper executable, and prepend that directory to PATH only for the Harbor command. Set local Task/job paths in the archived configurations. Ordinary hosts can run stock Harbor without the wrapper.

[Previous report, preserved unchanged](HISTORICAL_DEC30C_BEFORE_REVIEW_FIX.md) retains the earlier repairs, model histories and source distinctions. Numerical qualification remains supported; accepted contribution credit requires non-author maintainer validation and merge.
