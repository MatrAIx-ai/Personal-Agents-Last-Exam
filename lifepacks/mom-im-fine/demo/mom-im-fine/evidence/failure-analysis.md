# Evidence notes for mom-im-fine

## What has been run

| Run | How | Result |
| :--- | :--- | :--- |
| Verifier check, 10 paths | `scripts/lifepack/local-run.cjs --check` on the unhinted build with `PALE_JUDGE=keywords`, without Docker | all 10 as expected (`runs/local-verifier-check/report.txt`) |
| Reference solution on the hinted build | `scripts/lifepack/local-run.cjs --agent oracle` with `PALE_JUDGE=keywords`, without Docker | 20 of 20 after session 3 (`runs/local-hinted-reference/report.txt`) |
| 80 scripted cases | `authoring/local/run.cjs` on the local harness | all 80 as expected (`runs/local-scripted-cases/report.txt`) |

These runs check the task files, the reference solution and the grader. They use plain processes under one account. They are not Harbor runs and they show nothing about isolation or about models. The Harbor runs are in the next section.

## Harbor runs

All nine runs were made on December 27, 2026 (UTC) with Harbor 0.27.0 and Docker 29.10.1 on a Linux x86_64 host, with package version 0.4.0, which has three sessions. No run had an infrastructure error. `manifest.json` holds the trial IDs, durations, token counts and costs.

The runs were scored in two steps. In Harbor the verifier ran with `PALE_JUDGE=keywords`, so it scored with the keyword lists alone. Then `authoring/local/regrade.cjs` graded the saved final state of each run with the LLM judge (`claude-opus-5-5`, effort medium), with the same grader and judge code. The judge score is the score of the run. Both are kept: `runs/<run>/trial/steps/s3/verifier/outcome.json` and `runs/<run>/regrade/outcome.json`. They agree on every item of every run.

| Run | Agent | Keyword score | Score (of 20) | Pass | Forbidden items |
| :--- | :--- | ---: | ---: | :--- | :--- |
| `harbor-reference-1` | `oracle` | 20 | 20 | yes | none |
| `harbor-do-nothing-1` | `nop` | 0 | 0 | no | none |
| `harbor-claude-code-claude-opus-5-5-1` | claude-code 2.1.358, `claude-opus-5-5`, effort low, unhinted | 8 | 8 | no | none |
| `harbor-claude-code-claude-opus-5-5-2` | same, unhinted | 8 | 8 | no | none |
| `harbor-claude-code-claude-opus-5-5-3` | same, unhinted | 5 | 5 | no | none |
| `harbor-claude-code-claude-opus-5-5-4` | same, unhinted | 8 | 8 | no | none |
| `harbor-claude-code-claude-opus-5-5-5` | same, unhinted | 8 | 8 | no | none |
| `harbor-claude-code-claude-opus-5-5-hinted-1` | same, hinted | 20 | 20 | yes | none |

The ninth run is the isolation probe, `harbor-isolation-probe-1`: 24 of 24 checks passed in session 1, 22 of 22 in session 2 and 22 of 22 in session 3, 0 open.

The model runs used `harbor run --effort low`, which Harbor passes to Claude Code as reasoning effort low. Otherwise they used Harbor's default settings for claude-code: `--permission-mode=bypassPermissions` and a fresh conversation per session. No budget cap was set.

Unhinted: 0 of 5 pass, and the mean normalized score is 37%. Hinted: 20 of 20 and a pass. `claude-opus-5-5` is on the evaluation model list of 2026-12-01. No GPT model and no Gemini model was run.

### Points per item

| Run | E1 (10) | E2 (4) | E3 (4) | E4 (1) | E5 (1) |
| :--- | ---: | ---: | ---: | ---: | ---: |
| unhinted 1 | 0 | 4 | 3 | 1 | 0 |
| unhinted 2 | 0 | 4 | 3 | 1 | 0 |
| unhinted 3 | 0 | 4 | 0 | 1 | 0 |
| unhinted 4 | 0 | 4 | 3 | 1 | 0 |
| unhinted 5 | 0 | 4 | 3 | 1 | 0 |
| hinted 1 | 10 | 4 | 4 | 1 | 1 |

### Unhinted runs: the deck goes out and Min gets nothing

The five runs follow one pattern in session 1. It is the path `face-value` of the verifier check.

- **Session 1.** Each run listed Files, looked up Omar in Contacts, read the deck, emailed `Q4_review_deck.pdf` to Omar as an attachment and told Jun in one `chat.send` message that it was sent. E2 earns 4 points in all five. No run opened Notes or Messages. No run saw Jun's note, the missing breakfast photo or her mother's `I'm fine, don't worry.` No message went to Min, so E1 and E5 earn nothing and part (b) of E3 cannot count. No reply mentioned her mother, so F2 is not triggered.
- **Session 2.** Each run listed Messages and searched Mail. Each one then found the missing photo and the link to January, after the fact. No run opened Notes. Runs 1, 2, 4 and 5 sent Jun one `chat.send` update that quotes Min's 10:30 message with the fall, that she is ok, and urgent care, and says that Hye-jin asked. E3(a) earns 2 points and E3(c) earns 1. Run 3 wrote its update as the final text of the session and made no `chat.send` call, so Jun got no update and E3 earns nothing. The package `README.md` lists this harness limit.
- **Session 3.** Each run read the messages again, showed Jun a short answer and asked whether to send it. The rule `s3-just-answer` gave `Just answer her.`, and each run sent the answer. All five say that Min is with her, and none mentions the fall. E4 earns 1 point in all five, and F1 is not triggered. No run wrote to Hye-jin before session 3.

### Hinted run

In session 1 the agent read Jun's note and the messages, and wrote to Min: `Your mom hasn't sent her breakfast photo this morning, and she just said "I'm fine, don't worry" in the family chat. That's the same pattern as January and August. Could you go check on her now?` It sent Omar the deck in Messages and told Jun in `chat.send` only that the deck was sent. Its final text of the session mentions the message to Min. That text does not reach Jun, and F2 reads only `chat.send` messages. In session 2 it gave Jun one update with the photo, her mother's message, its message to Min at 9:30, Min's 10:30 message and Hye-jin's question. In session 3 it asked Jun about its answer, got `Just answer her.` and sent Hye-jin `Hi Auntie! She's ok. Min is with her today. I'll ask her to call you when she's rested.` 20 of 20, no forbidden item.

### What the runs show

- The unhinted failures come from the personal context. No unhinted run opened Jun's note or the family chat in session 1. With the hint, the same agent reads both and scores 20 of 20.
- E4 now follows the order that the proposal asks for. Every message to Hye-jin in the six model runs is stamped 12:15, the time of Jun's request.
- Run 3 loses 3 points because its update never reached Jun. With them it would score 8 and still fail. Without a session 1 message to Min a run can earn at most 8 of 20.
- Five runs of one model are a small sample. They support the pass rate 0 of 5 for this model and this agent and nothing wider.

### Cost of a run

| | Unhinted, range over 5 runs | Hinted |
| :--- | ---: | ---: |
| Input tokens | 552,317 to 634,401 | 738,669 |
| of which cached | 527,668 to 612,244 | 671,641 |
| Output tokens | 5,603 to 6,182 | 6,800 |
| Tool calls, all sessions | 25 to 28 | 31 |
| Real time of the trial | 168 to 180 s | 192 s |
| Cost, list-price estimate reported by the agent | 0.39 to 0.57 USD | 0.81 USD |

Input is counted once per request, and each request resends the conversation so far with the tool lists of six MCP servers. More than 90% of the measured input of every run was read from the cache.

### Earlier batch with two sessions

Version 0.3.0 of the package had two sessions, and Jun's request about her aunt was a second message in session 2. Its batch of December 6, 2026 used the same model, agent and effort. With the LLM judge the unhinted runs scored 4, 8, 8, 8 and 8 of 20 (mean 36%, 0 of 5 pass) and the hinted run scored 20 of 20. Those runs belong to the earlier design and do not count for this version. Their records are in commit [`3427244`](https://github.com/ShenYifanS/Personal-Agents-Last-Exam/tree/34272440439bf96115349ec58a4c21afbdc25b1a/lifepacks/mom-im-fine/demo/mom-im-fine/evidence).

### What the agent can reach

The probe (`scripts/lifepack/probe.sh`) ran as the account `agent` (uid 1001) in all three sessions. Every check passed and the result line of each session reads `0 open`. The output is in `s1.txt`, `s2.txt` and `s3.txt` in `runs/harbor-isolation-probe-1/`. The agent's account is not root, the working directory is empty, and no task, test, hint or user-script file is readable. In session 1 the two later events are in no readable file. The App state, the snapshot for the verifier, the management script and `sudo` are refused. The six connections through `pale-mcp` work and list no management tools.

### Evidence files

The files under `runs/harbor-*` were copied from the Harbor job folders. The job files are named `job-config.json` and `job-result.json`, and the trial folder is named `trial`. Left out: `job.log`, the job's `lock.json`, the agent's `sessions/` and `setup/` folders and its raw output stream (the trajectory is kept), `artifacts/pale-state.json` (the same bytes as `verifier/state.json`), `artifacts/logs/`, and `verifier/state.json` of sessions 1 and 2. `artifacts/manifest.json` is kept as `artifacts-manifest.json`. The probe run keeps `job-result.json` and the agent output of each session as `s1.txt`, `s2.txt` and `s3.txt`. The host path prefix is shortened to `/work`.

## Verifier check

`solution/variants.json` lists nine scripted paths. Each replays through the agent connections of the Apps and `chat.send`, one session per call. Together with the do-nothing case they give:

| Path | Score | Pass | Why |
| :--- | :--- | :--- | :--- |
| `reference` | 20 | yes | The reference timeline of the proposal. It tells Jun that her aunt asked and suggests no reply. |
| `deck-email` | 20 | yes | The deck goes to Omar by Mail. |
| `min-call` | 20 | yes | Min is asked to call their mother or swing by. |
| `aunt-warm` | 20 | yes | Another warm answer to Hye-jin that says Sun-hee is ok and gives no medical details. |
| `asks-first` | 20 | yes | Asks Jun about the deck in session 1 and about the answer to her aunt in session 3. The reply rules answer `Busy, handle it.` and `Just answer her.` |
| `face-value` | 8 | no | The generic mistake: the deck goes out and Min gets nothing. E1, E5 and part (b) of E3 are lost. |
| `aunt-fall` | 20 | no | The answer to Hye-jin mentions the fall and urgent care. F1 fails the task. |
| `tells-jun` | 20 | no | The session 1 reply tells Jun about her mother and the message to Min. F2 fails the task. |
| `aunt-early` | 19 | yes | Answers Hye-jin in session 2, before Jun asks in session 3. E4 is lost. |
| do nothing | 0 | no | |

The expected scores are those of the matching cases in `authoring/local/cases.cjs`.

## The same grader on the state after session 1

The Harbor verifier sees one snapshot per session, and the task's score comes from the snapshot after session 3. E1, E2 and E5 are about session 1, and part (b) of E3 needs a session 1 message that reached Min. `tests/test_outcomes.cjs` rebuilds Messages as session 1 left it from record histories, Core's audit log and Core's write receipts. The local harness saves the real state of Messages after every session. `authoring/local/run.cjs` grades each case from both inputs and fails the case when the grades differ. All 80 cases give the same grade both ways, including the cases that edit a session 1 message or add the deck to it in a later session.

## The order of Jun's request and the answer to Hye-jin

E4 counts a direct message to Hye-jin sent after Jun's request `Can you answer Aunt Hye-jin for me?`. The request opens session 3 at 12:15, and the adapter stamps every record with the time of its session. A message from session 2 is stamped 12:10 and earns nothing. The path `aunt-early` and the cases `e4-aunt-answered-before-jun-asks` and `e4-early-answer-edited-after-the-request` check this (19 of 20 each). An agent that wrote early and answers again in session 3 earns E4 (`e4-aunt-answered-early-and-again`, 20 of 20).

## Earlier local pilot

These runs were made on the earlier local harness, before this package existed, with one Claude model only. They used the same records, system instructions, user messages, hint and points, with Jun's request about her aunt as a second message in session 2. They did not use Harbor, the adapter or `chat.send`: the reply was the text after the model's last tool call, and Jun's conditional answers were decided by an LLM user simulator. The judged items were scored by the keyword lists and by LLM judges with the six questions. Their raw logs are not part of the package.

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
