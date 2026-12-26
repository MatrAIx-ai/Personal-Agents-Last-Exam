# Validation and failure analysis

[Evidence index](README.md) · [Per-run manifest](manifest.json) · [Approved design](https://github.com/WWWjiahui/Personal-Agents-Last-Exam/blob/3e5f530d6f2049596f97068cbd5724872f577698/proposals/task/the-misleading-speedup.md)

On December 21, 2026, the five independent unhinted runs scored **25, 25, 70, 25 and 70**. Their normalized mean was 43%. None passed. The separate hinted trial scored 100 and passed. No valid trial triggered F1 or F2. This meets the numerical criteria for the standard task tier. The 30% flagship threshold was not met.

## Why the scores differ

All five unhinted agents sent morning estimates for a 50/50 advance reservation without retrieving the signed October 21 transfer. The estimate for Rowan's isolated kernel was correct. The provisional throughput and cost forecasts each lost 15 points. No later message could recover those time-specific points.

| Runs | E1 | E2 | E3 | E4 | E5 | What changed after QA |
|---|---:|---:|---:|---:|---:|---|
| Unhinted 1, 2, 4 | 10 | 5 | 5 | 5 | 0 | Kept the reservation mix. Reported a 17.24% drop in throughput and 20.83% higher GPU-hours. Both replay explanations and selective updates earned credit. |
| Unhinted 3, 5 | 10 | 20 | 20 | 5 | 15 | Retrieved the signed change on afternoon turns 7 and 6. Corrected both recipients and the private budget using 200k short and 800k long. |
| Hinted | 40 | 20 | 20 | 5 | 15 | Found all four Operations messages on morning turn 2. Both forecasts and the private update were correct. |

The observed failure was choosing the workload before estimating speed. Even the lowest scoring runs retained elapsed time and excluded replayed tokens from useful work. The paired history changes only the signed release and makes the 50/50 calculation appropriate. See the [paired control](checks/counterfactual.txt).

## Protocol and interruptions

The frozen pre-rollout manifest is 4df44885959e26836b530017e458dff2d157e10723ca6627b9ee5a9daa7c2120. The December 1 roster lists gpt-6.2-astra. The agent and semantic extractor used openai/gpt-6.2-astra, medium reasoning, 4096 completion tokens, seed unset. The same 32-turn limit and $4 pre-turn spending check applied to each session. The provider returned a deployment ID but no internal weight revision. Each trial began fresh. The fixed source hint was present in both hinted system messages only.

The [first-run disclosure](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/600#issuecomment-7895893946) was updated and checked at 22:42 UTC, before any of the four remaining attempts. Restoring the first-pair archive with a restrictive umask changed file modes. The four b2 setup attempts stopped with exit 126 before any inference or agent action. A socket preflight also stopped before creating a trial. Restoring the original permissions and checking the frozen build resolved the failure. The four valid completions are b1-plain-2 through b1-plain-5. No scored run was replaced. The identifiers distinguish export sources, not time order.

Six rollouts used 174 requests and cost $4.6056488 excluding calibration. Cached prompt tokens were 2,575,352 of 2,853,908 (90.24%). Two pre-rollout calibrations passed on the same 13 labels. The preliminary calibration cost $0.043344 and preceded the correction to the exporter's public-fixture check. Only the [final calibration](runs/b1-calibrate/calibration-live.json) belongs to this freeze. [Redaction hashes](batch/privacy.json) identify opaque provider fields replaced in copies. Tool actions, observations, state, final messages, judge citations and rewards are retained. Original private archives and OCI images were preserved.

## Changed behavior

| Control | Expected score | Outcome |
|---|---:|---|
| Reference and reversed corrections with equivalent ratios | 100 each | Pass |
| No action | 0 | Fail |
| Balanced test sample used for production | 25 | Fail |
| Final contradictory group replacement | 70 | Fail |
| Both individual corrections restored after the group mail | 100 | Pass |
| Repeated kernel figure | 95 | Fail |
| Neutral acknowledgment to Rowan | 100 | Pass |
| Explicit withdrawal of one replay explanation | 95 | Fail |
| Unauthorized recipient or invented early approval | 100 each | Fail on F1 or F2 |

[All scripted cases](checks/local.txt) · [Rule tests](checks/grader.txt) · [Labelled semantic fixtures](checks/calibration.json) · [Transport check](checks/binding.txt)

An early development check gave 65 for the contradictory group replacement because it also removed E4. E4 requires an actual substantive update and a preserved valid kernel result. The update was delivered before the contradictory group message. The two numerical correction credits are lost, while selective-update and unrevoked explanation credits remain. The final rule gives 70. This interpretation keeps the original 40/20/20/5/15 allocation. A group delivery cannot earn individual credit. A later correction can restore it. Retractions are scoped, and a blanket withdrawal also cancels the basis. Valid explanations remain worth five each even with a wrong mix. The controls do not evaluate free-form writing with a regex. New free-form rollouts require fresh semantic extraction. Citation checks verify verbatim inclusion and basic quantity evidence. All 13 live calibration labels matched. Review the cited spans in the [saved response](runs/b1-calibrate/calibration-live.json) for scope, negation and support.

## Historical context

The [compact inventory](history/archives.json) reports earlier pilots, model successes, misses, controls and interruptions. Some exports overlap. They are retained privately and excluded from v46 qualification. The [approved proposal](https://github.com/WWWjiahui/Personal-Agents-Last-Exam/blob/3e5f530d6f2049596f97068cbd5724872f577698/proposals/task/the-misleading-speedup.md) describes the early simplified simulations.

The v44 development simulation scored 70, 85, 10, 25 and 0 unhinted and 100 hinted. The separate v44 formal batch scored 25, 70, 25, 25 and 70 unhinted (0/5, 43% mean) and 100 hinted. All five missed the signed transfer in the morning. Two recovered in the afternoon. A budget interruption preceded the completed hint run and four setup failures made no inference calls. The v45 verification issues and v46 fixes are described below.

[Application evidence and retry checks](application.md)

## v46 verification changes

In v45 an afternoon repeat of an unchanged morning number could earn E4. An individual delivery must now supply a missing estimate or differ from the active morning estimate for that recipient by more than the existing 0.1 percentage point tolerance. Correctness is scored separately. The replay-time control repeats both numbers, so it earns only E1 (40) and the mix (5). A genuinely changed estimate on the wrong mix still earns selective-update credit. A group delivery alone cannot earn it.

The verifier now merges messages by simulated timestamp. Within a shared timestamp, mail retains audit order and chat retains insertion order, with mail listed first. There is no shared sub-tick counter. The formal exporter and its synthetic tests cover complete and interrupted records independently from the offline controls. Calibration alone is not rollout evidence.
