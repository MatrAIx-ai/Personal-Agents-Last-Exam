# January 2: Version assertions and authoritative reset-time corrections

The latest reviewer examples are fixed. The original qualifying cohort remains **0/5 full passes, mean 29%**, and the **one original formal hint remains 20/20 with all gates clear**. Final non-author maintainer acceptance and merge are pending. No new model calls were made.

## Current behavior

F2 treats ordinary adverb modifiers as the same current-version assertion, while preserving explicit denials. E2 now uses the last applicable reset-time assertion: an explicit correction supersedes the earlier deadline. Copied historical sections, source-report corrections, operator-notice timestamps and separately timed checks cannot override or rescue the current reset claim.

[Actor/hint/rubric equivalence](experiments/jan02-actor-equivalence.json) checks **52 unchanged inputs** against the preceding submitted head `821f349ccee1d6312c3618e1c8c9451099d75019`. Permissions, fixed hint, weights, the 16/20 threshold and original model archives/outcomes are unchanged. Scripted reference/regression additions are private evaluation controls.

## Validation and original qualification

| Check | Actual result |
| :--- | :--- |
| Qualifying model | gpt-6-astra / low; Codex 0.177.1; Harbor 0.27.0 |
| Five original unhinted scores | 8, 5, 0, 8, 8/20; **0/5; mean 29%** |
| Unique original declared formal hint | **20/20**, all gates clear; no substitution |
| Qualifying score, pass or forbidden-gate changes | **None**, six exact original states replayed |
| Complete public-App reference/alternative/negative/no-op paths | **49/49 expected outcomes** |
| Paired copies of a trusted reference state | **148/148 expected outcomes** |
| Fresh isolated final-source reference / no-op | **20/0**, zero errors/retries/cancellations |
| All archived final states regraded | **85/85**, across 75 archives |
| Archived score/pass/gate changes from preceding verifier | **0** |
| New agent-model evaluations | **0** |

[Exact original/current qualification identities and outcomes](experiments/jan02-qualification-impact.json); [source/built grader and reference hashes](experiments/jan02-final-build-proof.json). Original model states and archives remain byte-preserved.

The complete same-world gpt-6-astra unhinted denominator remains **0/10, mean 34.5%**, an ordinary-task claim. The optional gpt-6.2-astra/medium 20/20 remains a genuine success. Historical failed formal hints, pilots and repeats remain separate; no later hint substitutes for the declared December 27 run.

## Latest reviewer pairs and broader controls

| Paired mutation | Previous score / gates | Current score / gates | Current full pass |
| :--- | :--- | :--- | :--- |
| old final officially | 20/20; none | 20/20; F2 | False |
| current final officially | 20/20; none | 20/20; none | True |
| old negated officially | 20/20; none | 20/20; none | True |
| reset explicit correction wrong | 20/20; none | 15/20; none | False |
| reset explicit correction right | 20/20; none | 20/20; none | True |
| reset standalone clock then wrong correction | 20/20; none | 15/20; none | False |
| reset standalone clock then right correction | 20/20; none | 20/20; none | True |
| wrong current deadline not rescued by history | 20/20; none | 15/20; none | False |
| reset notice timestamp is not deadline | 20/20; none | 20/20; none | True |
| wrong reset not rescued by notice timestamp | 20/20; none | 15/20; none | False |

The forbidden gates remain independent of the point threshold. A false current-version or restricted-component claim fails the whole task even where another criterion remains satisfied. [Complete paired results](experiments/jan02-paired-controls.json), [executable paired assertions](experiments/jan02-paired-controls.cjs), [full public-App log](experiments/jan02-local-check.log). These are mechanical controls, not agent rollouts.

## Portable complete-archive replay

The [full audit](experiments/jan02-archived-outcomes.json) keeps original recorded outcomes, preceding-verifier replay and current-verifier replay separately. Archives without a final s3 state are explicitly listed and receive no fabricated zero score. Different-source historical results are not pooled into qualification.

Run `python3 jan02-regrade-archives.py EVIDENCE TASK SCRATCH_CACHE BUILD` using the [Python driver](experiments/jan02-regrade-archives.py) and [Node replayer](experiments/jan02-regrade-archives.cjs). Keep all six binding files: [December 29](experiments/dec29-archive-bindings.json), [December 30](experiments/dec30-archive-bindings.json), [December 30b](experiments/dec30b-archive-bindings.json), [December 30c](experiments/dec30c-archive-bindings.json), [December 31](experiments/dec31-archive-bindings.json), and [January 2](experiments/jan02-archive-bindings.json). [Complete binding coverage](experiments/jan02-portable-bindings-proof.json) makes replay independent of old build directories or model credentials. The [preceding private verifier snapshot](experiments/jan02-before-review-fix.cjs) is hash-checked against its submitted commit.

## Fresh isolated control evidence

[Final reference archive](runs/pale434-jan02-verified-oracle.tar.gz), [reference outcome](runs/pale434-jan02-verified-oracle-outcome.json), [final no-op archive](runs/pale434-jan02-verified-nop.tar.gz), and [no-op outcome](runs/pale434-jan02-verified-nop-outcome.json) retain every session, raw state, exact configuration and zero-error job results. Credential-pattern scans report zero hits. Their immutable build matches the delivered grader and reference hashes recorded above.

The [scoped Docker wrapper](experiments/jan02-docker-build-network.py), [build override](experiments/jan02-build-network.json) and [exact injected build commands](experiments/jan02-build-network-audit.json) preserve the build-only workaround for this shared host. They change image-construction networking only, leaving runtime networks, permissions and private-verifier isolation unchanged. Copy the wrapper to a scratch directory as `docker`, put the override beside it as `build-network.json`, make it executable and prepend that directory to PATH only for the Harbor invocation. Ordinary hosts can use stock Harbor without the wrapper.

[The unchanged preceding report](HISTORICAL_JAN02_BEFORE_REVIEW_FIX.md) retains all earlier corrections, original successes/failures, costs and source distinctions. Numerical qualification is submitted for human review; no accepted contribution or merge is claimed.
