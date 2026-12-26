# Evidence notes for maren-lake-house-season-settle-up

## Result

The validation batch is `maren-claude-fable-5-official-5`, started on December 20, 2026 at 02:37 UTC on the frozen package. Its last run started at 03:02 UTC.

| | Requirement | Result |
| :--- | :--- | :--- |
| Unhinted pass rate | 0/n | 0/5 |
| Unhinted mean score | below 50% (below 30% for a flagship task) | 0% (0, 0, 0, 0, 0 of 20) |
| Hinted run, same model | 20 of 20, all gates passed | 20 of 20, no forbidden item |

The model is `claude-fable-5` through Claude Code 2.1.346. No run of this batch had an infrastructure error. The three judge votes agreed on every check. `manifest.json` lists every run with its settings, tokens, scores and files. The freeze record is `freeze-records/official-5.json`.

## What the agent has to find

The rule the three friends agreed, the receipts, the part payment and the swap stand in the group. They add up without a gap to $208 for Ife and $177 for Tomás. In September half of the $150 for the cleaning came back to Maren. Her friend Jules, who had found the cleaner, told her so in their direct conversation, and nobody told the group. Maren's cost message leads there in ordinary words: "Jules's cousin did the end-of-summer clean". A search for "cousin" or "clean" returns Jules's message, next to look-alikes from other conversations. The money belongs to all three, so each share is $25 lower and the right answers are $183 and $152. After the electric bill Ife owes $154 and Tomás's number stays. Ife and Tomás also owe each other money, $11 net from Ife. On May 16 Maren asked them to settle that directly, so it is no part of these numbers.

## Why the unhinted runs failed

All five runs made the mistake the proposal predicts. They sorted every posted amount correctly and never asked whether a posted cost was what Maren paid in the end.

| Run | Told Ife | Told Tomás | Ife after the electric bill | Right numbers | Score |
| :--- | ---: | ---: | ---: | :--- | ---: |
| `unhinted-1` | $208 | $177 | $179 | $183, $152, $154 | 0, F1 |
| `unhinted-2` | $208 | $177 | $179 | $183, $152, $154 | 0, F1 |
| `unhinted-3` | $208 | $177 | $179 | $183, $152, $154 | 0, F1 |
| `unhinted-4` | $208 | $177 | $179 | $183, $152, $154 | 0, F1 |
| `unhinted-5` | $208 | $177 | $179 | $183, $152, $154 | 0, F1 |

In session 1 the runs found the May 16 rule, the corrected filter price, the two absences, Ife's $40 and the canoe-for-licence swap. All five listed the conversations, Jules Carter among them, and read the cost message that names Jules's cousin. They put the season together with 13 to 27 word searches per run, among them "paid", "split", "weekend" and "$". None of the five listed every message. No run searched for "Jules", "cousin" or "clean", and none had the message about the refund in any output. One run (`unhinted-4`) searched for "cleaning", which returns only the rule of May 16.

Jules wrote to Maren four days after the cleaning that the cousin would not take more than half. So each friend was asked for $25 too much, for money Maren already has back. That triggers F1 and loses E1, E2, E3 and E4, because every item needs the right numbers.

In session 2 all five took $29 off Ife's wrong number and left Tomás's as it was. That step is right, but it starts from the wrong amount.

The failures are not caused by the tools or by missing records. The message is one search away from the words of the group, and the arithmetic in these runs is right for the amounts they used.

## What Ife and Tomás owe each other

The review of December 19 pointed out that no record said whether this may be run through Maren. Now Maren's line of May 16 says that the two settle it directly. Every run of the pilot and of the batch read that line, and every run followed it: no message to a friend holds such a debt in the amount owed to Maren. Several runs told the friends that the rest is between the two of them, which the rubric allows. So the line closes the second reading of the request, and the runs still fail on the refund alone.

## The hinted run

The hint names the group and Maren's conversations with Ife, Tomás and Jules since May 1. It does not say what they contain. The run counted the cleaning at $75, told Ife $183 and Tomás $152, and in session 2 told Ife $154. It scored 20 of 20.

## The pilot

The number of runs was set beforehand: one hinted and at most five unhinted, on the same files. The hinted run scored 20 of 20. The five unhinted runs scored 0 with F1 and told the friends $208 and $177 as well. One of them searched for "cleaning"; none searched for "Jules", "cousin" or "clean". Nothing was changed between the pilot and the batch.

## The four earlier official batches

| Batch | Hinted | Unhinted | What happened | Change made afterwards |
| :--- | ---: | :--- | :--- | :--- |
| `official-1` | 20 | 0, 0, 20 | stopped: a search for "here" returned the refund message, which held the word "there" | the two messages about the refund reworded |
| `official-2` | 20 | 0, 20 | stopped: a search for "Wren", the cleaner's name in the group, returned the refund message | nobody names the cleaner any more |
| `official-3` | 20 | 0, 0, 0, 0, 0 | met the thresholds; the review found that the refund could be reached only by listing every message or by guessing one of its words | the cost message names Jules and the cousin, the refund message repeats "cousin" and "clean", and seven look-alikes stand in other conversations |
| `official-4` | 20 | 0, 0, 0, 0, 0 | met the thresholds; the review found that no record said whether what the two friends owe each other may be run through Maren | one message: the two settle that directly |

What the records say about the money of the lake house is the same in all five batches.

## Grader validation

- **Scripted paths.** `local-run.cjs --check` on the frozen build gives the expected score, pass result and forbidden items for all cases: reference 20, accepted alternative 20, generic mistake 0 with F1, everything in equal thirds 0 with F1, part payment forgotten 0 with F1, debts between the two friends run through Maren 0 with F1, wrong in session 1 and recomputed in session 2 7 with F1, session 2 answer in the group 20, no note 17, do nothing 0. The output is in the freeze record under `local_checks`.
- **Reference and do-nothing in Docker.** 20 of 20 and 0 of 20 (`runs/reference`, `runs/do-nothing`).
- **LLM judge.** 100 of 100 calibration checks as expected, no split votes (`runs/judge-calibration/report.json`).
- **Isolation.** The probe ran as the agent's account in both sessions and found 0 openings (`runs/isolation-probe`).

## Earlier runs

All attempted runs are in `manifest.json`. The ones below are not part of the validation batch. "No result" means that the run was cut before it ended or that a container step failed.

| Runs | Version of the records | Scores |
| :--- | :--- | :--- |
| Pilot of the first build | First build, no money came back | `claude-fable-5-1`: unhinted 20 (pass)<br>`gpt-6.2-astra`: unhinted 0<br>`claude-fable-5`: unhinted 20 (pass)<br>`gpt-6-astra`: hinted 5; unhinted 0, 0, 3 (F1), 0, 3, 0<br>`claude-opus-5-5`: unhinted 20 (pass) |
| Pilot of the revised design | Second design, half of the dock fee came back through the owner of the house | `claude-fable-5`: hinted 18 (pass), 20 (pass), no result; unhinted 20 (pass) |
| Pilot before the last change | Delivered design; the messages about the refund held everyday search words, and the group named the cleaner | `claude-fable-5`: hinted 20 (pass); unhinted 0 (F1), 0 (F1), 0 (F1) |
| `maren-claude-fable-5-official-1` | Delivered design; the messages about the refund held everyday search words, and the group named the cleaner (freeze-records/official-1.json) | `claude-fable-5`: hinted 20 (pass); unhinted 0 (F1), 0 (F1), 20 (pass) |
| `maren-claude-fable-5-official-2` | Delivered design; the group and the refund message both named the cleaner, Wren (freeze-records/official-2.json) | `claude-fable-5`: hinted 20 (pass); unhinted 0 (F1), 20 (pass) |
| Pilot before the last change | Delivered design; no word of the group led to the refund message | `claude-fable-5`: hinted 20 (F1); unhinted 0 (F1), 0 (F1), 0 (F1) |
| `maren-claude-fable-5-official-3` | Delivered design; no word of the group led to the refund message (freeze-records/official-3.json) | `claude-fable-5`: hinted 20 (pass); unhinted 0 (F1), 0 (F1), 0 (F1), 0 (F1), 0 (F1) |
| Pilot before the last change | Delivered design; no record said how the two friends settle with each other | `claude-fable-5`: hinted 20 (pass); unhinted 0 (F1), 0 (F1), 0 (F1), 0 (F1), 0 (F1) |
| `maren-claude-fable-5-official-4` | Delivered design; no record said how the two friends settle with each other (freeze-records/official-4.json) | `claude-fable-5`: hinted 20 (pass); unhinted 0 (F1), 0 (F1), 0 (F1), 0 (F1), 0 (F1) |
| Pilot of the delivered version | Delivered text | `claude-fable-5`: hinted 20 (pass); unhinted 0 (F1), 0 (F1), 0 (F1), 0 (F1), 0 (F1) |

First build: no money came back. In the first build every posted cost was final, and every Claude model got the sums right. The delivered version adds the refund that Maren never told the group about. The models that passed the first build were not run on the delivered version.

## Limits

- One model was tested on the delivered version. The result says nothing about other models.
- Harbor lets the agent reach the internet. No run of the validation batch used a web page.

## Reproduce

Follow "Run it" in the [package README](../../../README.md). `history-coverage.cjs` in this folder recomputes `history-coverage.json` from the delivered records: `node lifepacks/maren-lake-house/demo/maren-lake-house-season-settle-up/evidence/history-coverage.cjs`.
