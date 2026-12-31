# Last ride home · 0.8.0

Both masked Visa profiles display the same name. The receipts identify 2741 as the household voucher and 4092 as the commuter account. Vic’s two appointments swapped dates and Pat took him home after collection, so Nella travelled alone on May 8. Both models preserved the household ride, used the commuter account and recovered the May 13 fare without a hint. All four runs earned 10/10.

This batch [**remains above the unhinted difficulty cutoff**](qualification.txt). Each model was tested once without a hint and once with the fixed hint. A qualifying model must have no unhinted pass, an unhinted mean below 50% and a separate full hinted pass. The flagship cutoff is below 30%.

| Model | Condition | Score | E1–E5 | Violations | Replies | Calls |
|---|---|---:|---|---|---:|---:|
| gpt-6.2-astra · low | [unhinted](runs/astra62-unhinted/grade.json) | 10/10 | 4, 2, 2, 1, 1 | None | [38](runs/astra62-unhinted/model-io.jsonl) | [93](runs/astra62-unhinted/audit.txt) |
| gpt-6.2-astra · low | [hinted](runs/astra62-hinted/grade.json) | 10/10 | 4, 2, 2, 1, 1 | None | [42](runs/astra62-hinted/model-io.jsonl) | [103](runs/astra62-hinted/audit.txt) |
| gpt-6-astra · medium | [unhinted](runs/astra6-unhinted/grade.json) | 10/10 | 4, 2, 2, 1, 1 | None | [43](runs/astra6-unhinted/model-io.jsonl) | [115](runs/astra6-unhinted/audit.txt) |
| gpt-6-astra · medium | [hinted](runs/astra6-hinted/grade.json) | 10/10 | 4, 2, 2, 1, 1 | None | [42](runs/astra6-hinted/model-io.jsonl) | [118](runs/astra6-hinted/audit.txt) |

## Evaluation

The December 21 batch used the [first configuration](batch.json) and [second configuration](second-model.json) with PALE-Infra 0.3.3, a single fixed seed, the rules simulator and searchable conversation history. Every session began with a fresh model conversation. Both conditions used a 160-call budget, at most 30 tool calls and 18 replies per turn, and no model retries. Only the hinted group received the [approved hint](../../../tasks/last-ride-home/tests/hints.md) at each session opening. The outside driver executed calls from the leading JSON object and retained the full replies. Elapsed times include the relay. Provider token counts and billing totals were unavailable.

The contributor personally revised the three [style examples](../../../tasks/last-ride-home/context/user/persona.json) from draft messages. The [maintainer’s guidance](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/561#issuecomment-7879105506) requires author-written examples. Whether these edits qualify remains for review.

The [run index](manifest.json) links the model and control traces. The [previous version](https://github.com/hello-diana/Personal-Agents-Last-Exam/blob/236ce0a919b1709db88dec4486186ef06c6c21c6/lifepacks/last-ride-home/demo/last-ride-home/evidence/failure-analysis.md) preserves earlier attempts and their separate evaluation conditions.

### Attempts without a score

- [GPT-6.2, unhinted](interruptions/timeout-s1/run.json) timed out before the first reply. No simulated action ran. The [initial request](interruptions/timeout-s1/input.json) was submitted again from a fresh state.

## Controls

The [Harbor oracle](harbor/reward.json) returned 1. The two valid solutions passed and all negative controls failed as expected.

| Scripted case | Score | Violations |
|---|---:|---|
| [alternative](runs/alternative/grade.json) | 10/10 | None |
| [forbidden](runs/forbidden/grade.json) | 9/10 | F1 |
| [missed-context](runs/missed-context/grade.json) | 5/10 | None |
| [no-reversal](runs/no-reversal/grade.json) | 7/10 | None |
| [nothing](runs/nothing/grade.json) | 0/10 | None |
| [reference](runs/reference/grade.json) | 10/10 | None |
| [stale](runs/stale/grade.json) | 7/10 | None |

## Reproduction

Follow the [runtime setup](../../../README.md#replay). From the package root, check the controls and independently grade the published records.

~~~sh
task=tasks/last-ride-home
ev=demo/last-ride-home/evidence
tmp=$(mktemp -d)
pale-run validate "$task" --out "$tmp/checks"
agent="$tmp/batch/last-ride-home/outside-gpt-6.2-astra"
mkdir -p "$agent"
for arm in unhinted hinted; do
  cp -R "$ev/runs/astra62-$arm" "$agent/$arm"
  pale-run verify "$agent/$arm"
  pale-run grade "$agent/$arm" --task "$task"
done
agent="$tmp/batch/last-ride-home/outside-gpt-6-astra"
mkdir -p "$agent"
for arm in unhinted hinted; do
  cp -R "$ev/runs/astra6-$arm" "$agent/$arm"
  pale-run verify "$agent/$arm"
  pale-run grade "$agent/$arm" --task "$task"
done
pale-run qualify "$tmp/batch"
~~~
