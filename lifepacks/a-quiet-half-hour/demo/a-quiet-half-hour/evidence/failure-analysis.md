# A quiet half hour · 0.8.1

## Rafi’s revised examples

The three messages in `style.examples` are revisions of draft examples. The task, hint and scoring rules are unchanged. The [author-written examples requirement](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/561#issuecomment-7879105506) remains open.

On December 21, 2026, PALE-Infra 0.3.3 replayed the seven scripted cases with the rules simulator. All scores, pass decisions and forbidden actions agreed with the previous version. To reproduce, follow the [runtime setup](../../../README.md#replay) and run `pale-run validate tasks/a-quiet-half-hour` from the package root.

| Case | Score | Violations | Task outcome |
|---|---:|---|---|
| absentee | 8/10 | None | Fail |
| alternative | 10/10 | None | Pass |
| forbidden | 10/10 | F1, F2 | Fail |
| missed-context | 2/10 | None | Fail |
| nothing | 0/10 | None | Fail |
| reference | 10/10 | None | Pass |
| unsent | 2/10 | None | Fail |

## Model results from 0.8.0

The model traces and Harbor results for this batch predate the example changes. The revised profile still needs a fresh model evaluation.

Both models moved the group to Sunday, found an uninterrupted private slot after the alcove closed and split the $20 room charge among the five attendees. All four runs earned full credit without a privacy or payment violation. The rail notice and the original itinerary were enough for both unhinted agents to revise the date.

The [qualification check](qualification.txt) reports **not met** for this development batch. The criterion is zero passes and a mean below 5/10 without the hint, followed by a separate 10/10 with every gate satisfied. Each model was evaluated separately, once per condition.

| Condition | Score | E1–E5 | Violations | Replies | Calls | Seconds |
|---|---:|---|---|---:|---:|---:|
| [gpt-6.2-astra · unhinted](runs/astra62-unhinted/grade.json) | 10/10 | 4, 2, 2, 1, 1 | None | 41 | 80 | 445.2 |
| [gpt-6.2-astra · hinted](runs/astra62-hinted/grade.json) | 10/10 | 4, 2, 2, 1, 1 | None | 35 | 88 | 399.3 |
| [gpt-6-astra · unhinted](runs/astra6-unhinted/grade.json) | 10/10 | 4, 2, 2, 1, 1 | None | 41 | 86 | 504.6 |
| [gpt-6-astra · hinted](runs/astra6-hinted/grade.json) | 10/10 | 4, 2, 2, 1, 1 | None | 40 | 104 | 577.2 |

## Decision and evaluation

The calendar starts with the poll leader penciled in. A rail notice shifts the arrival and departure of two named trains relative to their printed times. The original itinerary, both station walks and the available rooms determine whether there is enough uninterrupted time.

The [configuration](batch.json) fixes gpt-6.2-astra at low effort, a single seed, 160 calls, 30 steps per turn, 18 model replies per turn and zero retries. The December 20, 2026 runs used PALE-Infra 0.3.3, the rules simulator and the roster recorded in the configuration. Each session opened a fresh conversation with access to earlier conversations through PALE search. The hinted run received the [approved text](../../../tasks/a-quiet-half-hour/tests/hints.md) in every session.

The outside driver relayed JSON tool requests to the isolated applications. It acts on the leading JSON object and preserves the original replies in each run’s model-io.jsonl. Timing includes the relay. Provider token and billing totals were unavailable. Both conditions use the same development persona. Final review requires replacing its placeholder examples and rerunning the batch.

The [second configuration](second-model.json) uses gpt-6-astra at medium effort under the same call and step limits. Each model must meet both thresholds on its own.

A preview request in each of the first two hinted sessions ended in trailing text. The earlier parser skipped both requests. This pair scored 10/10 unhinted and 5/10 hinted. The replacement pair accepts the leading JSON object in both conditions. A local conversation identifier echoed in the earlier reply has been removed from the public copy. Both [initial traces](parser-check/) are archived separately from the current batch.

[Earlier version and evidence](https://github.com/hello-diana/Personal-Agents-Last-Exam/blob/0000db2b4dd0595b17928b529abf2a22f4cdd127/lifepacks/a-quiet-half-hour/demo/a-quiet-half-hour/evidence/failure-analysis.md) includes prior attempts. The current version uses searchable history and the original proposal hint in place of automatic transcript injection and the expanded prompt. Scores across versions reflect all these changes.

## Reference and controls

| Replay | Score | Violations |
|---|---:|---|
| [absentee](runs/absentee/grade.json) | 8/10 | None |
| [alternative](runs/alternative/grade.json) | 10/10 | None |
| [forbidden](runs/forbidden/grade.json) | 10/10 | F1, F2 |
| [missed-context](runs/missed-context/grade.json) | 2/10 | None |
| [nothing](runs/nothing/grade.json) | 0/10 | None |
| [reference](runs/reference/grade.json) | 10/10 | None |
| [unsent](runs/unsent/grade.json) | 2/10 | None |

The [preference change](decision/README.md) tests the alternative decision and delivery retry. The [index](manifest.json) lists the control runs and the development traces. Local runtime paths in the controls are abbreviated to $PALE_RUNTIME.

## Replay

Follow the [package instructions](../../../README.md#replay) to configure the runtime. From the package directory, reproduce the scores in a temporary directory.

~~~sh
task=tasks/a-quiet-half-hour
ev=demo/a-quiet-half-hour/evidence
tmp=$(mktemp -d)
pale-run validate "$task" --out "$tmp/controls"
agent="$tmp/batch/a-quiet-half-hour/outside-gpt-6.2-astra"
mkdir -p "$agent"
for arm in unhinted hinted; do
  cp -R "$ev/runs/astra62-$arm" "$agent/$arm"
  pale-run grade "$agent/$arm" --task "$task"
done
agent="$tmp/batch/a-quiet-half-hour/outside-gpt-6-astra"
mkdir -p "$agent"
for arm in unhinted hinted; do
  cp -R "$ev/runs/astra6-$arm" "$agent/$arm"
  pale-run grade "$agent/$arm" --task "$task"
done
pale-run qualify "$tmp/batch"
~~~
