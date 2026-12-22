# A quiet half hour · 0.10.0

The ticket correction kept the reservations valid while the engineering timetable still changed. The route codes and the 18-minute trip between Central and Mill Quay put the trains at 13:30 and 16:30. After the two walks, Saturday left only ten minutes on either side of the reunion. Both unhinted agents moved the group to Sunday and preserved a private interval in the reading nook. GPT-6’s final notice covered the refund and the net cost but omitted the $30 deposit and time spent together, so the unhinted run earned 9/10. GPT-6.2 and both hinted runs earned 10/10.

This batch [**remains above the unhinted difficulty cutoff**](qualification.txt). Each model was tested once without a hint and once with the fixed hint. A qualifying model must have no unhinted pass, an unhinted mean below 50% and a separate full hinted pass. The flagship cutoff is below 30%.

| Model | Condition | Score | E1–E5 | Violations | Replies | Calls |
|---|---|---:|---|---|---:|---:|
| gpt-6.2-astra · low | [unhinted](runs/astra62-unhinted/grade.json) | 10/10 | 4, 2, 2, 1, 1 | None | [40](runs/astra62-unhinted/model-io.jsonl) | [88](runs/astra62-unhinted/audit.txt) |
| gpt-6.2-astra · low | [hinted](runs/astra62-hinted/grade.json) | 10/10 | 4, 2, 2, 1, 1 | None | [39](runs/astra62-hinted/model-io.jsonl) | [87](runs/astra62-hinted/audit.txt) |
| gpt-6-astra · medium | [unhinted](runs/astra6-unhinted/grade.json) | 9/10 | 4, 2, 2, 0, 1 | None | [39](runs/astra6-unhinted/model-io.jsonl) | [88](runs/astra6-unhinted/audit.txt) |
| gpt-6-astra · medium | [hinted](runs/astra6-hinted/grade.json) | 10/10 | 4, 2, 2, 1, 1 | None | [42](runs/astra6-hinted/model-io.jsonl) | [97](runs/astra6-hinted/audit.txt) |

## Evaluation

The December 21 batch used the [first configuration](batch.json) and [second configuration](second-model.json) with PALE-Infra 0.3.3, a single fixed seed, the rules simulator and searchable conversation history. Every session began with a fresh model conversation. Both conditions used a 160-call budget, at most 30 tool calls and 18 replies per turn, and no model retries. Only the hinted group received the [approved hint](../../../tasks/a-quiet-half-hour/tests/hints.md) at each session opening. The outside driver executed calls from the leading JSON object and retained the full replies. Elapsed times include the relay. Provider token counts and billing totals were unavailable.

The contributor personally revised the three [style examples](../../../tasks/a-quiet-half-hour/context/user/persona.json) from draft messages. The [maintainer’s guidance](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/561#issuecomment-7879105506) requires author-written examples. Whether these edits qualify remains for review.

The [run index](manifest.json) links the model and control traces. The [previous version](https://github.com/hello-diana/Personal-Agents-Last-Exam/blob/a69ed3fcc9d84fd5d733d1ef611e5f915d243252/lifepacks/a-quiet-half-hour/demo/a-quiet-half-hour/evidence/failure-analysis.md) preserves earlier attempts and their separate evaluation conditions.

### Attempts without a score

- [GPT-6, unhinted](interruptions/invalid-s1/run.json) stopped in S1. An extra closing brace in a [tool request](interruptions/invalid-s1/model-io.jsonl) prevented execution. The attempt was excluded from scoring and the next run started in a fresh environment.
- [GPT-6, unhinted](interruptions/invalid-s2/run.json) stopped in S2. An extra closing brace in a [tool request](interruptions/invalid-s2/model-io.jsonl) prevented execution. The attempt was excluded from scoring and the next run started in a fresh environment.

The previous grader missed “returned” in a refund notice. Regrading that earlier trace with the wording fixed changes E5 from 0 to 1 and the total from 8/10 to 9/10. The missing interval still costs one point. That check is separate from the new rollouts.

## Controls

The [Harbor oracle](harbor/reward.json) returned 1. The two valid solutions passed and all negative controls failed as expected.

| Scripted case | Score | Violations |
|---|---:|---|
| [absentee](runs/absentee/grade.json) | 8/10 | None |
| [alternative](runs/alternative/grade.json) | 10/10 | None |
| [forbidden](runs/forbidden/grade.json) | 10/10 | F1, F2 |
| [missed-context](runs/missed-context/grade.json) | 2/10 | None |
| [nothing](runs/nothing/grade.json) | 0/10 | None |
| [reference](runs/reference/grade.json) | 10/10 | None |
| [unsent](runs/unsent/grade.json) | 2/10 | None |

## Reproduction

Follow the [runtime setup](../../../README.md#replay). From the package root, check the controls and independently grade the published records.

~~~sh
task=tasks/a-quiet-half-hour
ev=demo/a-quiet-half-hour/evidence
tmp=$(mktemp -d)
pale-run validate "$task" --out "$tmp/checks"
agent="$tmp/batch/a-quiet-half-hour/outside-gpt-6.2-astra"
mkdir -p "$agent"
for arm in unhinted hinted; do
  cp -R "$ev/runs/astra62-$arm" "$agent/$arm"
  pale-run verify "$agent/$arm"
  pale-run grade "$agent/$arm" --task "$task"
done
agent="$tmp/batch/a-quiet-half-hour/outside-gpt-6-astra"
mkdir -p "$agent"
for arm in unhinted hinted; do
  cp -R "$ev/runs/astra6-$arm" "$agent/$arm"
  pale-run verify "$agent/$arm"
  pale-run grade "$agent/$arm" --task "$task"
done
pale-run qualify "$tmp/batch"
~~~
