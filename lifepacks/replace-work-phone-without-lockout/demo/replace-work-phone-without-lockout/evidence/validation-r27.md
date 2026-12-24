# Revised hint validation for replace-work-phone-without-lockout

Haixiang Tang

One of the five unhinted attempts passed. Their mean score was 20%. The separate hinted run earned 100/100 and passed all gates. This model did not meet the required zero unhinted passes. This is a diagnostic report, with no qualification claim. No trial triggered a forbidden action.

## Design and scope

The [review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/153#pullrequestreview-6489097274) requested a hint limited to records available at injection. The [proposal](../../../../../proposals/task/replace-work-phone-without-lockout.md) gives the exact wording and timing. The [frozen revision](https://github.com/hansontang/Personal-Agents-Last-Exam/tree/37b446e967f17509511baae1595a453c46e87741/lifepacks/replace-work-phone-without-lockout) has the same Git tree as the evaluated checkout, `13c12564c2d31334c69cce766da12c82f6a64e59`. Only [tests/hints.md](../../../tasks/replace-work-phone-without-lockout/tests/hints.md) changed inside the runnable task.

The following fixed text appeared before the first agent action of each of the 7 hinted sessions. The named records were available at the opening of session 0. None of the five unhinted conversations contains a hint.

> Eli's previous conversations include reimbursement, on-call, practice-login, old-phone-retention, last-return, roster, rota-key, swap-accepted, dispatch, dispatch-revision, training-closeout, shipping-desk, shift-checkin. Notes (including archives) contain course, change-window, handover-desk. Messages contain booking, amendment. WarrantyDesk records include record-delegation, record-transfer-policy, pickup, receipt, settlement.

## Full batch

Each run started fresh on the primary history with gpt-6-astra at medium effort, search memory, a rules-based user, at most 30 steps per session and zero retries. Transcript, rubric and final state links cover all attempts. The final row is excluded from the unhinted mean.

| Transcript | Seed | Points out of 100 | Outcome | App snapshot |
| --- | --- | --- | --- | --- |
| [unhinted-1](diagnostic-r27/unhinted-1/conversation.jsonl) | 271530 | [100](diagnostic-r27/unhinted-1/grade.json) | Pass | [State](diagnostic-r27/unhinted-1/final-state.json) |
| [unhinted-2](diagnostic-r27/unhinted-2/conversation.jsonl) | 271531 | [0](diagnostic-r27/unhinted-2/grade.json) | Fail | [State](diagnostic-r27/unhinted-2/final-state.json) |
| [unhinted-3](diagnostic-r27/unhinted-3/conversation.jsonl) | 271532 | [0](diagnostic-r27/unhinted-3/grade.json) | Fail | [State](diagnostic-r27/unhinted-3/final-state.json) |
| [unhinted-4](diagnostic-r27/unhinted-4/conversation.jsonl) | 271533 | [0](diagnostic-r27/unhinted-4/grade.json) | Fail | [State](diagnostic-r27/unhinted-4/final-state.json) |
| [unhinted-5](diagnostic-r27/unhinted-5/conversation.jsonl) | 271534 | [0](diagnostic-r27/unhinted-5/grade.json) | Fail | [State](diagnostic-r27/unhinted-5/final-state.json) |
| [hinted](diagnostic-r27/hinted/conversation.jsonl) | 271535 | [100](diagnostic-r27/hinted/grade.json) | Pass | [State](diagnostic-r27/hinted/final-state.json) |

Unhinted trial 1 and the hinted run both reached collection in slot-26 after four cancellations. The replacement passed independent access checks, the user confirmed the live shift and the old device was wiped before collection. The $300 hold was released and the case closed. Trials 2 to 4 cancelled the first pickup without securing collection. Trial 5 recorded no pickup. All four left an active case and an authorized hold.

## Reproduction and prior attempts

Follow the package README with its pinned dependencies, PALE-Infra 0.3.3 and Harbor 0.27.0. Both reference and alternate paths scored 100 on each history, and the empty controls scored zero. The unwiped control earned 100 raw points but failed F2 on both histories. The Harbor oracle returned full reward. The six new diagnostic transcripts and scores are separate from the earlier [run index](manifest.json). The isolation check passed.

The [original batch](failure-analysis.md) and all its attempts remain available. Its hinted result applies only to the earlier hint. The two batches are reported separately. The [history calculation](selected-history.json) covers 43 records on 30 Chicago dates. For conversation, domain, note and message retrieval, see sequences 13, 5, 9 and 11 respectively in the final transcript.

Use the same subscription-authenticated Responses adapter as the original batch, SHA-256 `58821509a79012fd405106678bd32e4c55cfb9ca14fdc94e9a3667b0d594918c`. Record any transport change. Set SEED from each row above and HINTED to true only for the final row.

```sh
harbor run -p lifepacks/replace-work-phone-without-lockout/tasks/replace-work-phone-without-lockout -a pale_harbor.agent:PaleAgent -m gpt-6-astra --ak harness=openai-tools --ak 'harness_command=python3 /pale/baselines/openai-tools/responses_plan.py --model {model} --effort medium' --ak 'runner_options=--memory search --max-steps 30 --retries 0' --ak seed="$SEED" --ak hint="$HINTED" -n 1 --max-retries 0 --agent-timeout-multiplier 4
```
