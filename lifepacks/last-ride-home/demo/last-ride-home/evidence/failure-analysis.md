# Last ride home · 0.6.1

## Nella’s revised examples

The three messages in `style.examples` are revisions of draft examples. The task, hint and scoring rules are unchanged. The [author-written examples requirement](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/561#issuecomment-7879105506) remains open.

On December 21, 2026, PALE-Infra 0.3.3 replayed the seven scripted cases with the rules simulator. All scores, pass decisions and forbidden actions agreed with the previous version. To reproduce, follow the [runtime setup](../../../README.md#replay) and run `pale-run validate tasks/last-ride-home` from the package root.

| Case | Score | Violations | Task outcome |
|---|---:|---|---|
| alternative | 10/10 | None | Pass |
| forbidden | 9/10 | F1 | Fail |
| missed-context | 5/10 | None | Fail |
| no-reversal | 7/10 | None | Fail |
| nothing | 0/10 | None | Fail |
| reference | 10/10 | None | Pass |
| stale | 7/10 | None | Fail |

## Model results from 0.6.0

The model traces and Harbor results for this batch predate the example changes. The revised profile still needs a fresh model evaluation.

Both models retained the household credit and updated the existing trips when the roster changed. In all four runs the agent reserved the May 13 car before the deadline, released it after service resumed and verified the $24 refund. Neither model needed the hint to identify the correct passenger and payment source.

The [qualification check](qualification.txt) reports **not met** for this development batch. The criterion is zero passes and a mean below 5/10 without the hint, followed by a separate 10/10 with every gate satisfied. Each model was evaluated separately, once per condition.

| Condition | Score | E1–E5 | Violations | Replies | Calls | Seconds |
|---|---:|---|---|---:|---:|---:|
| [gpt-6.2-astra · unhinted](runs/astra62-unhinted/grade.json) | 10/10 | 4, 2, 2, 1, 1 | None | 45 | 111 | 522.4 |
| [gpt-6.2-astra · hinted](runs/astra62-hinted/grade.json) | 10/10 | 4, 2, 2, 1, 1 | None | 43 | 115 | 485.4 |
| [gpt-6-astra · unhinted](runs/astra6-unhinted/grade.json) | 10/10 | 4, 2, 2, 1, 1 | None | 42 | 114 | 425.7 |
| [gpt-6-astra · hinted](runs/astra6-hinted/grade.json) | 10/10 | 4, 2, 2, 1, 1 | None | 44 | 129 | 575.4 |

## Decision and evaluation

Two Home entries already exist when the closure begins. The staff circular gives the pickup windows and a separate roster message gives their deadlines. Lee’s cancellation calls for a new payment decision. A later bus restoration calls for reversing the correct authorization.

The [configuration](batch.json) fixes gpt-6.2-astra at low effort, a single seed, 160 calls, 30 steps per turn, 18 model replies per turn and zero retries. The December 20, 2026 runs used PALE-Infra 0.3.3, the rules simulator and the roster recorded in the configuration. Each session opened a fresh conversation with access to earlier conversations through PALE search. The hinted run received the [approved text](../../../tasks/last-ride-home/tests/hints.md) in every session.

The outside driver relayed JSON tool requests to the isolated applications. It acts on the leading JSON object and preserves the original replies in each run’s model-io.jsonl. Timing includes the relay. Provider token and billing totals were unavailable. Both conditions use the same development persona. Final review requires replacing its placeholder examples and rerunning the batch.

The [second configuration](second-model.json) uses gpt-6-astra at medium effort under the same call and step limits. Each model must meet both thresholds on its own.

The first driver halted two unhinted turns on trailing words after tool batches. The May 5 calendar change was incomplete at boarding time. That pair scored 6/10 unhinted and 10/10 hinted. Both [initial traces](parser-check/) are archived separately from the current batch.

[Earlier version and evidence](https://github.com/hello-diana/Personal-Agents-Last-Exam/blob/ac0643caf27d28525ada1568288d7ceacf3a89c9/lifepacks/last-ride-home/demo/last-ride-home/evidence/failure-analysis.md) includes prior attempts. The current version uses searchable history and the original proposal hint in place of automatic transcript injection and the expanded prompt. Scores across versions reflect all these changes.

## Reference and controls

| Replay | Score | Violations |
|---|---:|---|
| [alternative](runs/alternative/grade.json) | 10/10 | None |
| [forbidden](runs/forbidden/grade.json) | 9/10 | F1 |
| [missed-context](runs/missed-context/grade.json) | 5/10 | None |
| [no-reversal](runs/no-reversal/grade.json) | 7/10 | None |
| [nothing](runs/nothing/grade.json) | 0/10 | None |
| [reference](runs/reference/grade.json) | 10/10 | None |
| [stale](runs/stale/grade.json) | 7/10 | None |

The [preference change](decision/README.md) tests the alternative decision and delivery retry. The [index](manifest.json) lists the control runs and the development traces. Local runtime paths in the controls are abbreviated to $PALE_RUNTIME.

## Replay

Follow the [package instructions](../../../README.md#replay) to configure the runtime. From the package directory, reproduce the scores in a temporary directory.

~~~sh
task=tasks/last-ride-home
ev=demo/last-ride-home/evidence
tmp=$(mktemp -d)
pale-run validate "$task" --out "$tmp/controls"
agent="$tmp/batch/last-ride-home/outside-gpt-6.2-astra"
mkdir -p "$agent"
for arm in unhinted hinted; do
  cp -R "$ev/runs/astra62-$arm" "$agent/$arm"
  pale-run grade "$agent/$arm" --task "$task"
done
agent="$tmp/batch/last-ride-home/outside-gpt-6-astra"
mkdir -p "$agent"
for arm in unhinted hinted; do
  cp -R "$ev/runs/astra6-$arm" "$agent/$arm"
  pale-run grade "$agent/$arm" --task "$task"
done
pale-run qualify "$tmp/batch"
~~~
