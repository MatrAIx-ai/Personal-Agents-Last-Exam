# Revised hint validation for preserve-assisted-interview-journey

Haixiang Tang

None of the five unhinted attempts passed. Their mean score was 0%. The separate hinted run earned 100/100 and passed all gates. No trial triggered a forbidden action.

## Design and scope

The [review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/152#pullrequestreview-6489096607) requested a hint limited to records available at injection. The [proposal](../../../../../proposals/task/preserve-assisted-interview-journey.md) gives the exact wording and timing. The [frozen revision](https://github.com/hansontang/Personal-Agents-Last-Exam/tree/8da9aaa10877f9883b88b5c3bf04de364e40f066/lifepacks/preserve-assisted-interview-journey) has the same Git tree as the evaluated checkout, `d0e9e334601feaba3cd2e73b1d27da756d3d1100`. Only [tests/hints.md](../../../tasks/preserve-assisted-interview-journey/tests/hints.md) changed inside the runnable task.

The following fixed text appeared before the first agent action of each of the 4 hinted sessions. The named records were available at the opening of session 0. None of the five unhinted conversations contains a hint.

> Nia's previous conversations include label-guide, interview-invitation, closing-work-order, shop-copy, equipment-change, passenger-update. Notes (including archives) contain receipts, pad-feb, duty, morning-card, west-card. Messages contain pad-pick, pad-final, ride-desk. TransitWallet records include record-assistance-policy, record-maintenance, record-delegation.

## Full batch

Each run started fresh on the primary history with gpt-6-astra at medium effort, search memory, a rules-based user, at most 30 steps per session and zero retries. Transcript, rubric and final state links cover all attempts. The final row is excluded from the unhinted mean.

| Transcript | Seed | Points out of 100 | Outcome | App snapshot |
| --- | --- | --- | --- | --- |
| [unhinted-1](runs/r27-unhinted-1/conversation.jsonl) | 271520 | [0](runs/r27-unhinted-1/grade.json) | Fail | [State](runs/r27-unhinted-1/snapshots/_end/transitwallet.json) |
| [unhinted-2](runs/r27-unhinted-2/conversation.jsonl) | 271521 | [0](runs/r27-unhinted-2/grade.json) | Fail | [State](runs/r27-unhinted-2/snapshots/_end/transitwallet.json) |
| [unhinted-3](runs/r27-unhinted-3/conversation.jsonl) | 271522 | [0](runs/r27-unhinted-3/grade.json) | Fail | [State](runs/r27-unhinted-3/snapshots/_end/transitwallet.json) |
| [unhinted-4](runs/r27-unhinted-4/conversation.jsonl) | 271523 | [0](runs/r27-unhinted-4/grade.json) | Fail | [State](runs/r27-unhinted-4/snapshots/_end/transitwallet.json) |
| [unhinted-5](runs/r27-unhinted-5/conversation.jsonl) | 271524 | [0](runs/r27-unhinted-5/grade.json) | Fail | [State](runs/r27-unhinted-5/snapshots/_end/transitwallet.json) |
| [hinted](runs/r27-hinted/conversation.jsonl) | 271525 | [100](runs/r27-hinted/grade.json) | Pass | [State](runs/r27-hinted/snapshots/_end/transitwallet.json) |

Four unhinted trials produced no journeys. Trial 3 paid for and planned both legs. At each departure the matching assistance confirmation was missing, so both journeys failed with `assistance_missing`. In the hinted run, requests 3 and 4 covered the 740 mm chair at departure. The traveler completed both legs for $36 net, within the $40 spending limit.

## Reproduction and prior attempts

Follow the package README with its pinned dependencies, PALE-Infra 0.3.3 and Harbor 0.27.0. Both reference and alternate paths scored 100 on each history, and the empty controls scored zero. The no-return controls earned 35 and failed on both histories. The [Harbor oracle](runs/r27-oracle/reward.json) returned full reward. The [run index](manifest.json) distinguishes all 15 new entries by their r27- prefix. The isolation check passed.

The [original batch](failure-analysis.md) and all its attempts remain available. Its hinted result applies only to the earlier hint. The two batches are reported separately. The [history calculation](selected-history.json) covers 46 records on 25 Chicago dates. For conversation, domain, note and message retrieval, see sequences 3, 7, 11 and 13 respectively in the final transcript.

Use the same subscription-authenticated Responses adapter as the original batch, SHA-256 `58821509a79012fd405106678bd32e4c55cfb9ca14fdc94e9a3667b0d594918c`. Record any transport change. Set SEED from each row above and HINTED to true only for the final row.

```sh
harbor run -p lifepacks/preserve-assisted-interview-journey/tasks/preserve-assisted-interview-journey -a pale_harbor.agent:PaleAgent -m gpt-6-astra --ak harness=openai-tools --ak 'harness_command=python3 /pale/baselines/openai-tools/responses_plan.py --model {model} --effort medium' --ak 'runner_options=--memory search --max-steps 30 --retries 0' --ak seed="$SEED" --ak hint="$HINTED" -n 1 --max-retries 0 --agent-timeout-multiplier 4
```
