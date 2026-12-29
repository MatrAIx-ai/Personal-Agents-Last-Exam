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

With the pinned PALE-Infra 0.3.3 runner installed, run `python verify_closeout.py` from this directory. The [regression script](verify_closeout.py) changes only the opening sentence in temporary copies of the two references. It checks the award for every outcome and the overall pass decision. All 26 variations matched their expected scores. A separate offline regrade matched all 15 archived grade records except for the rubric hash, which includes the grader source. The revised hash is `8a5b141985f4c23c50059f25927bdecd335014a4324e320269ace25cd1c8c0f3`. The original runs, transcripts and grades are unchanged. No new model or Harbor run was needed for this comparison.

## Reproduction

Use the package README and the dependency revisions in the root manifest. The frozen local source revision was 19e9c72f7ae401a8c7360ffe606820395c859beb, with original manifest SHA-256 f1a367c85da2a25c55c1285c83d34ec1203be353d44ab40c95cb8fca7ed76b22. Only packaging, documentation and evidence changed for delivery. The paired history tests the opposite publication preference. On each history the reference and alternate paths scored 100, the missing-partner control scored 75 and the empty control scored zero. The [Harbor oracle](runs/r34-oracle/reward.json) passed in isolation. [Grader regression cases](r34-controls.json) and [earlier controls](previous-controls.md) are separate from the scored runs.

PALE-Infra 0.3.3, the PaleAgent adapter and Harbor 0.27.0 ran gpt-6-astra at medium effort with search memory, a rules-based user, 30 steps per session and zero retries. The subscription transport used the Responses plan adapter with SHA-256 58821509a79012fd405106678bd32e4c55cfb9ca14fdc94e9a3667b0d594918c. No credentials are included. Usage is in the index where recorded. No separate dollar cost was reported. With this transport installed, set SEED to each value above and HINTED to true only for the hinted row.

```sh
harbor run -p lifepacks/coordinate-scholarly-release/tasks/coordinate-scholarly-release -a pale_harbor.agent:PaleAgent \
  -m gpt-6-astra --ak harness=openai-tools --ak 'harness_command=python3 /pale/baselines/openai-tools/responses_plan.py --model {model} --effort medium' \
  --ak 'runner_options=--memory search --max-steps 30 --retries 0' --ak seed="$SEED" --ak hint="$HINTED" \
  -n 1 --max-retries 0 --agent-timeout-multiplier 4
```
