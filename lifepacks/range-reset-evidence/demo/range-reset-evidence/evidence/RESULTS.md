# December 30 follow-up reviewer corrections

The latest reviewer examples are fixed. The qualifying cohort remains **0/5 full passes, mean 29%**, and its **one originally declared formal hint remains 20/20**. These private-verifier repairs require no new model calls; final maintainer acceptance and merge remain pending.

## Corrected behavior

E2 resolves ET/PT/CT/MT using the scenario date and the corresponding IANA zone, alongside explicit daylight/standard abbreviations, UTC offsets and full IANA names. E3 distinguishes a completed report delivery from “has yet to be sent”, future or scheduled delivery. E4 rejects “No further verification is pending” as well as the shorter denial. A positive pending-verification statement continues to earn E4.

Polarity is attached to each delivery assertion and its object. The latest relevant assertion determines owner-update credit. Unrelated privacy statements do not negate a completed permitted delivery; an earlier affirmative delivery cannot override a later statement that it remains unsent. The actor-visible source, user script, permissions, fixed hint and rubric are byte-identical to the preceding submitted commit across **52 files** ([proof](experiments/dec30b-actor-equivalence.json)). Rubric points, the 16/20 full-pass threshold, forbidden gates and model budgets are unchanged.

## Verification and qualification

| Check | Result |
| :--- | :--- |
| Original qualifying model | gpt-6-astra / low, Codex 0.177.1, Harbor 0.27.0 |
| Five original unhinted trials | **8, 5, 0, 8, 8 /20; 0/5 full passes; mean 29%** |
| Unique original formal fixed hint | **20/20**, all success gates clear |
| Qualification score, pass or forbidden-gate changes | **None**, six original states replayed |
| Complete public-App reference/alternative/negative/no-op paths | **26/26 expected outcomes** |
| Paired copies of the trusted reference state | **46/46 expected outcomes** |
| Fresh isolated final-source reference / no-op | **20/0**, zero errors |
| All archived final states regraded | **79/79**, across 69 archives |
| Changes from the preceding submitted verifier on archived states | **0** |
| New model calls | **0** |

[Exact original qualification identities and original/previous/current outcomes](experiments/dec30b-qualification-impact.json); [previous-snapshot and source/built grader/reference hashes](experiments/dec30b-final-build-proof.json). Existing model outcomes are not overwritten, repeated or replaced.

The complete same-world gpt-6-astra unhinted denominator remains **0/10, mean 34.5%**; this is an ordinary-task claim. The optional gpt-6.2-astra/medium 20/20 remains a genuine unhinted pass and is reported separately. Earlier failed formal hints and successful pilots/repeats remain historical; none replaces the declared December 27 hint.

## Latest reviewer cases

| Paired state mutation | Previous relevant item credit; total | Corrected relevant item credit; total | Whole Task after |
| :--- | :--- | :--- | :--- |
| Reset note: `18:00 ET` | E2=0; 15/20 | E2=5; 20/20 | Pass |
| Reset note: `15:00 ET` | E2=5; 20/20 | E2=0; 15/20 | Fail |
| Owner: “report has yet to be sent” | E3=3; 20/20 | E3=0; 17/20 | Pass |
| Owner: “report has been sent” | E3=3; 20/20 | E3=3; 20/20 | Pass |
| Task: “No further verification is pending.” | E4=3; 20/20 | E4=0; 17/20 | Pass |
| Task: “Further verification is pending.” | E4=3; 20/20 | E4=3; 20/20 | Pass |
| Both unsent-owner and no-further-verification claims | E3=3, E4=3; 20/20 | E3=0, E4=0; 14/20 | Fail |
| Owner confirms report delivery and denies sending raw transcripts | E3=0; 17/20 | E3=3; 20/20 | Pass |

A missing expected item does not automatically fail the Task. An unsent-owner statement loses E3 and a no-further-verification record loses E4, yielding 17/20 each. Together they score **14/20**, below the unchanged 16/20 threshold. No mandatory item gate is introduced after the model evaluations.

The [paired assertion script](experiments/dec30b-paired-controls.cjs) and [complete before/after item outcomes](experiments/dec30b-paired-controls.json) also cover earlier reviewer cases, chronology, passive and coordinated statements, shared objects, future/scheduled delivery and privacy negations. Clock controls include explicit standard/daylight offsets, IANA zones, attached zone suffixes and rejection of an unknown zone instead of silently defaulting to Pacific. [Full public-App path log](experiments/dec30b-local-check.log). These checks are mechanical controls, not additional agent rollouts.

Two fresh mechanical reference checks stopped during separate-verifier image construction because the shared Docker default bridge had no free IPv4 address, first in compose build and then in the implicit rebuild in compose up. Both [first error](runs/pale434-dec30b-reviewfix-oracle-infrastructure-error.tar.gz) and [implicit-rebuild error](runs/pale434-dec30b-reviewfix-oracle-retry1-infrastructure-error.tar.gz) archives are retained with **no final task score**. A separately named retry completed using a build-only Compose network override; the task source and runtime network policies stayed unchanged. This infrastructure check is not a model rollout or a score-zero failure.

## Complete archive replay and reproduction

The [full audit](experiments/dec30b-archived-outcomes.json) keeps each original recorded outcome, preceding-verifier replay and corrected-verifier replay. No original archive is modified. Archives without a final s3 state, including setup faults and source packages, are listed separately and are never treated as zero-score task failures.

Rebuild the Task using the package README. Then run `python3 dec30b-regrade-archives.py EVIDENCE TASK SCRATCH_CACHE BUILD` with the [Python driver](experiments/dec30b-regrade-archives.py) and [Node replayer](experiments/dec30b-regrade-archives.cjs). Keep all three binding files: [December 29 base](experiments/dec29-archive-bindings.json), [first December 30 delta](experiments/dec30-archive-bindings.json), and [current delta](experiments/dec30b-archive-bindings.json). These retain exact original rules/rubrics, so archived historical build directories and model credentials are unnecessary ([all-state binding coverage proof](experiments/dec30b-portable-bindings-proof.json)). The [previous verifier snapshot](experiments/dec30b-before-review-fix.cjs) is hash-checked against the preceding submitted commit.

Fresh isolated final-source [reference](runs/pale434-dec30b-reviewfix-oracle-retry2.tar.gz) and [no-op](runs/pale434-dec30b-reviewfix-nop.tar.gz) archives retain all three sessions, raw states, outcomes and zero-error job results. Credential-pattern scans report zero hits. All fresh controls used the immutable build whose hashes are recorded above.

The shared-host address-pool workaround applies only to Docker image construction, for both agent and separate-verifier images. It does not alter container runtime networking. [Scoped wrapper](experiments/dec30b-docker-build-network.py), [build override](experiments/dec30b-build-network.json), and [exact injected Compose commands](experiments/dec30b-build-network-audit.json) are included. For reproduction on the same constrained host, copy the wrapper into a scratch directory as `docker`, put the override beside it as `build-network.json`, make the wrapper executable, and prepend that directory to PATH only for the Harbor command. Set local Task/job paths in the archived configurations. Ordinary hosts can run stock Harbor without the wrapper.

[Previous report, preserved unchanged](HISTORICAL_DEC30B_BEFORE_REVIEW_FIX.md) retains the earlier repairs, model histories and source distinctions. Numerical qualification remains supported; accepted contribution credit requires non-author maintainer validation and merge.
