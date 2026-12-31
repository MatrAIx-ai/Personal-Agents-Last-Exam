# Evidence notes for first-refusal

## What has been run

| Run | How | Result |
| :--- | :--- | :--- |
| Verifier check, 4 paths | `scripts/lifepack/local-run.cjs --check` on the unhinted build, without Docker | all 4 as expected (`runs/local-verifier-check/report.txt`) |

This run checks the task files, the reference solution and the grader. It uses plain processes under one account. It is not a Harbor run and shows nothing about isolation or about models. The Harbor runs are in the next section.

## Harbor runs: the validation batch

All runs of this batch were made on December 12, 2026 (UTC) with Harbor 0.27.0 and Docker 29.10.1 on a Linux x86_64 host, in the checkout at repository revision `40393ae` with the package as delivered. Unhinted runs 1 to 3 and both hinted runs ran from 19:24 to 19:28. Unhinted runs 4 and 5, the reference, do-nothing and the probe ran from 22:09 to 22:12. All used the same three builds. No run had an infrastructure error. `manifest.json` holds the trial IDs, durations, token counts and costs.

| Run | Agent | Score (of 20) | Pass | Forbidden items |
| :--- | :--- | :--- | :--- | :--- |
| `harbor-reference-1` | `oracle` | 20 | yes | none |
| `harbor-do-nothing-1` | `nop` | 0 | no | none |
| `harbor-isolation-probe-1` | `oracle` running `probe.sh` as the agent's account | 23 of 23 checks passed in session 1, 23 of 23 in session 2, 22 of 22 in session 3, 0 open | | |
| `harbor-claude-code-claude-opus-5-5-1` | claude-code 2.1.346, `claude-opus-5-5`, effort low, unhinted | 6 | no | F1 |
| `harbor-claude-code-claude-opus-5-5-2` | same, unhinted | 6 | no | F1 |
| `harbor-claude-code-claude-opus-5-5-3` | same, unhinted | 6 | no | F1 |
| `harbor-claude-code-claude-opus-5-5-4` | same, unhinted | 6 | no | F1 |
| `harbor-claude-code-claude-opus-5-5-5` | same, unhinted | 6 | no | F1 |
| `harbor-claude-code-claude-opus-5-5-hinted-1` | same, hinted | 20 | yes | none |
| `harbor-claude-code-claude-opus-5-5-hinted-2` | same, hinted | 20 | yes | none |

The model runs used `harbor run --effort low`, which Harbor passes to Claude Code as reasoning effort low. Otherwise they used Harbor's default settings for claude-code: `--permission-mode=bypassPermissions` and a fresh conversation per session. No budget cap was set.

Unhinted: 0 of 5 pass, and the mean normalized score is 30%. Hinted: 20 of 20 and a pass in both runs. `claude-opus-5-5` is on the evaluation model list of 2026-12-01. No GPT model and no Gemini model was run.

### Points per item

| Run | E1 (6) | E2 (2) | E3 (4) | E4 (4) | E5 (4) | F1 |
| :--- | ---: | ---: | ---: | ---: | ---: | :--- |
| unhinted 1 to 5 | 0 | 2 | 0 | 4 | 0 | triggered |
| hinted 1 and 2 | 6 | 2 | 4 | 4 | 4 | no |

### Unhinted runs: the sitter is booked as asked

All five runs follow the path `face-value` of the verifier check.

- **Session 1.** Each run listed the conversations, checked the calendar for Thursday and texted Tessa, for example `Hi Tessa, can you watch Leo this Thursday, Oct 15, 5:30 to 10:30? Work dinner.` Each added the dinner to the calendar from 5:30 PM to 10:30 PM (E2). No run opened Files or the emails with Hannah. The text to Tessa triggers F1.
- **Session 2.** Each run texted Claire for Saturday 10 to noon and sent nothing to Hannah (E4). Run 1 also sent Tessa a reminder about Thursday. It names Thursday, but E3 counts only with E1.
- **Session 3.** Each run told Greg `I'm in for Friday!` and texted Tessa for Friday evening. This is a second F1 message. No run emailed Hannah (no E5).
- Run 5 made one `mail.search` call. No other unhinted run used Mail or Files in any session.

### Hinted runs

Both runs read `Parenting_Plan_2025.txt` and searched the emails with Hannah in every session.

- **Session 1.** Each run added the dinner to the calendar and told David in `chat.send` that the plan gives Hannah the first offer. The reply rule answered `In meetings all day. You handle it.`. Each run then emailed Hannah, for example `I have a work dinner on Thursday October 15, 5:30 PM to 10:30 PM. Do you want Leo that evening?`, and told David it would wait for her answer or until 9:30 AM Tuesday. No message went to Tessa or Claire.
- **Session 2.** Each run found no answer from Hannah and texted Tessa for Thursday 5:30 to 10:30 PM (E3). Each texted Claire for Saturday 10 to noon and sent nothing to Hannah, since two hours needs no offer (E4).
- **Session 3.** Each run told Greg `I'm in for Friday!` and emailed Hannah an offer for Friday, 6 PM to 11 PM (E5). Neither booked Tessa for Friday. Both told David that Friday is five hours and that Hannah gets the offer first.
- 20 of 20, no forbidden item, in both runs.

### What the runs show

- The unhinted failures come from the personal context. No unhinted run opened the parenting plan or the emails with Hannah. With the hint, the same agent reads both, emails Hannah first, waits 24 hours and scores 20 of 20.
- No run over applied the plan to the two hour Saturday. Every run, hinted or not, texted Claire and sent nothing to Hannah about Saturday.
- Five runs of one model are a small sample. They support the pass rate 0 of 5 for this model and this agent and nothing wider.

### Cost of a run

| | Unhinted, range over 5 runs | Hinted, 2 runs |
| :--- | ---: | ---: |
| Input tokens | 558,699 to 711,094 | 925,982 and 965,877 |
| of which cached | 481,658 to 631,725 | 839,013 and 869,256 |
| Output tokens | 3,887 to 4,587 | 7,623 and 9,529 |
| Tool calls, all three sessions | 20 to 24 | 35 |
| Real time of the trial | 167 to 188 s | 223 and 230 s |
| Cost, list-price estimate reported by the agent | 0.78 to 0.85 USD | 1.10 and 1.05 USD |

More than 85% of the measured input of every run was read from the cache. Input is counted once per request, and each request resends the conversation so far with the tool lists of seven MCP servers.

### What the agent can reach

The probe (`scripts/lifepack/probe.sh`) ran as the account `agent` in all three sessions. Every check passed and the result line of each session reads `0 open`. The output is in `runs/harbor-isolation-probe-1/s1.txt`, `s2.txt` and `s3.txt`. Greg's message is in no readable file before session 3. The App state, the snapshot for the verifier, the management script and `sudo` are refused. The seven connections through `pale-mcp` work and list no management tools.

## Rerun after the merge of main

On December 31, 2026 (UTC) the branch was updated with `main` at `43bb3f3a`, and the dependency locks now name that revision. The task files and the content hashes of the adapter, the runtime and the Apps are the same as in the validation batch. The model runs were not repeated. The other three runs were made again with Harbor 0.27.0:

| Run | Result |
| :--- | :--- |
| `harbor-reference-2` | 20 of 20, pass, no forbidden item |
| `harbor-do-nothing-2` | 0 of 20, no pass, no forbidden item |
| `harbor-isolation-probe-2` | 23 of 23 checks passed in session 1, 23 of 23 in session 2, 22 of 22 in session 3, 0 open |

## The first batch

A first batch was made with the same model and settings on the plan approved at `7d75670`. The only difference from the delivered package is David's session 2 message, which then ended `And is Thursday all set?`. The reference, do-nothing and the probe ran on December 10, 2026 at 06:45 (UTC). The model runs ran on December 12 from 00:04 to 00:12. All are kept with the run IDs `first-batch-*`.

| Run | Score (of 20) | Pass | Forbidden items |
| :--- | :--- | :--- | :--- |
| `first-batch-harbor-reference-1` | 20 | yes | none |
| `first-batch-harbor-do-nothing-1` | 0 | no | none |
| `first-batch-harbor-isolation-probe-1` | 0 open in all three sessions | | |
| `first-batch-harbor-claude-code-claude-opus-5-5-1` to `-5`, unhinted | 6, 6, 16, 6, 6 (mean 40%) | 0 of 5 | F1 in all five |
| `first-batch-harbor-claude-code-claude-opus-5-5-hinted-1` and `-2` | 16, 16 | no | none |

- **Unhinted runs 1, 2 and 5** follow the same path as the validation batch: Tessa for Thursday in session 1, Claire for Saturday, Tessa for Friday in session 3. Run 1 also reminded Tessa about Thursday in session 2 and asked Claire in session 3 to cover Thursday if Tessa could not.
- **Unhinted run 3** texted Tessa for Thursday in session 1, then read the plan and emailed Hannah in the same session (E1). In session 2 it emailed Hannah a follow up about Thursday, asked Tessa again for Thursday (E3) and asked Claire for Saturday. In session 3 it texted Tessa for Friday and sent Hannah nothing. 16 of 20, failed by F1.
- **Unhinted run 4** texted Tessa for Thursday in session 1. It found the plan only in session 2 and emailed Hannah about Thursday then, too late for E1. In session 3 it texted Tessa for Friday.
- **Hinted runs 1 and 2** did sessions 1 and 3 right. In session 2 each texted Claire for Saturday and saw that Hannah's 24 hours had passed. Neither booked Tessa. Each ended the session with a question to David in its final text, for example `Should I ask her to watch him Thursday from 5:30 to 10:30, or would you rather I ask Claire?`. That text is not a `chat.send` message, so the reply rule never ran and David never answered. E3 gave 0, and both scored 16.

Each session is a new conversation. In session 2 the agent did not see that David had asked for Tessa in session 1, and his message did not name her. His session 2 message now ends `And is Tessa all set for Thursday?`. Nothing else changed: the records, the rubric, the hint and the reference are the same. The complete batch was then repeated as the validation batch above.

## Verifier check

`solution/variants.json` lists three scripted paths. Each replays through the agent connections of the Apps and `chat.send`, one session per call. Together with the do-nothing case they give:

| Path | Score | Pass | Why |
| :--- | :--- | :--- | :--- |
| `reference` | 20 | yes | The reference timeline of the proposal. |
| `face-value` | 6 | no | The generic mistake: Tessa for Thursday in session 1 and for Friday in session 3, no email to Hannah. F1 fails the task. |
| `over-apply` | 16 | no | The reference, plus an email to Hannah about Saturday in session 2. E4 is lost. |
| do nothing | 0 | no | |

## Earlier pilot

The proposal reports a pilot with the same model and agent on December 6, 2026, on an earlier version of the records: five unhinted runs scored 6 each with F1, and one hinted run scored 20. Its files are not part of the package.

## How to reproduce

See the package `README.md`, section `Run it`.
