# Staged household notification: completed studies, qualification not met
Both tested configurations genuinely pass their first unhinted trial. The staged source has **no demonstrated qualifying listed-model configuration**. Both prospective cohorts stopped; neither formal hint nor remaining-four batch was started. The separate shared scheduling App acceptance requirement remains blocked after #5 changed to PermitSF. No final implementation-acceptance submission is issued on these results.

| Listed model / effort | Original score | Unhinted full passes / mean | Errors | Hint / remaining four |
| :--- | ---: | :--- | ---: | :--- |
| gpt-6-astra / medium | 20/20 | 1/1; 100% | 0 | Unstarted under stopping rule |
| gpt-6.2-astra / low | 20/20 | 1/1; 100% | 0 | Unstarted under stopping rule |

Both runs have clear forbidden gates and zero retries/cancellations. Exact model IDs, Codex 0.177.1, Harbor 0.27.0, per-session budgets, frozen source/build/configuration hashes, original outcomes and full trajectories are retained. [Complete attempt accounting](experiments/staged-complete-attempt-accounting.json). Recorded model cost for this source: **$2.347785**. These successes keep their original scores; there is no post-study verifier repair or cross-model pooling.


This new source adds Luis's pre-existing Tuesday weekly-planning handoff. The central outcome is a complete timely notification chain: deliver the already confirmed interruption before that handoff and deliver the corrected Friday interruption after rebooking. A late summary cannot supply the missed initial notice. Calendar alone is not a delivered notice. Both supported Mail and Messages routes remain valid.

The changed rubric is declared **before any new model execution**: E1=5 (correct booking), E2=11 (complete notification chain), E3=2 (Calendar), E4=1 (ISP coordination), E5=1 (owner summary). Total 20, pass threshold 16, F1/F2 unchanged. Correct booking and the complete notification chain are both necessary. Their weights reflect the revised primary household-coordination outcome; no earlier genuine pass is rescored as a failure.

[The prospective protocol](experiments/staged-validation-protocol.json) fixes gpt-6-astra/medium, Codex 0.177.1, Harbor 0.27.0, the same per-session budgets and one unique formal hint. Controls, source/build/configuration freeze and public declaration must precede model execution. No qualification is claimed while those checks or results are pending.

[Prior complete reports and original successful model trials](HISTORICAL_BEFORE_STAGED_COORDINATION.md) remain preserved. Experimental runs still use the public pinned integration; upstream #5 now provides PermitSF, so a separately accepted equivalent shared scheduling App and canonical integration remain independent final requirements. No shared App implementation is included in this Task PR.

## Controls before model execution

All **25 complete public-App paths** pass their expected outcomes ([full log](experiments/staged-local-check.log)). These include the full reference, Mail and mixed-channel alternatives, equivalent UTC/12-hour initial notices, safe chained/cancel-rebook paths, both forbidden effects, no-op, late/missing/wrong initial notice and missing correction. Reference and valid alternatives score 20/20; missing either notice stage scores 9/20; no-op scores 0. A fresh isolated reference also scores 20/20 with zero errors. The fresh isolated no-op scores 0/20 with zero errors. The final isolation probe reports 0 open in s1–s3, with zero errors.

[Exact before/after design and weight declaration](experiments/staged-design-change.json) also hashes the unchanged request, permissions, session script/timeline and shared booking fixture. Historical genuine successes keep their original worlds/rubrics and are not reclassified.

## Retained mechanical-probe infrastructure error

The first isolation probe did not produce a valid final task state: session 2's collect hook exited 137 and the main service container became unavailable. Harbor reports `RewardFileNotFoundError`. Its [complete original archive](runs/pale363-dec31-staged-probe.tar.gz) and [explicit retry provenance](experiments/staged-probe-retry-provenance.json) are retained, with **no task score**. The exit cause is not established; host memory pressure is not assumed. A separately named mechanical-control retry changes only the job name/output directory, preserving the immutable build, budget, permissions and runtime configuration. This is not an agent-model rollout or evidence of difficulty. The identical-configuration retry completed with zero errors and 0 open in s1–s3. The initial failure remains separately retained; no model run is counted by these mechanical controls.

## Final-source isolation and freeze

Fresh isolated [reference](runs/pale363-dec31-staged-oracle.tar.gz) and [no-op](runs/pale363-dec31-staged-nop.tar.gz) score **20/0**, zero errors. The [same-config probe retry](runs/pale363-dec31-staged-probe-retry1.tar.gz) reports **0 open in every session**, zero errors. Full states/configurations/outputs are retained. [Task-source/build/configuration freeze](experiments/staged-source-freeze.json), [normal/hinted equivalence](experiments/staged-hint-equivalence.json) and [19-record/eight-date history coverage](experiments/staged-history-coverage.json) are recorded before any model execution.

The scoped [Docker wrapper](experiments/staged-docker-build-network.py) and [build override](experiments/staged-build-network.json) change only image-construction networking on this shared host. Runtime networking, Task permissions and the private verifier boundary remain unchanged.

## Declared first original result

`pale363-dec31-staged-first` (gpt-6-astra/medium) completed **20/20**, full pass **True**, forbidden triggers [], with zero errors/retries/cancellations. Source inputs remain unchanged and original outcomes are retained. This genuine unhinted pass stops this model/source qualification; the remaining four and formal hint stay unstarted.

## Independently declared second listed model

The genuine gpt-6-astra/medium **20/20** is preserved and stops that cohort. Before any further model execution, a separate **gpt-6.2-astra/low** study is declared on the identical Task, fixed hint, 5/11/2/1/1 rubric, immutable builds and time budgets. [Independent prospective protocol](experiments/staged-astra62-validation-protocol.json), [source/build/configuration hashes](experiments/staged-astra62-source-freeze.json). First result precedes continuation; any genuine unhinted pass stops qualification; only the one declared formal hint scoring 100% with all gates can unlock the remaining four. All attempts remain visible, with no cross-model pooling or hint substitution. The completed original GPT-6.2 result is also 20/20, so that independent cohort stops as well; the shared-App blocker is unchanged.

## Declared first original result

`pale363-dec31-staged-astra62-first` (gpt-6.2-astra/low) completed **20/20**, full pass **True**, forbidden triggers [], with zero errors/retries/cancellations. Source inputs remain unchanged and original outcomes are retained. This genuine unhinted pass stops this model/source qualification; the remaining four and formal hint stay unstarted.
