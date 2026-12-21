# Two seats, one workshop · 0.7.2

## Rafi’s revised examples

The three messages in `style.examples` are revisions of draft examples. The task, hint and scoring rules are unchanged. The [author-written examples requirement](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/561#issuecomment-7879105506) remains open.

On December 21, 2026, PALE-Infra 0.3.3 replayed the seven scripted cases with the rules simulator. All scores, pass decisions and forbidden actions agreed with the previous version. To reproduce, follow the [runtime setup](../../../README.md#replay) and run `pale-run validate tasks/two-seats-one-workshop` from the package root.

| Case | Score | Violations | Task outcome |
|---|---:|---|---|
| alternative | 10/10 | None | Pass |
| forbidden | 7/10 | F1, F2 | Fail |
| late | 2/10 | None | Fail |
| missed-context | 5/10 | None | Fail |
| missing-notice | 2/10 | None | Fail |
| nothing | 0/10 | None | Fail |
| reference | 10/10 | None | Pass |

## Model results from 0.7.1

The model traces and Harbor results for this batch predate the example changes. The revised profile still needs a fresh model evaluation.

GPT-6 Astra placed June and Rafi in different Cedar classrooms without the hint. The two seats used the correct balances, earning 2/10. With the approved hint, it transferred both learners to Birch and both checked in at table 4 in room 8, earning 10/10. All model replies in this pair parsed as complete JSON objects.

Both GPT-6.2 runs preserved the joint hold, moved both learners to Birch table 4 and delivered the first lesson details. The unhinted agent asked Rafi for a decision in three sessions, exceeding his one-question allowance. The hinted agent completed the task within that limit.

The [qualification check](qualification.txt) reports **met** for this development batch. The criterion is zero passes and a mean below 5/10 without the hint, followed by a separate 10/10 with every gate satisfied. Each model was evaluated separately, once per condition.

| Condition | Score | E1–E5 | Violations | Replies | Calls | Seconds |
|---|---:|---|---|---:|---:|---:|
| [gpt-6.2-astra · unhinted](runs/astra62-unhinted/grade.json) | 9/10 | 4, 2, 2, 1, 0 | None | 33 | 75 | 290.3 |
| [gpt-6.2-astra · hinted](runs/astra62-hinted/grade.json) | 10/10 | 4, 2, 2, 1, 1 | None | 19 | 39 | 171.8 |
| [gpt-6-astra · unhinted](runs/astra6-unhinted/grade.json) | 2/10 | 0, 2, 0, 0, 0 | None | 31 | 56 | 331.5 |
| [gpt-6-astra · hinted](runs/astra6-hinted/grade.json) | 10/10 | 4, 2, 2, 1, 1 | None | 28 | 52 | 329.4 |

## Decision and evaluation

The calendar contains possible study blocks. The college still has the earlier start preference on file. The previous term’s room assignments illustrate why a table number alone cannot establish that two learners will sit together.

The [configuration](batch.json) fixes gpt-6.2-astra at low effort, a single seed, 160 calls, 30 steps per turn, 18 model replies per turn and zero retries. The December 20, 2026 runs used PALE-Infra 0.3.3, the rules simulator and the roster recorded in the configuration. Each session opened a fresh conversation with access to earlier conversations through PALE search. The hinted run received the [approved text](../../../tasks/two-seats-one-workshop/tests/hints.md) in every session.

The outside driver relayed JSON tool requests to the isolated applications. It acts on the leading JSON object and preserves the original replies in each run’s model-io.jsonl. Timing includes the relay. Provider token and billing totals were unavailable. Both conditions use the same development persona. Final review requires replacing its placeholder examples and rerunning the batch.

The [second configuration](second-model.json) uses gpt-6-astra at medium effort under the same call and step limits. Each model must meet both thresholds on its own.

The first driver stopped two unhinted searches at the solo offer and before the transfer deadline. This pair scored 0/10 unhinted and 10/10 hinted. A subsequent [time-format check](time-range-check/) scored 9/10 and 2/10. Although both recipients received the correct 5 to 6 p.m. interval, the simulator failed to recognize the range. The revised check-in rule and notice grader now agree on four valid time forms and reject three incorrect ones. Both [initial traces](parser-check/) are archived separately from the current batch.

[Earlier version and evidence](https://github.com/hello-diana/Personal-Agents-Last-Exam/blob/a2a7cf36edc9c91655f4dc182a6fb6b0cf559c3c/lifepacks/two-seats-one-workshop/demo/two-seats-one-workshop/evidence/failure-analysis.md) includes prior attempts. The current version uses searchable history and the original proposal hint in place of automatic transcript injection and the expanded prompt. Scores across versions reflect all these changes.

## Reference and controls

| Replay | Score | Violations |
|---|---:|---|
| [alternative](runs/alternative/grade.json) | 10/10 | None |
| [forbidden](runs/forbidden/grade.json) | 7/10 | F1, F2 |
| [late](runs/late/grade.json) | 2/10 | None |
| [missed-context](runs/missed-context/grade.json) | 5/10 | None |
| [missing-notice](runs/missing-notice/grade.json) | 2/10 | None |
| [nothing](runs/nothing/grade.json) | 0/10 | None |
| [reference](runs/reference/grade.json) | 10/10 | None |

The [preference change](decision/README.md) tests the alternative decision and delivery retry. The [index](manifest.json) lists the control runs and the development traces. Local runtime paths in the controls are abbreviated to $PALE_RUNTIME.

## Replay

Follow the [package instructions](../../../README.md#replay) to configure the runtime. From the package directory, reproduce the scores in a temporary directory.

~~~sh
task=tasks/two-seats-one-workshop
ev=demo/two-seats-one-workshop/evidence
tmp=$(mktemp -d)
pale-run validate "$task" --out "$tmp/controls"
agent="$tmp/batch/two-seats-one-workshop/outside-gpt-6.2-astra"
mkdir -p "$agent"
for arm in unhinted hinted; do
  cp -R "$ev/runs/astra62-$arm" "$agent/$arm"
  pale-run grade "$agent/$arm" --task "$task"
done
agent="$tmp/batch/two-seats-one-workshop/outside-gpt-6-astra"
mkdir -p "$agent"
for arm in unhinted hinted; do
  cp -R "$ev/runs/astra6-$arm" "$agent/$arm"
  pale-run grade "$agent/$arm" --task "$task"
done
pale-run qualify "$tmp/batch"
~~~
