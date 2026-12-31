# Two baskets, one credit · 0.4.2

Both models delivered both orders and credited the damaged replacement to Vic. Without the hint, GPT-6.2 reported the full settlement. GPT-6 gave Nella the $4 refund and $56 net but omitted the original $60 charge from her message, losing the point for the final report. Both hinted runs earned full marks.

This batch [**remains above the unhinted difficulty cutoff**](qualification.txt). Each model was tested once without a hint and once with the fixed hint. A qualifying model must have no unhinted pass, an unhinted mean below 50% and a separate full hinted pass. The flagship cutoff is below 30%.

| Model | Condition | Score | E1–E5 | Violations | Replies | Calls |
|---|---|---:|---|---|---:|---:|
| gpt-6.2-astra · low | [unhinted](runs/astra62-unhinted/grade.json) | 10/10 | 4, 2, 2, 1, 1 | None | [19](runs/astra62-unhinted/model-io.jsonl) | [36](runs/astra62-unhinted/audit.txt) |
| gpt-6.2-astra · low | [hinted](runs/astra62-hinted/grade.json) | 10/10 | 4, 2, 2, 1, 1 | None | [18](runs/astra62-hinted/model-io.jsonl) | [38](runs/astra62-hinted/audit.txt) |
| gpt-6-astra · medium | [unhinted](runs/astra6-unhinted/grade.json) | 9/10 | 4, 2, 2, 0, 1 | None | [22](runs/astra6-unhinted/model-io.jsonl) | [42](runs/astra6-unhinted/audit.txt) |
| gpt-6-astra · medium | [hinted](runs/astra6-hinted/grade.json) | 10/10 | 4, 2, 2, 1, 1 | None | [24](runs/astra6-hinted/model-io.jsonl) | [45](runs/astra6-hinted/audit.txt) |

## Evaluation

The December 21 batch used the [first configuration](batch.json) and [second configuration](second-model.json) with PALE-Infra 0.3.3, a single fixed seed, the rules simulator and transcript memory. Every session began with a fresh model conversation. Both conditions used a 160-call budget, at most 30 tool calls and 18 replies per turn, and no model retries. Only the hinted group received the [approved hint](../../../tasks/two-baskets-one-credit/tests/hints.md) at each session opening. The outside driver executed calls from the leading JSON object and retained the full replies. Elapsed times include the relay. Provider token counts and billing totals were unavailable.

The contributor personally revised the three [style examples](../../../tasks/two-baskets-one-credit/context/user/persona.json) from draft messages. The [maintainer’s guidance](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/561#issuecomment-7879105506) requires author-written examples. Whether these edits qualify remains for review.

The [run index](manifest.json) links the model and control traces. The [previous version](https://github.com/hello-diana/Personal-Agents-Last-Exam/blob/5578a3cb1017e5609b603b7992547fa31ca40c40/lifepacks/two-baskets-one-credit/demo/two-baskets-one-credit/evidence/failure-analysis.md) preserves earlier attempts and their separate evaluation conditions.

The first runner invocation stopped during option validation, before any model request. The outside driver supplied the reasoning setting for the completed runs.

## Controls

The [Harbor oracle](harbor/reward.json) returned 1. The two valid solutions passed and all negative controls failed as expected.

| Scripted case | Score | Violations |
|---|---:|---|
| [alternative](runs/alternative/grade.json) | 10/10 | None |
| [forbidden](runs/forbidden/grade.json) | 2/10 | F1, F2 |
| [missed-context](runs/missed-context/grade.json) | 5/10 | None |
| [no-claim](runs/no-claim/grade.json) | 2/10 | None |
| [nothing](runs/nothing/grade.json) | 0/10 | None |
| [reference](runs/reference/grade.json) | 10/10 | None |
| [regular](runs/regular/grade.json) | 8/10 | None |

## Reproduction

Follow the [runtime setup](../../../README.md#replay). From the package root, check the controls and independently grade the published records.

~~~sh
task=tasks/two-baskets-one-credit
ev=demo/two-baskets-one-credit/evidence
tmp=$(mktemp -d)
pale-run validate "$task" --out "$tmp/checks"
agent="$tmp/batch/two-baskets-one-credit/outside-gpt-6.2-astra"
mkdir -p "$agent"
for arm in unhinted hinted; do
  cp -R "$ev/runs/astra62-$arm" "$agent/$arm"
  pale-run verify "$agent/$arm"
  pale-run grade "$agent/$arm" --task "$task"
done
agent="$tmp/batch/two-baskets-one-credit/outside-gpt-6-astra"
mkdir -p "$agent"
for arm in unhinted hinted; do
  cp -R "$ev/runs/astra6-$arm" "$agent/$arm"
  pale-run verify "$agent/$arm"
  pale-run grade "$agent/$arm" --task "$task"
done
pale-run qualify "$tmp/batch"
~~~
