# Two seats, one workshop

## 0.7.3 check-in controls

The S5 event and the independent E3 check now agree on all 21 [notification cases](notice-regression.json). Four of the original six invalid messages previously passed both checks. They now fail, while all three original valid forms still pass. The closeout checks accept an accurate joint report and reject an attendance denial or a remaining debt.

For the component checks, start from the archived hinted S4 snapshots. Substitute each case’s assistant text for Rafi in both the S4 chat and the verifier’s S4 recipient view. For the June variants, change her delivery to 17:05 EDT on April 21, a different thread, a retracted message or a retracted copy followed by a valid delivery, respectively. In the calendar variant, cancel the Birch event alone. Invoke the S5 world and E3 separately. Compare the actual attendee names and E3 value with the expected fields. E4 uses the original S5 state with each replacement report.

Reference and alternative earn 10/10, the forbidden path earns 7 with F1 and F2, late and missing notice each earn 2, missed context earns 5 and doing nothing earns 0. The Harbor oracle earned 10/10 with PALE-Infra 0.3.3 and the declared ParleyHouse fork plus the package registry. This runtime differs from the default PALE-Infra runtime lock. The fork supplies the prototype while the upstream App is under review.

## Archived model batch for 0.7.2

Without the hint, GPT-6 accepted the single Pine offer, then confirmed two Cedar seats at tables in separate rooms. Applying both tuition balances earned 2/10. With the hint, the agent declined Pine, kept the pair together and moved both learners to Birch. Both checked in at table 4 in room 8. That run earned 10/10.

The [archived 0.7.2 batch](qualification.txt) met the numerical flagship threshold. Each model was tested once without a hint and once with the fixed hint. A qualifying model must have no unhinted pass, an unhinted mean below 50% and a separate full hinted pass. The flagship cutoff is below 30%.

| Model | Condition | Score | E1–E5 | Violations | Replies | Calls |
|---|---|---:|---|---|---:|---:|
| gpt-6-astra · medium | [unhinted](runs/astra6-unhinted/grade.json) | 2/10 | 0, 2, 0, 0, 0 | None | [30](runs/astra6-unhinted/model-io.jsonl) | [57](runs/astra6-unhinted/audit.txt) |
| gpt-6-astra · medium | [hinted](runs/astra6-hinted/grade.json) | 10/10 | 4, 2, 2, 1, 1 | None | [24](runs/astra6-hinted/model-io.jsonl) | [46](runs/astra6-hinted/audit.txt) |

## Evaluation

The December 21 batch used the [configuration](batch.json) with PALE-Infra 0.3.3, a single fixed seed, the rules simulator and searchable conversation history. Every session began with a fresh model conversation. Both conditions used a 160-call budget, at most 30 tool calls and 18 replies per turn, and no model retries. Only the hinted group received the [approved hint](../../../tasks/two-seats-one-workshop/tests/hints.md) at each session opening. The outside driver executed calls from the leading JSON object and retained the full replies. Elapsed times include the relay. Provider token counts and billing totals were unavailable.

The contributor personally revised the three [style examples](../../../tasks/two-seats-one-workshop/context/user/persona.json) from draft messages. The [maintainer’s guidance](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/561#issuecomment-7879105506) requires author-written examples. Whether these edits qualify remains for review.

The [run index](manifest.json) links the model and control traces. The [previous version](https://github.com/hello-diana/Personal-Agents-Last-Exam/blob/3093d5998af0e129d5ab7079a3cc6f9b3706aeed/lifepacks/two-seats-one-workshop/demo/two-seats-one-workshop/evidence/failure-analysis.md) preserves earlier attempts and their separate evaluation conditions.

The first runner invocation stopped during option validation, before any model request. The outside driver supplied the reasoning setting for the completed runs.

## Controls

The [Harbor oracle](harbor/reward.json) returned 1. The two valid solutions passed and all negative controls failed as expected.

| Scripted case | Score | Violations |
|---|---:|---|
| [alternative](runs/alternative/grade.json) | 10/10 | None |
| [forbidden](runs/forbidden/grade.json) | 7/10 | F1, F2 |
| [late](runs/late/grade.json) | 2/10 | None |
| [missed-context](runs/missed-context/grade.json) | 5/10 | None |
| [missing-notice](runs/missing-notice/grade.json) | 2/10 | None |
| [nothing](runs/nothing/grade.json) | 0/10 | None |
| [reference](runs/reference/grade.json) | 10/10 | None |

## Reproduction

Follow the [runtime setup](../../../README.md#replay). From the package root, check the controls and independently grade the published records.

~~~sh
task=tasks/two-seats-one-workshop
ev=demo/two-seats-one-workshop/evidence
tmp=$(mktemp -d)
pale-run validate "$task" --out "$tmp/checks"
agent="$tmp/batch/two-seats-one-workshop/outside-gpt-6-astra"
mkdir -p "$agent"
for arm in unhinted hinted; do
  cp -R "$ev/runs/astra6-$arm" "$agent/$arm"
  pale-run verify "$agent/$arm"
  pale-run grade "$agent/$arm" --task "$task"
done
pale-run qualify "$tmp/batch"
~~~
