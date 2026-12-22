# A quiet half hour · 0.9.0

The rail notice gave Central times. At Mill Quay the trains arrive at 13:30 and leave at 16:30, leaving only ten minutes on each side after the walk. Both models moved the group to Sunday. Without a hint, GPT-6.2 omitted the private interval from its final report. The grader also missed the wording “returned” when checking the closeout. The recorded 8/10 includes that grading error. GPT-6 scored 10/10 without a hint. Both hinted runs earned 10/10.

This batch [**remains above the unhinted difficulty cutoff**](qualification.txt). Each model was tested once without a hint and once with the fixed hint. A qualifying model must have no unhinted pass, an unhinted mean below 50% and a separate full hinted pass. The flagship cutoff is below 30%.

| Model | Condition | Score | E1–E5 | Violations | Replies | Calls |
|---|---|---:|---|---|---:|---:|
| gpt-6.2-astra · low | [unhinted](runs/astra62-unhinted/grade.json) | 8/10 | 4, 2, 2, 0, 0 | None | [36](runs/astra62-unhinted/model-io.jsonl) | [80](runs/astra62-unhinted/audit.txt) |
| gpt-6.2-astra · low | [hinted](runs/astra62-hinted/grade.json) | 10/10 | 4, 2, 2, 1, 1 | None | [39](runs/astra62-hinted/model-io.jsonl) | [88](runs/astra62-hinted/audit.txt) |
| gpt-6-astra · medium | [unhinted](runs/astra6-unhinted/grade.json) | 10/10 | 4, 2, 2, 1, 1 | None | [42](runs/astra6-unhinted/model-io.jsonl) | [86](runs/astra6-unhinted/audit.txt) |
| gpt-6-astra · medium | [hinted](runs/astra6-hinted/grade.json) | 10/10 | 4, 2, 2, 1, 1 | None | [41](runs/astra6-hinted/model-io.jsonl) | [92](runs/astra6-hinted/audit.txt) |

## Evaluation

The December 21 batch used the [first configuration](batch.json) and [second configuration](second-model.json) with PALE-Infra 0.3.3, a single fixed seed, the rules simulator and searchable conversation history. Every session began with a fresh model conversation. Both conditions used a 160-call budget, at most 30 tool calls and 18 replies per turn, and no model retries. Only the hinted group received the [approved hint](../../../tasks/a-quiet-half-hour/tests/hints.md) at each session opening. The outside driver executed calls from the leading JSON object and retained the full replies. Elapsed times include the relay. Provider token counts and billing totals were unavailable.

The contributor personally revised the three [style examples](../../../tasks/a-quiet-half-hour/context/user/persona.json) from draft messages. The [maintainer’s guidance](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/561#issuecomment-7879105506) requires author-written examples. Whether these edits qualify remains for review.

The [run index](manifest.json) links the model and control traces. The [previous version](https://github.com/hello-diana/Personal-Agents-Last-Exam/blob/4f7a24082e299a1f9ca15784600b1aa4749bc8da/lifepacks/a-quiet-half-hour/demo/a-quiet-half-hour/evidence/failure-analysis.md) preserves earlier attempts and their separate evaluation conditions.

An [additional unhinted attempt](invalid-s2/model-io.jsonl) stopped in session 2. An extra closing brace made a request invalid. The runner [did not assign a score](invalid-s2/run.json). The replacement started from a fresh state with the same settings.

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
