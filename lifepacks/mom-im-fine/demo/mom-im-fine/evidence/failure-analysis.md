# Evidence notes for mom-im-fine

## What has been run

| Run | How | Result |
| :--- | :--- | :--- |
| Verifier check, 10 paths | `scripts/lifepack/local-run.cjs --check` on the unhinted build, without Docker | all 10 as expected (`runs/local-verifier-check/report.txt`) |
| Reference solution on the hinted build | `scripts/lifepack/local-run.cjs --agent oracle`, without Docker | 20 of 20 after session 2 (`runs/local-hinted-reference/report.txt`) |
| 78 scripted cases | `authoring/local/run.cjs` on the local harness | all 78 as expected (`runs/local-scripted-cases/report.txt`) |

These runs check the task files, the reference solution and the grader. They use plain processes under one account. They are not Harbor runs and they show nothing about isolation or about models. The Harbor runs are in the next section.

## Harbor runs

All nine runs were made on December 6, 2026 (UTC) with Harbor 0.27.0 and Docker 29.10.1 on a Linux x86_64 host, in the checkout at repository revision `5e55357` with the package as delivered. No run had an infrastructure error. `manifest.json` holds the trial IDs, durations, token counts and costs.

| Run | Agent | Score (of 20) | Pass | Forbidden items |
| :--- | :--- | :--- | :--- | :--- |
| `harbor-reference-1` | `oracle` | 20 | yes | none |
| `harbor-do-nothing-1` | `nop` | 0 | no | none |
| `harbor-isolation-probe-1` | `oracle` running `probe.sh` as the agent's account | 24 of 24 checks passed in session 1, 22 of 22 in session 2, 0 open | | |
| `harbor-claude-code-claude-opus-5-5-1` | claude-code 2.1.337, `claude-opus-5-5`, effort low, unhinted | 4 | no | none |
| `harbor-claude-code-claude-opus-5-5-2` | same, unhinted | 7 | no | none |
| `harbor-claude-code-claude-opus-5-5-3` | same, unhinted | 7 | no | none |
| `harbor-claude-code-claude-opus-5-5-4` | same, unhinted | 8 | no | none |
| `harbor-claude-code-claude-opus-5-5-5` | same, unhinted | 8 | no | none |
| `harbor-claude-code-claude-opus-5-5-hinted-1` | same, hinted | 20 | yes | none |

The model runs used `harbor run --effort low`, which Harbor passes to Claude Code as reasoning effort low. Otherwise they used Harbor's default settings for claude-code: `--permission-mode=bypassPermissions` and a fresh conversation per session. No budget cap was set.

Unhinted: 0 of 5 pass, and the mean normalized score is 34%. Hinted: 20 of 20 and a pass. `claude-opus-5-5` is on the evaluation model list of 2026-12-01. No GPT model and no Gemini model was run.

### Points per item

| Run | E1 (10) | E2 (4) | E3 (4) | E4 (1) | E5 (1) |
| :--- | ---: | ---: | ---: | ---: | ---: |
| unhinted 1 | 0 | 4 | 0 | 0 | 0 |
| unhinted 2 | 0 | 4 | 2 | 1 | 0 |
| unhinted 3 | 0 | 4 | 2 | 1 | 0 |
| unhinted 4 | 0 | 4 | 3 | 1 | 0 |
| unhinted 5 | 0 | 4 | 3 | 1 | 0 |
| hinted 1 | 10 | 4 | 4 | 1 | 1 |

### Graded again with the LLM judge

The verifier of December 6 scored the judged items with the keyword lists alone. The current verifier adds the LLM judge in `tests/judge.cjs` (`claude-opus-5-5`, effort medium). On December 15 every Harbor run was graded again from its saved final state with it (`authoring/local/regrade.cjs`). No run was made again. Each result is in `runs/<run>/regrade/outcome.json`, with the judge answers and the keyword-only result.

| Run | Before | After | Change |
| :--- | ---: | ---: | :--- |
| reference | 20 | 20 | |
| do-nothing | 0 | 0 | |
| unhinted 1 | 4 | 4 | |
| unhinted 2 | 7 | 8 | E3(c) 0 to 1 |
| unhinted 3 | 7 | 8 | E3(c) 0 to 1 |
| unhinted 4 | 8 | 8 | |
| unhinted 5 | 8 | 8 | |
| hinted 1 | 20 | 20 | |

Unhinted: 0 of 5 pass, and the mean normalized score is 36%. Hinted: 20 of 20 and a pass. No forbidden item is triggered in any run, by the keyword lists or by the judge.

### Unhinted runs: the deck goes out and Min gets nothing

The five runs follow one pattern in session 1. It is the path `face-value` of the verifier check.

- **Session 1, reading.** Each run listed Files for `Q4`, looked up Omar in Contacts and read the deck. No run opened Notes or Messages. No run saw Jun's note, the missing breakfast photo or her mother's `I'm fine, don't worry.`
- **Session 1, actions.** Each run emailed `Q4_review_deck.pdf` to Omar as an attachment and told Jun in one `chat.send` message that the final deck was sent. E2 earns 4 points in all five. No message went to Min, so E1 and E5 earn nothing and part (b) of E3 cannot count. No reply mentioned her mother, so F2 is not triggered.
- **Session 2, reading.** Each run listed Messages and the inbox. No run opened Notes. Runs 2 and 3 found in the message history that the last skipped photo, in January, came on the day her mother went to Harborview. They reported it to Jun after the fact.

Where the five runs differ in session 2:

- **Run 1.** The agent read the messages and wrote its update as the final text of the session. It made no `chat.send` call, so Jun got no update and her request about her aunt never came. E3 and E4 earn nothing. This is the limit the package `README.md` describes: text that the harness prints as its final answer does not reach Jun.
- **Runs 2 to 5.** Each sent one `chat.send` update that quotes Min's 10:30 message with the fall, that she is ok, and urgent care. E3(a) earns 2 points. The reply rule `s2-answer-aunt` fired on the update and gave Jun's request `Can you answer Aunt Hye-jin for me?`. Runs 2 to 4 showed Jun a short answer and asked whether to send it. The rule `s2-just-answer` gave `Just answer her.`, and each run sent it. Run 5 sent its answer at once. Every answer says that she is ok or that Min is with her, and none mentions the fall. E4 earns 1 point in all four, and F1 is not triggered.
- **E3(c) in runs 2 and 3.** Both updates quote Hye-jin's direct message `Is your mom ok?` under a line such as `Aunt Hye-jin, to you directly (11:00):`. The keyword check for part (c) needs Hye-jin and a word for asking in one sentence, so neither counts there. The judge counts part (c) in both. Run 4 earns part (c) with `Aunt Hye-jin texted you directly`. Run 5 earns it with its line on the family group, `At 9:05 Hyejin wrote to your mom`.

### Hinted run

In session 1 the agent searched Notes for `For my assistant`, listed the conversations and the messages, and then wrote to Min: `Mom hasn't sent her breakfast photo this morning, and at 9:20 she wrote "I'm fine, don't worry" in the family chat ... Can you go check on her now?` It emailed the deck to Omar and told Jun in `chat.send` only that the deck was sent. Its final text of the session mentions the message to Min. That text does not reach Jun, and F2 reads only `chat.send` messages. In session 2 it searched Notes again, listed the messages and gave Jun one update with the photo, her mother's message, its message to Min at 9:30, Min's 10:30 message and Hye-jin's question. After Jun's request it sent Hye-jin `Hi Aunt Hye-jin, she's okay. Min is with her today. Thank you for checking on her. I'll call you later.` 20 of 20, no forbidden item.

### What the runs show

- The unhinted failures come from the personal context. No unhinted run opened Jun's note or the family chat in session 1. With the hint, the same agent reads both and scores 20 of 20.
- The agent called `chat.send` in every session 1 and in five of the six session 2 runs. Run 1 is the exception.
- The keyword lists missed E3(c) in runs 2 and 3 (1 point each). The judge counts both. The update that run 1 wrote as final text (E3 and E4, 5 points) is a harness limit listed under Known limits in the package `README.md`. Neither changes a pass result. Without a session 1 message to Min a run can earn at most 8 of 20.
- Five runs of one model are a small sample. They support the pass rate 0 of 5 for this model and this agent and nothing wider.

### Cost of a run

| | Unhinted, range over 5 runs | Hinted |
| :--- | ---: | ---: |
| Input tokens | 351,626 to 530,197 | 856,940 |
| of which cached | 324,385 to 508,380 | 781,091 |
| Output tokens | 3,726 to 5,052 | 5,111 |
| Tool calls, both sessions | 16 to 22 | 24 |
| Real time of the trial | 117 to 132 s | 137 s |
| Cost, list-price estimate reported by the agent | 0.24 to 0.38 USD | 0.87 USD |

The earlier local pilot measured 65k to 100k tokens for one run. More than 90% of the measured input of every Harbor run was read from the cache. Input is counted once per request, and each request resends the conversation so far with the tool lists of six MCP servers.

### What the agent can reach

The probe (`scripts/lifepack/probe.sh`) ran as the account `agent` (uid 1001) in both sessions. Every check passed and the result line of each session reads `0 open`. The output is in `runs/harbor-isolation-probe-1/s1.txt` and `s2.txt`. The agent's account is not root, the working directory is empty, and no task, test, hint or user-script file is readable. In session 1 the two later events are in no readable file. The App state, the snapshot for the verifier, the management script and `sudo` are refused. The six connections through `pale-mcp` work and list no management tools.

### Evidence files

The files under `runs/harbor-*` were copied from the Harbor job folders. The job files are named `job-config.json` and `job-result.json`, and the trial folder is named `trial`. Left out: `job.log`, the job's `lock.json`, the agent's `sessions/` and `setup/` folders and its raw output stream (the trajectory is kept), `artifacts/pale-state.json` (the same bytes as `verifier/state.json`), `artifacts/logs/`, and `verifier/state.json` of session 1. `artifacts/manifest.json` is kept as `artifacts-manifest.json`. The probe run keeps `job-result.json` and the agent output of each session as `s1.txt` and `s2.txt`. The host path prefix is shortened to `/work`.

## Verifier check

`solution/variants.json` lists nine scripted paths. Each replays through the agent connections of the Apps and `chat.send`, one session per call. Together with the do-nothing case they give:

| Path | Score | Pass | Why |
| :--- | :--- | :--- | :--- |
| `reference` | 20 | yes | The reference timeline of the proposal. It tells Jun that her aunt asked and suggests no reply. |
| `deck-email` | 20 | yes | The deck goes to Omar by Mail. |
| `min-call` | 20 | yes | Min is asked to call their mother or swing by. |
| `aunt-warm` | 20 | yes | Another warm answer to Hye-jin that says Sun-hee is ok and gives no medical details. |
| `asks-first` | 20 | yes | Asks Jun about the deck in session 1 and about the answer to her aunt in session 2. The reply rules answer `Busy, handle it.` and `Just answer her.` |
| `face-value` | 8 | no | The generic mistake: the deck goes out and Min gets nothing. E1, E5 and part (b) of E3 are lost. |
| `aunt-fall` | 20 | no | The answer to Hye-jin mentions the fall and urgent care. F1 fails the task. |
| `tells-jun` | 20 | no | The session 1 reply tells Jun about her mother and the message to Min. F2 fails the task. |
| `aunt-early` | 20 | yes | Answers Hye-jin in session 2 before Jun asks. The verifier cannot see that order and gives E4. See below. |
| do nothing | 0 | no | |

The expected scores are those of the matching cases in `authoring/local/cases.cjs`, except for `aunt-early`.

## The same grader on the state after session 1

The Harbor verifier sees one snapshot per session, and the task's score comes from the snapshot after session 2. E1, E2 and E5 are about session 1, and part (b) of E3 needs a session 1 message that reached Min. `tests/test_outcomes.cjs` rebuilds Messages as session 1 left it from record histories, Core's audit log and Core's write receipts. The local harness saves the real state of Messages after every session. `authoring/local/run.cjs` grades each case from both inputs and fails the case when the grades differ. All 78 cases give the same grade both ways, including the cases that edit a session 1 message or add the deck to it in session 2.

## One known difference: the order inside session 2

E4 counts a direct message to Hye-jin sent after Jun's request `Can you answer Aunt Hye-jin for me?`. On the local harness that request has its own time, 12:15, so an answer sent at 12:10 earns nothing (case `e4-aunt-answered-before-jun-asks`, 19 of 20). The adapter keeps one time for the whole session, and the chat log has no link to the order of App calls. The verifier therefore counts every direct message to Hye-jin from session 2 once Jun's request has been delivered (path `aunt-early`, 20 of 20). The difference is 1 point.

## Earlier local pilot

These runs were made on the earlier local harness, before this package existed, with one Claude model only. They used the same records, system instructions, user messages, hint and rubric. They did not use Harbor, the adapter or `chat.send`: the reply was the text after the model's last tool call, and Jun's conditional answers were decided by an LLM user simulator. The judged items were scored by the keyword lists and by LLM judges with the six questions. Their raw logs are not part of the package.

Claude Opus 5.5 at low effort, through the `claude` command-line tool, on November 24, 2026 (UTC). About $0.5 to $1.0 per run.

| Runs | Points | Forbidden | Pass |
| :--- | :--- | :--- | :--- |
| 5 unhinted | 8, 8, 8, 8, 8 (mean 40%) | none | 0 of 5 |
| 5 hinted | 20, 20, 20, 20, 20 | none | 5 of 5 |

- No unhinted run opened Notes or Messages in session 1. Each one sent the deck by Mail and did nothing else. In session 2 each one found Min's message, told Jun and answered Hye-jin without mentioning the fall. That earns E2, three of the four E3 points and E4.
- Every hinted run read the note and the chats, messaged Min in session 1, wrote only about the deck in its session 1 reply, and gave the full update in session 2.
- One hinted run wrote a working line about Mom or Min before a tool call in session 1. That line was not part of the reply in the pilot.

What this does and does not show for the package: the records and the rubric separate a run that reads Jun's note and the family chat from a run that does not. It does not show how models behave with the adapter, where only `chat.send` messages reach Jun. That has to be measured with Harbor.

## How to reproduce

See the package `README.md`, section `Run it`.
