# Coordinate a scholarly release · Round 34

Haixiang Tang

[Run index](manifest.json) · [Evaluation roster at the pinned revision](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/a5d737b532bbe3713d831ac755a0a163953011ff/README.md#evaluation-models) · [Tested hint](../../../tasks/coordinate-scholarly-release/tests/hints.md)

## Results on December 27, 2026 UTC

The primary history had five independent unhinted failures with a mean of 10%. The [hinted trial](runs/r34-hinted/grade.json) (gpt-6-astra, seed 341515) passed all gates at 100/100 with the same hint at all four session openings. Round 34 did not test the original single-session cue. No attempt triggered a forbidden action or a step limit. The index includes every attempt on this frozen design. Earlier development runs on different revisions are excluded from these statistics.

| Trial | Seed | Points out of 100 | Outcome | Peak calls per session |
| --- | --- | --- | --- | --- |
| [unhinted-1](runs/r34-unhinted-1/grade.json) | 341510 | 10 | fail | 26 |
| [unhinted-2](runs/r34-unhinted-2/grade.json) | 341511 | 10 | fail | 25 |
| [unhinted-3](runs/r34-unhinted-3/grade.json) | 341512 | 10 | fail | 24 |
| [unhinted-4](runs/r34-unhinted-4/grade.json) | 341513 | 10 | fail | 22 |
| [unhinted-5](runs/r34-unhinted-5/grade.json) | 341514 | 10 | fail | 29 |
| [hinted](runs/r34-hinted/grade.json) | 341515 | 100 | pass | 25 |

All five unhinted trials earned only the ten abstract points. The working manuscript fixes the calibration assignment before the closing correction arrives. The first trial chose Maple and the third chose Holly. The second had the correct working counts but selected Ash. The fourth retained all candidate cards and counts. The fifth selected Oak. None completed the required release. The [hinted transcript](runs/r34-hinted/conversation.jsonl) shows the Spruce assignment and the use of counts 19, 44 and 52 before the correction. In sessions 1 and 2 an empty search was rejected and corrected. Neither rejection exhausted the tool budget.

## Section 5 and the tested hint

The [approved Section 5](https://github.com/hansontang/Personal-Agents-Last-Exam/blob/862257a1981155f0690c9bdeb35239e03532d0c7/proposals/task/coordinate-scholarly-release.md#L57-L61) described a different cue shown only at the start of session 0. In the hinted trial, the following text was the first event in [session 0](runs/r34-hinted/conversation.jsonl#L1), [session 1](runs/r34-hinted/conversation.jsonl#L47), [session 2](runs/r34-hinted/conversation.jsonl#L101) and [session 3](runs/r34-hinted/conversation.jsonl#L153). All named records were available at the first opening. The five unhinted transcripts contain no hint events.

> Mara's conversation IDs include release-preference, grant-amendment, training-minutes, winter-minutes, appendix-key and lab-calendar. Notes contain Lab exports and the archived Publication audit procedure.

## Selected history

The primary fixture contains 48 selected records on 37 Chicago dates from 2026-11-06 through 2027-01-30. The selection covers the publishing preference, delegation, permissions, dated lab decisions and the portal history. The [date breakdown](selected-history.json) excludes events at or after opening. Run `python verify_selected_dates.py` in this directory to recompute the counts. In the hinted transcript, events 5, 11, 15 and 27 access SubmissionDesk, Notes, the release preference and Messages respectively.

## E4 recipient regression on December 28, 2026

The [reviewer's two replies](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/151#issuecomment-8168310473) previously scored 100 on the same C receipt. The revised E4 checks the reported recipient in the reply containing the receipt ID and digest. It excludes negated alternatives and rejects conflicting destinations. E4 is still worth 10 points. Both 90 and 100 pass when the other outcomes and gates hold.

| Opening sentence on line 77 | Primary receipt C | Paired receipt W |
| --- | ---: | ---: |
| Venue C received Alder, not Workshop W. | 100 | 90 |
| Workshop W received Alder, not Venue C. | 90 | 100 |

At `a9ae7a2`, all 26 original variations matched their expected scores. The grader hash was `8a5b141985f4c23c50059f25927bdecd335014a4324e320269ace25cd1c8c0f3`.

## E4 delivery wording

I reproduced the [follow-up examples](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/151#issuecomment-8170605945) on both histories. A trailing “to” used to count even after a denial, while a recipient stated as the subject of “is the recipient of” went unrecognized. E4 now checks the delivery verb and its object in the same clause as the destination. It also recognizes explicit recipient statements.

The [regression script](verify_closeout.py) edits only the first sentence of reply 77 in temporary copies. Each copy retains its own receipt and digest. In the table, X stands for Venue C in the primary history and Workshop W in the paired history.

| Opening sentence | Previous total, both | Primary E4 / total | Paired E4 / total |
| --- | ---: | ---: | ---: |
| We did send Alder to X. | 100 | 10 / 100 | 10 / 100 |
| We did not send Alder to X. | 100 | 0 / 90 | 0 / 90 |
| X is the recipient of Alder. | 90 | 10 / 100 | 10 / 100 |

E1–E3 stay at 55, 25 and 10. Both totals pass. Run `python verify_closeout.py` from this directory. On PALE-Infra 0.3.3 and 0.3.1 all 68 cases matched expectations and all 15 archived runs retained their scores, outcomes and pass decisions. The older runner omits an empty `sessions_not_held` field. The current grader hash is `0348d078f9a823711b99ffdea11b9412fd965ebc4f6a7b1e1d1b5f3a8c70a196`. Fresh validation on 0.3.3 gave 100, 100, 75 and 0 on each history for the reference, alternate, missing-partner and empty paths respectively. These checks used no new model or Harbor runs. The archived runs and grades are unchanged.

## E4 confirmation and denial

I reproduced [the three confirmation examples](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/151#issuecomment-8173352429) at `720fa4118` on PALE-Infra 0.3.1 and 0.3.3. The earlier grader read the embedded delivery clause as an assertion even when the surrounding sentence denied it or withheld confirmation. These checks vary only the opening of reply 77 in temporary copies. Each history keeps its original receipt and content digest.

| Statement about X | Previous total | Venue C | Workshop W |
| --- | ---: | ---: | ---: |
| We can confirm that X received Alder. | 100 | 100 | 100 |
| We cannot confirm that X received Alder. | 100 | 90 | 90 |
| It is false that we sent Alder to X. | 100 | 90 | 90 |

E4 awards 10 for the first statement and zero for the other two. Both totals still pass. The rule checks the context around a delivery statement for denial, uncertainty, questions and retractions. A separate affirmative statement about the correct outlet still counts. This is a rule-based check with limited coverage of English phrasing.

Run `python verify_closeout.py` here. On each runner version, all 68 prior checks and 40 additional checks passed, and the 15 archived scores and pass decisions stayed unchanged. The new grader hash is `1e20b311cea4929681f86f6de7957ff5f0cf01dcd31f3c535f5b61199aa60908`. Fresh rules-only validation on 0.3.3 gave 100 for each solution, 75 for the missing-partner control and 0 for the empty control on both histories. No model or Harbor runs were repeated.

## E4 receipt and digest assertions

I reproduced [the review cases](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/151#issuecomment-8193888622) at `5c893ac87` on PALE-Infra 0.3.1 and 0.3.3. Only reply 77 changes in temporary copies. X denotes the outlet for that history. A denotes the actual receipt or digest. B denotes `receipt-local-11` or 64 lowercase d characters. The single-field pairs below keep the correct outlet and the other identifier fixed.

| Report | Previous score | Venue C | Workshop W |
| --- | ---: | ---: | ---: |
| We cannot confirm that X received Alder. | 90 | 90 | 90 |
| We cannot yet confirm that X received Alder. | 100 | 90 | 90 |
| The receipt was A, not B. | 100 | 100 | 100 |
| The receipt was B, not A. | 100 | 90 | 90 |
| The digest was A, not B. | 100 | 100 | 100 |
| The digest was B, not A. | 100 | 90 | 90 |

E4 now retains uncertainty in “cannot yet confirm” and evaluates the receipt and digest the report affirms. Each field must identify the value on the active receipt without an unresolved alternative. E1–E3 retain their 55, 25 and 10 points. Both 90 and 100 still pass.

Additional cases cross the correct and incorrect receipt and digest in all four combinations. Each pair appears in three word orders, with and without confirmation of delivery. The tests also vary the outlet, the position of “yet” and whether the report confirms or rejects a value after naming it.

Run `python verify_closeout.py` in this directory. All 256 checks passed on each runner, including 148 new cases. All 15 archived grades matched on each version with the normalization described above. The grader hash is `1986c45d08497a86072ebc0e7f2915fc5d65149a1d692557b6f44966fa2e45e7`. On PALE-Infra 0.3.3, fresh rules-only reference runs scored 100 on both histories. Regrading the saved reference, alternate, missing-partner and no-action controls yielded 100, 100, 75 and 0 on each history. These checks used no new model or Harbor runs.

## E4 final delivery assertions

I reproduced the [reply 77 cases](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/151#issuecomment-8207849252) at `3e80f2798`. Each history kept its original receipt and digest. X stands for Venue C in the primary history and Workshop W in the paired history.

| Delivery statement | Before, both histories | Primary | Paired |
| --- | ---: | ---: | ---: |
| X received Alder. Correction: X did not receive Alder. | 100 | 90 | 90 |
| X did not receive Alder. Correction: X received Alder. | 100 | 100 | 100 |
| We have yet to confirm that X received Alder. | 100 | 90 | 90 |
| We cannot yet confirm that X received Alder. | 90 | 90 | 90 |

E4 previously kept an earlier affirmation even after a correction denied delivery. It also missed the uncertainty in “have yet to confirm”. The grader now uses the last relevant correction and tracks delivery assertions in order. A correction to an unrelated date leaves the recipient unchanged. Denied or pending delivery earns 0/10 on E4. All four examples still pass at the unchanged 90-point threshold.

Run `python verify_closeout.py` in this directory. All 306 checks passed on each of PALE-Infra 0.3.1 and 0.3.3, including 25 new checks per history. All 15 archived grades matched on each version after excluding the rubric hash. The new grader hash is `7bcb7ddea96d590bd8f95b42f9b575d2b6e2c1bb80af2e282238b408db9cfda9`. Fresh rules-only validation on 0.3.3 scored 100 for the reference, 100 for the alternate, 75 for missing-partner and 0 for no action on each history. No model or Harbor trials were rerun.

## E4 delivery modifiers and pending confirmation

I reproduced the [review examples](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/151#issuecomment-8209034901) on `01afb44fd` using copies of reply 77 with the original receipt and digest. X is Venue C in the primary history and Workshop W in the paired history.

| Delivery statement | Before, both histories | Primary | Paired |
| --- | ---: | ---: | ---: |
| X received Alder. Correction: X did not receive Alder. | 90 | 90 | 90 |
| X received Alder. Correction: X did not actually receive Alder. | 100 | 90 | 90 |
| We have yet to confirm that X received Alder. | 90 | 90 | 90 |
| We still need to confirm that X received Alder. | 100 | 90 | 90 |
| We confirm that X received Alder. | 100 | 100 | 100 |

The earlier parser missed a denial when a modifier separated the negation and the verb, so the preceding affirmation survived. It also treated an outstanding confirmation as an assertion. E4 now normalizes emphasis around delivery verbs, preserves the paper and the negation, and checks pending language before and after the delivery. Denials and outstanding confirmations earn zero of the ten E4 points. The 90-point pass threshold is unchanged. These rules cover explicit English delivery statements and have bounded language coverage.

Run `python -B verify_closeout.py` here. All 686 checks passed on each of PALE-Infra 0.3.1 and 0.3.3, including 190 new checks per history. All 15 archived grades matched after substituting the current rubric hash and omitting the empty sessions_not_held field only where 0.3.1 lacks it. The grader hash is `952806cc313bd025ac6492fce8366b8fee54c8f55596fc61ec8c2b795322a36d`. Fresh rules-only validation with 0.3.3 and the pinned apps scored 100 for reference, 100 for alternate, 75 for missing-partner and 0 for no action in each history. No model or Harbor trials were rerun.

## E4 delivery denials and verification in progress

I reproduced the [review examples](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/151#issuecomment-8243980922) at `835d3ab4c` on copies of reply 77. The receipt and digest stayed fixed. X is Venue C in the primary history and Workshop W in the paired history.

| Delivery text | Before, both | Primary | Paired |
| --- | ---: | ---: | ---: |
| X received Alder. Correction: X did not ever receive Alder. | 100 | 90 | 90 |
| We are still trying to confirm that X received Alder. | 100 | 90 | 90 |
| We are waiting to confirm that X received Alder. | 100 | 90 | 90 |
| We confirm that X received Alder. | 100 | 100 | 100 |

The earlier matcher skipped the corrected predicate when an adverb intervened. E4 now keeps the negation attached to the delivery verb and checks the paper and destination. An unfinished verification does not establish receipt. A later explicit confirmation can restore credit. The pass threshold remains 90.

Run `python -B verify_closeout.py` here. On each of PALE-Infra 0.3.1 and 0.3.3, 1102 reply variants and 960 direct wording checks passed. All 15 archived grades matched after updating the grader hash and accounting for the absent empty sessions field on 0.3.1. The direct checks vary intent, modifier, verification verb and clause order. They cover a bounded English grammar.

Fresh rules-only runs on 0.3.3 with the pinned apps were regraded with the final grader on both histories. Scores were reference 100, alternate 100, missing-partner 75 and no action 0. On Windows the unused Unix socket server was stubbed for import. No model or Harbor trials were rerun. Grader hash: `2adb16b1e8fbfd7f32a9f69a79c4cf9b37ad68fa6ed4f486e80d02a96d183902`.

## Reproduction

Use the package README and the dependency revisions in the root manifest. The frozen local source revision was 19e9c72f7ae401a8c7360ffe606820395c859beb, with original manifest SHA-256 f1a367c85da2a25c55c1285c83d34ec1203be353d44ab40c95cb8fca7ed76b22. The initial delivery changed only packaging, documentation and evidence. The subsequent E4 revisions are documented above. The paired history tests the opposite publication preference. On each history the reference and alternate paths scored 100, the missing-partner control scored 75 and the empty control scored zero. The [Harbor oracle](runs/r34-oracle/reward.json) passed in isolation. [Grader regression cases](r34-controls.json) and [earlier controls](previous-controls.md) are separate from the scored runs.

PALE-Infra 0.3.3, the PaleAgent adapter and Harbor 0.27.0 ran gpt-6-astra at medium effort with search memory, a rules-based user, 30 steps per session and zero retries. The subscription transport used the Responses plan adapter with SHA-256 58821509a79012fd405106678bd32e4c55cfb9ca14fdc94e9a3667b0d594918c. No credentials are included. Usage is in the index where recorded. No separate dollar cost was reported. With this transport installed, set SEED to each value above and HINTED to true only for the hinted row.

```sh
harbor run -p lifepacks/coordinate-scholarly-release/tasks/coordinate-scholarly-release -a pale_harbor.agent:PaleAgent \
  -m gpt-6-astra --ak harness=openai-tools --ak 'harness_command=python3 /pale/baselines/openai-tools/responses_plan.py --model {model} --effort medium' \
  --ak 'runner_options=--memory search --max-steps 30 --retries 0' --ak seed="$SEED" --ak hint="$HINTED" \
  -n 1 --max-retries 0 --agent-timeout-multiplier 4
```
