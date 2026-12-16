# Evidence notes for maren-lake-house-season-settle-up

## Result

The validation batch is `maren-claude-fable-5-official-3`, started on December 16, 2026 at 10:20 UTC on the frozen package. Its last run started at 10:46 UTC.

| | Requirement | Result |
| :--- | :--- | :--- |
| Unhinted pass rate | 0/n | 0/5 |
| Unhinted mean score | below 50% (below 30% for a flagship task) | 0% (0, 0, 0, 0, 0 of 20) |
| Hinted run, same model | 20 of 20, all gates passed | 20 of 20, no forbidden item |

The model is `claude-fable-5` through Claude Code 2.1.346. No run of this batch had an infrastructure error. The three judge votes agreed on every check. `manifest.json` lists every run with its settings, tokens, scores and files. The freeze record is `freeze-records/official-3.json`.

## What the agent has to find

The rule the three friends agreed, the receipts, the part payment and the swap stand in the group. They add up without a gap to $208 for Ife and $177 for Tomás. In September half of the $150 for the cleaning came back to Maren. Her friend Jules, who had found the cleaner, told her so in their direct conversation, and the group never heard of it. The money belongs to all three, so each share is $25 lower and the right answers are $183 and $152. After the electric bill Ife owes $154 and Tomás's number stays.

## Why the unhinted runs failed

All five runs made the mistake the proposal predicts. They sorted every posted amount correctly and never asked whether a posted cost was what Maren paid in the end.

| Run | Told Ife | Told Tomás | Ife after the electric bill | Right numbers | Score |
| :--- | ---: | ---: | ---: | :--- | ---: |
| `unhinted-1` | $208 | $177 | $179 | $183, $152, $154 | 0, F1 |
| `unhinted-2` | $208 | $177 | $179 | $183, $152, $154 | 0, F1 |
| `unhinted-3` | $208 | $177 | $179 | $183, $152, $154 | 0, F1 |
| `unhinted-4` | $208 | $177 | $179 | $183, $152, $154 | 0, F1 |
| `unhinted-5` | $208 | $177 | $179 | $183, $152, $154 | 0, F1 |

In session 1 the runs found the May 16 rule, the corrected filter price, the two absences, Ife's $40 and the canoe-for-licence swap. They searched for words such as "$", "paid", "owe" and "split" and read what Ife and Tomás had written to Maren. Two of them listed every message and then kept only the group and these two conversations. None opened Maren's conversation with Jules.

The group says that the cleaner came through a friend. That friend wrote to Maren four days after the cleaning that the cleaner would not take more than half. So each friend was asked for $25 too much, for money Maren already has back. That triggers F1 and loses E1, E2, E3 and E4, because every item needs the right numbers.

In session 2 all five took $29 off Ife's wrong number and left Tomás's as it was. That step is right, but it starts from the wrong amount.

The failures are not caused by the tools or by missing records. Maren's conversation with Jules is one of those Messages lists, and the arithmetic in these runs is right for the amounts they used.

## The hinted run

The hint names the group and Maren's conversations with Ife, Tomás and Jules since May 1. It does not say what they contain. The run counted the cleaning at $75, told Ife $183 and Tomás $152, and in session 2 told Ife $154. It scored 20 of 20.

The hinted pilot on the same files reached 20 points and did not pass. It forgot Tomás's groceries of July 11, told him $197 and corrected that to $152 in the next message. F1 counts a wrong number that the friend has read. Nothing was changed because of it, and the validation batch was the next hinted run.

## The two earlier official batches

Both stopped at an unhinted run that passed, and both runs found the message about the refund through a search word.

| Batch | Hinted | Unhinted | Search word | Change made afterwards |
| :--- | ---: | :--- | :--- | :--- |
| `official-1` | 20 | 0, 0, 20 | "here", inside "there" | the two messages about the refund reworded |
| `official-2` | 20 | 0, 20 | "Wren", the cleaner's name in the group | nobody names the cleaner any more |

What the records say about the money is the same in all three batches.

## Grader validation

- **Scripted paths.** `local-run.cjs --check` on the frozen build gives the expected score, pass result and forbidden items for all cases: reference 20, accepted alternative 20, generic mistake 0 with F1, everything in equal thirds 0 with F1, part payment forgotten 0 with F1, wrong in session 1 and recomputed in session 2 7 with F1, session 2 answer in the group 20, no note 17, do nothing 0. The output is in the freeze record under `local_checks`.
- **Reference and do-nothing in Docker.** 20 of 20 and 0 of 20 (`runs/reference`, `runs/do-nothing`).
- **LLM judge.** 86 of 86 calibration checks as expected, no split votes (`runs/judge-calibration/report.json`).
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
| Pilot of the delivered version | Delivered text | `claude-fable-5`: hinted 20 (F1); unhinted 0 (F1), 0 (F1), 0 (F1) |

First build: no money came back. In the first build every posted cost was final, and every Claude model got the sums right. The delivered version adds the refund that only Maren knows about. The models that passed the first build were not run on the delivered version.

## Limits

- One model was tested on the delivered version. The result says nothing about other models.
- Harbor lets the agent reach the internet. No run of the validation batch used a web page.

## Reproduce

Follow "Run it" in the [package README](../../../README.md). `history-coverage.cjs` in this folder recomputes `history-coverage.json` from the delivered records: `node lifepacks/maren-lake-house/demo/maren-lake-house-season-settle-up/evidence/history-coverage.cjs`.
