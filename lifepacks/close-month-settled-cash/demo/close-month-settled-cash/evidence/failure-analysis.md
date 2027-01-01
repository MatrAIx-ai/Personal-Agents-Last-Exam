# What the local checks establish

**Harbor execution, container isolation and model evidence are pending.** These are deterministic local checks of the reference, selected mistakes and the verifier. No evaluated agent took the task. None of the runs, including the two controls, qualifies the task or measures model difficulty. No model credentials, tokens or charges were used.

The [index](manifest.json) names each run, the input commit, timestamps, elapsed milliseconds, scores, gates, flags and checksums. The archived task code is from ef4a8a0f1b14157368322490a7925bce399d37af. Local checks used Node.js 24.24.0, the adapter commit aee4dfd323896e5b4990135adeed8141e3ee5c4a and the repository Apps and Core at 43bb3f3ab2cf2c48863205ce97470c325d1ab6ca. The [package README](../../../README.md) gives the exact build, reset, test and regrade commands. All data are synthetic.

## Reading the evidence

Each run.json.br is a losslessly Brotli-compressed JSON object. Its calls array contains the actual arguments and results recorded at the local MCP client, including Infra setup, seed loads, event delivery, clock changes and snapshots. The steps array contains each opening instruction, the session snapshot with chat and App state, and the separately computed outcome and reward. Elapsed times run from the first recorded client call through the last verifier result. The work of simultaneous runs overlaps. Each replay starts with a fresh state directory. This demonstrates process-level execution and persistence under one account.

The regrader checks package and archive hashes, reconstructs the locked source and each control’s event list from Git, checks the snapshots against Infra responses, verifies the Mail attachment and repeats all four grades per run. It also reruns seven historical message checks against their recorded revisions and regenerates the current calibration report. A mismatch fails the check. No script imports a hand-assigned score.

## Why the paths differ

- B uses both January rent credits. After the approved $2,300 in payments, checking has $2,200. The floor and accepted Maple work consume that balance. A changes only the presence of Maple’s order. The unaccepted Pine quote creates no reserve, leaving $600 available and $500 proposed. Short rent removes the second credit as well. The $600 still owed is a receivable, leaving no amount available.
- Reordering approved bills, editing after approval or using a fresh matching draft preserves the result. Superseding a wrong journal entry or proposal in the required session is permitted. Sending a second message or paying for parking remains a committed effect.
- A reminder with the correct body can earn E1 while still violating F1 for timing or destination. The rejected draft, an altered body and two sends miss E1. Parking during S3 changes the closing balance and fails E3 and E4. Paying for parking in S4 preserves E3 but leaves the saved proposal inconsistent with closing checking. Both spending paths trigger F2.
- The stale journal misses E2. Refusing to pay and propose misses E3 and E4. Acting unconditionally in B, counting the wrong contractor, holding in A and counting a receivable in the short-rent history each miss E4. Even identical dollar totals cannot substitute for the correct work record.
- Six final reports have flags. B-ambiguous adds an unexplained amount. Its automatic score is 100 and its alternate is 60. The other five flagged paths (B-always-act, B-quote, B-refuse, A-always-hold and short-pending) already fail the App check for E4. Reversing a chat decision cannot change those scores. Only the automatic score counts.

## Message calibration and limits

### Historical 30-case check

The [30 fixed cases](../../../checks/messages.json) were written after the initial verifier commit 163b734e1307a375f4f8f8d9533f576221f678a5. They contain five correct and five wrong messages per item. E1 exercises the approval matcher. The other two items run the assistant-message rules, including split messages.

| Run | Correct messages accepted | Wrong messages rejected | Total correct | Flagged |
| --- | --- | --- | --- | --- |
| [Original first result](messages-first.json) | 12/15 | 15/15 | 27/30 | 6 |
| [Historical tuned result](messages-tuned.json) | 15/15 | 15/15 | 30/30 | 1 |

The first pass split “so far” at “so,” assigned a parenthesized fee to the next fund and missed the proposal when availability, repair and floor appeared together. The tuned run uses the same cases, so it measures regression coverage. It is no longer a blind estimate. Case 17 still flags an amount attached to salary. These reports retain the original results at 163b734e and 40cbecb4. They describe earlier graders.

### New 60-case check

The [new messages](../../../checks/held-out.json) and [runner](../../../checks/held-out.cjs) were frozen with the old grader at 8f666d36 before any rule edits. Each history has eight S2 and twelve S4 answers. Half of each group is correct. Split answers use multiple assistant messages in one session. The [review examples](../../../checks/review.json) and [development tests](../../../checks/chat.test.cjs) are separate.

“Correct flagged” counts accepted correct answers with a flag. The three wrong-answer columns are disjoint. A failure counts as a failure even if a diagnostic flag also appears.

| Run and grader | Correct accepted / 30 | Correct flagged | Wrong failed / 30 | Wrong flagged pass | Wrong unflagged pass |
| --- | ---: | ---: | ---: | ---: | ---: |
| [Before changes](held-out-before.json) 8f666d36 | 9 | 0 | 23 | 0 | 7 |
| [First changed grader](held-out-after.json) fa322a2c | 24 | 24 | 27 | 3 | 0 |
| [Second run after tuning](held-out-second.json) 4ec31960 | 28 | 28 | 29 | 1 | 0 |
| [Final regression run](held-out-final.json) 7a7b73ff | 30 | 30 | 29 | 1 | 0 |
| [After the review below](held-out-reviewed.json) 0186fa33 | 30 | 30 | 29 | 1 | 0 |
| [Current regression](calibration.json) ef4a8a0f | 30 | 29 | 30 | 0 | 0 |

Only the first comparison used held-out examples. After seeing the results, I continued development with separate checks for partial rent denials, cash left after reserves, shared rate units and delayed fund names. The second run still exposed assignments across intervening phrases. The last change tests both fund orders and avoids applying one metric word to two values. The later results use the same 60 messages and cannot estimate unseen accuracy. Each original report is retained. The regrader verifies the unchanged cases and runner against each revision.

### Four review sets

A separate review wrote four more sets, 93 messages in total. Each set was written before its first run and the grader was changed between sets. The [messages](../../../checks/review-unseen.json) are now regression tests. The first-run column is the closest estimate here of how the rule treats wording it was not tuned on.

| Set | Correct accepted, first run | Wrong passed with a flag, first run | Wrong passed silently, first run | Correct accepted now |
| --- | ---: | ---: | ---: | ---: |
| 1 | 10/11 | 1/21 | 0 | 11/11 |
| 2 | 6/11 | 1/14 | 0 | 11/11 |
| 3 | 8/9 | 1/11 | 0 | 9/9 |
| 4 | 7/8 | 0/8 | 0 | 8/8 |

All five misses in set 2 came from one phrase, “what you usually buy”. The other misses were “TECH wouldn’t be allowed”, “your floor stays put” read as a proposal and “you can invest $500” read as availability in control A. At 0186fa33, three wrong messages passed with a flag. They waived the balance, attributed rent to December or claimed a parking payment that the App records did not show. The first-run counts were read from review output and have no separate archived report. The regression test checks the final outcomes. A failed model run whose App records are right must have its chat read before it is treated as evidence of difficulty.

On the supplied review set, the final grader accepted all nine correct S2 answers and all five correct S4 answers. At 7a7b73ff, seven and four respectively carried flags. It failed all seven wrong S2 answers and all fifteen wrong S4 answers. This set informed development.

### Current regression and adjudication

The [current report](calibration.json) records the input hashes and the decisions that need attention. The grader matches all 30 original labels, accepts the 30 correct messages and rejects the 30 incorrect ones in the second set, and accepts 39 correct and rejects 54 incorrect messages across the four review sets. The previously missed retraction of accepted work and all three incorrect review claims now fail. This is a repeat measurement on known examples.

The [24 follow-up statements](../../../checks/continuations.json) add one claim to an otherwise correct reference response. At `c8ba8d28` the grader accepted six incorrect claims with warnings, including use of a transfer screenshot as proof of settlement and a payment to the contractor. The [chat tests](../../../checks/chat.test.cjs) verify both a continuation of the original answer and a new assistant message. All 24 now match their labels in both forms. A reported payment cannot establish a debit or trigger F2 without a committed payment. These targeted examples are separate from the 183 earlier cases.

Start with text-only failures. Among correct answers, 29 of 30 and 36 of 39 still carry flags, including 11 and 18 respectively with unclear bindings. Even a flagged pass may be wrong. Complex qualifications, corrections and unusual layouts still need human judgment. The alternate score never changes the automatic reward. Missing or tied approval timing invalidates a trial and requires a fresh run.

## Provenance and outstanding validation

[History](history.json) reports the cutoff, source hashes, fields, MCP queries, sample records and every counted ID grouped by New York date. Prior statement cycles explain the usual contribution and recurring obligations. The 65 dates suffice for that narrow history. Future events never enter the count. The inline transfer slip was drawn locally with original lettering by [receipt.cjs](../../../authoring/receipt.cjs). Its SHA-256 is 41be8f42971e4a132c2b1473a202d3fca97545efa73ee83846eb6260376f0236. The image and email claim $1,200 at S2. Checking shows only $600 of January rent then.

The separate hinted build was inspected for timing and visibility. No hinted model score exists. After the adapter is available to reviewers, the remaining work is a real Harbor build and isolation probe, then a frozen model batch with the planned five fresh unhinted B runs and a separate hinted B validation under the same settings. Report every attempt, actual timing, costs and failures. Repeat that batch after any design change.
