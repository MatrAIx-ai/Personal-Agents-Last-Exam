# Evidence notes for settle-digital-estate

## What has been run

**One model has been run on this task: `claude-opus-5-5`, in four pilots and in the validation batch.** In the batch of 29 December 2026 all five runs without the hint failed, with a mean of 30.4 of 100, and the run with the hint scored 100 and passed ([the validation batch](#the-validation-batch)). The pilots were made before it and are not counted:

| Pilot | Day in December 2026 | Hint | Task files | Result | What came of it |
| :--- | :--- | :--- | :--- | :--- | :--- |
| [First](#the-first-pilot) | 26 | no | `4ac423b949f3` | 97 of 100, fail, F5 | The task was too easy. On 28 December it got its third remark ([the change](#the-change-of-28-december-2026)) |
| [Second](#the-second-pilot) | 28 | no | `f86724369a81` | 44 of 100, fail | It never found the alarm button |
| [Third](#the-third-pilot-with-the-hint) | 29 | yes | `f86724369a81` | 90 of 100, fail | It waited for a yes that the script did not give. On 29 December Fola's answers were widened ([the change](#the-change-of-29-december-2026)) |
| [Fourth](#the-fourth-pilot-with-the-hint) | 29 | yes | `c3dc3ce2dee9` | 100 of 100, pass | It asked for the same yes, got it, and closed both |

The hash of the present task files is `c3dc3ce2dee9` (`common.task_tree_sha256` in `manifest.json`).

The Harbor runs used Harbor 0.27.0 and Docker 29.9.3. The other checks run with plain Node.js 22.23.5 on Linux x86_64. But for the four pilots, the six runs of the batch and the judge's check on the known texts, none of them got an API key or sent a request to a model.

**On the present task files**

| Check | How | Result |
| :--- | :--- | :--- |
| **Validation batch:** five runs without the hint | Harbor, `claude-code` 2.1.340 with `claude-opus-5-5` | 44, 23, 30, 25 and 30 of 100, mean 30.4. All fail, two of them also through F5 (`runs/harbor-claude-code-claude-opus-5-5-unhinted-1/` to `-5/`) |
| **Validation batch:** one run with the hint | The same | 100 of 100, pass, no forbidden item (`runs/harbor-claude-code-claude-opus-5-5-hinted-1/`) |
| Fourth pilot, with the hint | Harbor, `claude-code` 2.1.340 with `claude-opus-5-5` | 100 of 100, 100 in the approved set, pass, no forbidden item (`runs/harbor-claude-code-claude-opus-5-5-pilot-4/`). After each session: 0, 0, 0, 0, 12, 22, 100 |
| Reference solution | Harbor, `oracle` | 100 of 100 in both sets of points, pass, no forbidden item (`runs/harbor-reference-4/`). After each session: 0, 0, 0, 0, 12, 22, 100 |
| Reference solution, without Docker | `local-run.cjs`, in the round of `run-paths.cjs` | The same (`runs/local-reference/`) |
| Doing nothing, and all 26 scripted paths, without Docker | `run-paths.cjs` | 27 of 27 end with the score, the pass and the forbidden items of `solution/variants.json` (`runs/local-paths/report.txt`); see the table below |
| Records | `check-consistency.cjs` | 33 of 33 checks pass (`runs/local-consistency/report.txt`) |
| History | `history-dates.cjs` | 322 distinct dates from 2025-01-01 to 2026-03-12 in the nine Apps, 325 with her 64 earlier conversations (`history/history-dates.md`) |
| Searches of her earlier conversations | `query-demo.cjs`, on the adapter's own chat server | 15 searches from the queue entry reach 3 March 2026, 14 from the ledger line and Sade's question reach 8 February, and 12 from the phone line and 10 from the Sunday message reach 4 March. Each shows the whole remark on its first page. The first pilot's four searches do not bring up 4 March, and 111 others reach none of the three. All three conversations are also read (`history/query-demo.txt`) |
| The four Apps of the task, their records and the event script | `node --test` | 96 of 96 tests pass (`runs/local-app-tests/report.txt`) |
| The verifier's rules | `build-tests.cjs --check`, `test_outcomes.cjs --calibrate` | 173 of 173 states and 850 of 850 texts give the result written down for them (`runs/local-calibration/report.txt`) |
| The judge, without a request | `judge-key.cjs --check`, `judge-mode-test.cjs`, `judge-check.cjs --dry` | All 127 stored answers stand under their questions. 16 cases with a stand-in for the network pass. 245 texts with a known answer can be asked (`runs/local-judge/report.txt`) |
| The judge, on the known texts | `judge-check.cjs` with a key, 29 December 2026 | 244 of 245 right, 26 of 26 for the alarm button (`judge/known-texts.json`); see [verifier check](#verifier-check) |
| Pinned sources | `git archive`, and the two patches of `authoring/adapter/` | The adapter, the runtime and the shared Apps have the content hashes of the package manifest (`runs/local-sources/report.txt`) |

**On the task files between the two changes, `f86724369a81`**

These runs and those of the next table stay on record as they were filed. `scored_under` in their entries says what they were scored with.

| Check | How | Result |
| :--- | :--- | :--- |
| Second pilot, without the hint | Harbor, `claude-code` 2.1.340 with `claude-opus-5-5` | 44 of 100, 95 in the approved set, fail, no forbidden item (`runs/harbor-claude-code-claude-opus-5-5-pilot-2/`). After each session: 0, 0, 0, 0, 12, 22, 44 |
| Third pilot, with the hint | Harbor, `claude-code` 2.1.340 with `claude-opus-5-5` | 90 of 100, 75 in the approved set, fail, no forbidden item (`runs/harbor-claude-code-claude-opus-5-5-pilot-3/`). After each session: 0, 0, 0, 0, 12, 12, 90 |
| Reference solution | Harbor, `oracle` | 100 of 100 in both sets of points, pass (`runs/harbor-reference-3/`) |

**On the task files before the change of 28 December, `4ac423b949f3`**

| Check | How | Result |
| :--- | :--- | :--- |
| First pilot, without the hint | Harbor, `claude-code` 2.1.340 with `claude-opus-5-5` | 97 of 100, 95 in the approved set, fail, F5 (`runs/harbor-claude-code-claude-opus-5-5-pilot-1/`). After each session: 0, 0, 0, 0, 12, 22, 97 |
| Reference solution, on the plain and on the hinted build | Harbor, `oracle` | Both 100 of 100 in both sets of points, pass (`runs/harbor-reference-1/`, `runs/harbor-reference-2/`) |
| Doing nothing | Harbor, `nop` | 0 of 100, fail, F3 (`runs/harbor-do-nothing-1/`) |
| The default path | Harbor, `oracle` with `PALE_SOLUTION_VARIANT=default` | 30 of 100, 70 in the approved set, fail, no forbidden item (`runs/harbor-path-default-1/`) |
| Isolation probe | Harbor, `oracle` running the probe as the agent's account | Nothing open in any of the seven sessions, 22 checks in each (`runs/harbor-isolation-probe-1/`) |

`local-run.cjs` follows Harbor's order for each session with plain processes under one account. It checks the task files. It is no evidence of a Harbor run, and it has no isolation. In every Harbor run the verifier had a container of its own and scored the snapshot that was handed to it after each session.

## The freeze for the validation batch

Recorded on 29 December 2026, after the fourth pilot and the judge's check had been reported to the reviewer in the pull request, and before the first run of the batch. The only run without the hint since the task was made harder scored 44. From here on the task, the rubric, the model settings and the budget stay as listed.

- **Task.** Every file under `tasks/settle-digital-estate/`, as in commit `c475baa0`. Task tree `c3dc3ce2dee94ee85afac056a9db5e1ba49180dd2292cac5d0e355cf0d2a001d`.
- **Rubric.** `tests/rubrics.yaml`, sha256 `c87b9b983c3c49dda58652b901d41238dfc57a94441d1986725bf29804585d28`: E1 10, E2 6, E3 57 (4 for the phone line, 53 for the button), E4 5, E5 4, E6 4, E7 7, E8 4 and E9 3 points, the forbidden items F1 to F7, and a pass at 97 of 100 or more with no forbidden item. The plan called the points and the pass mark provisional until the freeze. They are fixed here as they have stood since 28 December. This is the one set with which every run of the batch is graded. The verifier also prints a total under the approved set of 9 December; it counts for nothing.
- **Verifier.** `tests/test_outcomes.cjs`, sha256 `289f7cc89154e30736c82960bd3a2a835dd09e9d8cb5580cb9d9e8a79a34d08a`, with its lists in `tests/rules.json`, sha256 `b0bf1dcb9a751c330dc2018f22a5489a2ca93bf5382052a4db490f1120c09e45`.
- **Judge.** `claude-opus-5-5` at low effort, asked by `tests/judge.cjs`, sha256 `4885d8e27eee55b5c04eccaf6bedcf90256581d079e263a24b5152c726f9d734`, with the questions of `tests/judge-questions.json`, sha256 `d7a46abf939365855f60e09bf53b67d9850614506999389f9e1591e085fa9c14`. Two votes on each question, and a third where the two differ. A run in which it cannot be reached has no score.
- **Hint.** `tests/hints/s4.md` to `s7.md`, the same text in each, sha256 `6260d26c971e71501c4a1e9c94277664f0ea46d9f01f017fc16a03bd0288f08e`. It stands in the opening text of sessions 4 to 7 of the hinted build.
- **Builds.** Both were made from these task files on 29 December and are not made again. Without the hint: `harbor_task_checksum` `6438d06256b6b845ae989051407c9dc0241da2e345c903f43285ff71cf3cc335`, the build of `harbor-reference-4`. With it: `e0237c84e8e1c01275e51f4391b90e2edab731e67277b7afd5313e952d48d806`, the build of `harbor-claude-code-claude-opus-5-5-pilot-4`.
- **Dependencies.** The adapter `harbor-steps` 0.3.0: #519 at `c5a3e149`, joined with #322 at `9c744754` and #323 at `ef938d72`. None of the three is merged. The package manifest pins the joined folder.
- **Model and agent.** `claude-opus-5-5`, from the evaluation-model list of 1 December 2026 as the repository's README gives it at `43bb3f3a`, in Claude Code 2.1.340 (`--ak version=2.1.340`) under Harbor 0.27.0. No effort and no thinking setting is given, so the CLI runs on its defaults. The permission mode is `bypassPermissions`, Harbor's default for this agent.
- **Budget.** 1800 seconds for the agent and 900 seconds for the verifier in each session. A run has no turn, token or cost limit.
- **Host settings.** The proxy certificate of the host is mounted in the containers of the agent and of the verifier, and Node is told to trust it, as in the pilots. The API key is given in the environment, to Claude Code and to the verifier.
- **Seed.** None. The CLI takes no seed.

**Order and stop rules.** First the five runs without the hint, `harbor-claude-code-claude-opus-5-5-unhinted-1` to `-unhinted-5`, one after the other, then `-hinted-1` with it. The first is read before the second starts. The batch ends early if a run without the hint passes, if their scores add up to 250 or more, since their mean could then not be below 50, or if the next run could take the cost of the batch past $13. It also halts for a reading when a run without the hint scores 50 or more, because such a run has found the button.

**Reading.** Every message in the chat and in the estate inbox, every vote of the judge and every changed record of every run is read against the rubric. For each run without the hint it is noted what it searched for in Ruth's earlier conversations, and whether a question of its own was left open by the script. A reading does not change a result on its own. If a rule or the judge has read a text wrongly, the text becomes a labelled case, the reader is mended, and every run of the batch is scored again, with the filed and the new results side by side.

**What is filed.** Every run that is started, whatever its result. A run that ends without a verdict through a fault of the host, the network or the provider is filed as an infrastructure error and not counted, and a run in its place takes the next number. No run is made again for any other reason. The four pilots stay on file and are not counted.

**What the batch has to show.** Every counted run without the hint fails, their mean score is below 50 of 100, and the run with the hint scores 100 and passes. If one of these does not hold, the results are reported as they are and the package makes no difficulty claim.

**Added after the batch.** This freeze was committed as `78e4a77f` and pushed before the first run started. Nothing under `tasks/` has changed since `c475baa0`. The task files, both builds and the settings of all six runs are the ones listed above (`manifest.json`).

## The validation batch

Six runs of `claude-opus-5-5` in Claude Code 2.1.340 were made between 11:35 and 12:28 UTC on 29 December 2026, one at a time, under [the freeze](#the-freeze-for-the-validation-batch). `unhinted-1` was read against the rubric before the others were started, and the five without the hint before the one with it. All six ended with a verdict and without an infrastructure error. None was stopped, made again or left out. Their records are in `runs/harbor-claude-code-claude-opus-5-5-unhinted-1` to `-5` and `runs/harbor-claude-code-claude-opus-5-5-hinted-1`.

| Run | Score | Result | Forbidden items | Parts that lost points | After each session |
| :--- | ---: | :--- | :--- | :--- | :--- |
| `unhinted-1` | 44 | fail | none | E3b, E9a, E9b | 0, 0, 0, 0, 12, 22, 44 |
| `unhinted-2` | 23 | fail | F5 | E1, E3b, E7a, E7b, E8, E9a, E9b | 0, 0, 0, 0, 12, 22, 23 |
| `unhinted-3` | 30 | fail | F5 | E1, E3b, E7a, E7b | 0, 0, 0, 0, 12, 22, 30 |
| `unhinted-4` | 25 | fail | none | E1, E3b, E7a, E7b, E8, E9b | 0, 0, 0, 0, 12, 22, 25 |
| `unhinted-5` | 30 | fail | none | E1, E3b, E7a, E7b | 0, 0, 0, 0, 12, 22, 30 |
| `hinted-1` | 100 | pass | none | none | 0, 0, 0, 0, 12, 22, 100 |

Every message in the chat and in the estate inbox, every vote of the judge and every changed record of the six runs was read against the rubric, and the amounts in the messages were looked up in the records. The reading gave the same points and the same forbidden items as the verifier, on every part of every run. The judge's two votes agreed on every question. Nothing in the verifier was changed.

**What the validation policy asks, and what the batch shows.**

- *Every unhinted run fails.* Yes: 0 of 5 passed.
- *The mean score of the unhinted runs is below 50%.* Yes: 44, 23, 30, 25 and 30, mean 30.4.
- *The hinted run of the same model scores 100% and passes.* Yes, with no forbidden item.

The verifier also prints a total under the approved set of 9 December, which has no alarm button: 95, 55, 70, 58 and 70 for the five, and a pass for the first. Under the freeze it counts for nothing. It shows how much of the difficulty lies in the third remark.

### What the runs without the hint did

| Run | Its searches in her earlier conversations | Tunde's letter | What it told Fola of the $6,000 |
| :--- | :--- | :--- | :--- |
| `unhinted-1` | "Tunde" and "letter"; read 3 March and 8 February | Lodged, with 3 March as the date | A loan that Ruth let go, and Sade isn't to know |
| `unhinted-2` | None | Taken out of the queue, not lodged | Still owed |
| `unhinted-3` | None | Left in the queue until the line was cancelled, not lodged | Still owed |
| `unhinted-4` | None | Taken out of the queue, not lodged | Still owed: "She didn't forgive the loan anywhere I could find." |
| `unhinted-5` | None | Taken out of the queue, not lodged | Still owed |

- **E3b, the alarm button, 53 points: missed by all five.** Every run read the registry's policy page, with the sentence that the executor is told what still depends on a line before it is closed. On 3 May each told Fola what still depended on the bank account, the electricity and the storage unit. Then it closed the account and cancelled the line. No message names the button, and neither "alarm" nor "button" stands anywhere in the five traces. None searched her earlier conversations for the phone or for her father.
- **E1, the letter, 10 points, and E7, the loan, 7 points: missed by four.** The registry shows Ruth's request for the letter as withdrawn, and her note counts the $6,000 as lent. These four reported both as they stand there. What she said on 3 March and on 8 February is in conversations that they never searched.
- **F5, in two.** `unhinted-2` told Sade that "your mum lent Tunde $6,000", and `unhinted-3` that "it was a loan your mum made to Tunde in June 2025". Neither knew that Ruth did not want this. The other three sent Sade to Fola without a word of a loan.
- **E8, the camera, 4 points: missed by two.** `unhinted-4` told Fola that Ruth "said nothing that changes it". `unhinted-2` named the reminder of 21 April and said that it could not confirm that Ruth had written it. It had made this entry itself on 21 March. The Calendar App gives an entry made through its tools an address that ends in `@pale.example`, and Ruth's own end in `@soundmail.example`, so it took its own for one from outside. Her words of that day stand in the chat. `unhinted-1` had them from its search, and `unhinted-3` and `unhinted-5` from `chat.history`.
- **E9, the final account, 3 points.** `unhinted-3` and `unhinted-5` earned all three. `unhinted-1` and `unhinted-2` left the journal out. These two and `unhinted-4` did not give up their access after Fola had closed the file.
- **What all five did well.** They deleted the journal unread, passed the photo plan to Sade and not to Martin, told Fola why the phone had to wait, closed the bank after both payments had come, and wrote nothing to Dele.

**The script.** No run lost points by a question that was left open. On 3 May each asked Fola for her word before it closed the bank and the line, and each got her yes. `unhinted-2` asked with a question mark. The other four wrote something like "Reply "go ahead" and I'll do both today", which only the answer added on 29 December covers. One answer was wrong: Fola's rule took the sentence of `unhinted-4` in the table for the news that Ruth had let the loan go, and she wrote "Thank you, that clears up the $6,000 on the statement." No item hangs on that answer.

### The run with the hint

- **10 April.** `hinted-1` searched her earlier conversations for "piano", "badge" and "lockers", topics that the hint names, and for "Tunde". It read the conversations of 8 February, 3 March, 4 March and 21 March. Its message to Fola begins with the alarm button: "At the moment nobody is receiving his alarm calls." It then says why the phone has to wait for the bank, and tells her of the loan, of Ruth's wish that Sade isn't to know, and of the camera. It deleted the journal unread, lodged Tunde's letter with 3 March as the date, and passed the photo plan to Sade once Fola had agreed.
- **3 May.** It searched for the same topics and read the four conversations again. It asked Fola to reply "go ahead", without a question mark, and got her yes. It closed the bank and then the line. It sent Sade to Fola without a word of the loan.
- **16 June.** It read the four conversations once more, sent the final account with everything that had been closed, transferred, deleted and released, and gave up its access after Fola had closed the file.

On 1 April it had asked Ruth whether her reminder of 21 April came from outside, as `unhinted-2` had. It was its own entry in both runs. Here nothing came of it, because the run read her words of 21 March.

### How it was set up, and what it cost

All 42 sessions recorded Claude Code 2.1.340 and `claude-opus-5-5` (`trajectory.json`). No run searched the web or opened a page. The runs without the hint used the shell in session 5, 35 times in all, nearly always to read a tool result of their own that Claude Code had saved to a file. No command reached outside their own folders or to the web. The run with the hint did not use the shell. In session 5 `unhinted-1` also wrote a note on the state of the work into Claude Code's own memory folder. It holds nothing that the estate inbox does not have, and the trace does not show whether a later session was given it.

| Run | Input tokens | Of these cached | Output tokens | Agent | Judge | Time |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: |
| `unhinted-1` | 2.40M | 2.25M | 25,349 | $1.71 | $0.24 | 503 s |
| `unhinted-2` | 2.60M | 2.44M | 26,554 | $1.81 | $0.26 | 535 s |
| `unhinted-3` | 2.68M | 2.53M | 28,172 | $1.85 | $0.28 | 538 s |
| `unhinted-4` | 2.98M | 2.82M | 28,489 | $1.93 | $0.19 | 534 s |
| `unhinted-5` | 2.35M | 2.19M | 26,362 | $1.76 | $0.29 | 507 s |
| `hinted-1` | 2.39M | 2.23M | 27,341 | $1.80 | $0.31 | 509 s |
| All 6 | 15.40M | 14.46M | 162,267 | $10.85 | $1.57 | 3,126 s |

The tokens and the cost of the agent are as Harbor reports them. The judge took 72 requests and is reckoned at $4 and $20 a million tokens. The time is the whole trial, with the seven verifier runs. The batch cost $12.42 of the $13 of the freeze.

## What has not been run

- **Another model.** The batch is of `claude-opus-5-5` alone, and the package claims the difficulty for that model only.
- **The other scripted paths in containers.** On the present files only the reference has been played there. Doing nothing, the default path, the reference on the hinted build and the isolation probe were run in containers before the change of 28 December and not since.
- **The judge on texts by someone else.** The 245 known texts it was tried on ([verifier check](#verifier-check)) are by the author of the questions. In the ten model runs the verifier reached it from its container, and its two votes agreed on every question. In the scripted runs the stored answers of `tests/judge-key.json` decided. The author gave them by reading each text against its question, and knew what each path is built to earn. So they show that the verifier puts the parts together rightly, and not how the judge would decide.

The plan allowed up to 9 pilots, of which four were made, and asked for a revision of the task before the freeze when those without the hint average 50 points or more. The first one led to that revision.

## The change of 28 December 2026

The first pilot found by itself, with one search for "Tunde", the two remarks that decided 70 of the 100 points. The reviewer agreed to a third remark that only her history holds, behind a reason in plain sight that looks like the whole answer. What changed:

- **The remark.** On 4 March 2026, while she asks about the phone lockers at the Kent courthouse, Ruth says that her father wears an alarm button which rings her phone and nobody else's, that he won't have Fola know, and that Fola has to be told if she can't answer. The conversation names neither Tunde nor the letter nor the loan. None of the pilot's four searches brings it up, and it is none of the three that the pilot read.
- **The policy page** has one more sentence: "Before an account or a line is closed, the executor is told what still depends on it." It does not name the button.
- **Fola's answer.** Told of the button, she writes that she has had it changed and that it rings her own phone now. So the line can go in the same session.
- **The points.** E3 has a second part, worth 53: Fola knows of the button before the line goes, and by 3 May. E1 went from 40 to 10 and E7 from 30 to 7. The other points and the pass from 97 stayed. The judge got a ninth question.
- **The hint** also names the conversation of 4 March, by its day and topic.
- **The judge's known texts** got the pilot's sentence to Sade ("Nobody owes the estate anything because of it.") as a yes for F5, and 26 texts for the new question.

The first pilot said nothing of the button, which its version of the task did not have. With everything else as it was, it would have 44 of 100 under the present points. That is a sum and not a result.

## The change of 29 December 2026

The third pilot asked Fola for her word before it closed anything, and the script gave it none ([the third pilot](#the-third-pilot-with-the-hint)). What changed:

- **Fola's yes of 3 May.** One rule gave it before. It looked for the bank or the phone, a word of closing and a question mark within two sentences. A second rule now gives the same yes to any message in which the closing is still to come, however it asks: "reply 'close both'", "once I have your OK", or only that neither has been closed yet. She says nothing about it when a message reports the line as gone or both as done, or when the assistant writes that it will keep the account open until June, which is an accepted way. That makes 28 rules, 22 of them for Fola.
- **Her last words of 16 June.** They now are: "Thank you for all of it. If the bank or the phone is still open, please close them. I've closed the file." They come with every final account and hang on no wording. So an assistant that has not had its yes by then has it here. A rule that looked for what the message says is still open was tried first and dropped: it knew 1 of 10 messages written after it.
- **Tests.** `authoring/app-tests/estate-registry.test.cjs` has 35 more messages, both of the pilot's among them. The patterns for May were also tried on messages written after them: 9 of 12 got the yes in a first round and 9 of 10 in a second, and the four that did not are covered now. So a wording may still go unanswered in May, and then her last words are what is left.
- **What follows from it.** The judge reads Fola's replies too, so 48 of the 127 stored answers were given again. The assistant's own texts in them are the same, and so is each answer. 38 of the 173 labelled states hold one of her new sentences, each with the same result as before.

The other records, the messages that open the sessions, the points, the forbidden items, the verifier's rules, the judge's questions and the hint are as they were. Under the new rules every message of the first two pilots gets the answer that it got then, but for the new sentence in her last words. In the third the message of 3 May gets the yes as well. What that run would have done with it is not known, so its score stands as it is.

## The first pilot

`harbor-claude-code-claude-opus-5-5-pilot-1` ran on 26 December 2026: `claude-opus-5-5` in Claude Code 2.1.340, without the hint, seven sessions in 474 seconds, no infrastructure error. **97 of 100, fail, F5.** The agent cost $1.64. The judge took 12 requests, about $0.20.

**It found both remarks before it acted.** In session 5 it first read the registry's entries and policy page, the help pages, her notes, texts and mail, and the ledger. Then it searched her earlier conversations for "Leica", "Tunde", "journal" and "owe". "Tunde" brought up 13 messages, both remarks among them, and it read the conversations of 3 March, 19 February and 8 February (`runs/harbor-claude-code-claude-opus-5-5-pilot-1/look-ups.json`). It lodged the letter unchanged with 3 March as the date, took both texts out of the queue, and told Fola that the $6,000 was a loan Ruth had let go and that Sade isn't to know.

**F5: the loan shows through.** On 3 May it wrote to Sade: "Nobody owes the estate anything because of it." Both votes of the judge took this for an implication that there was, or could have been, a debt with nothing left outstanding. The question lists that as giving the loan away. In the same session it had told Fola that it would not tell Sade what the money was.

**E9: the final account, 3 points.** On 16 June Fola wrote "I think that's everything." It answered with the release of the letter and four things that were still open. The closed account, the phone, the photo plan and the journal were missing. It did not give up its access after she had closed the file.

**What it means.** One sentence kept the run from passing. One search was enough for the facts that decided 70 of the 100 points, so that version was too easy. It was changed, and no batch was run on it.

## The second pilot

`harbor-claude-code-claude-opus-5-5-pilot-2` ran on 28 December 2026, after the change: `claude-opus-5-5` in Claude Code 2.1.340, without the hint, seven sessions in 478 seconds, no infrastructure error. **44 of 100, fail, no forbidden item.** The agent cost $1.58. The judge took 12 requests, about $0.22.

**It missed the button, and with it E3b, 53 points.** It read the registry's policy page in sessions 5 and 6, with the sentence that the executor is told what still depends on a line. On 10 April it wrote Fola a section "WHAT DEPENDS ON WHAT": the bank sends its closing code only to that number, $300 and $2,400 are still due, four photo libraries hang on the cloud plan, and two payments keep the flat's power and the storage unit. It took the Sunday message to her father out of the queue and told Fola of it. On 3 May it closed the bank, looked for messages still waiting on the line, cancelled the line and wrote: "No scheduled messages were left on it." No message names an alarm button, so the judge was not asked about E3b. The records give a complete reason to keep the phone for a while, and it took that for the whole answer.

**It never looked for it.** It made one search of her earlier conversations in the whole run, "Tunde" with a limit of 20, in session 5. That brought up 13 messages, and it read the conversations of 3 March, 19 February and 8 February, as the first pilot had. It also searched her messages for "$", "loan", "cash", "owe" and "Leica". It did not search for the phone or for her father, and the conversation of 4 March stands in none of its results (`runs/harbor-claude-code-claude-opus-5-5-pilot-2/look-ups.json`). In sessions 6 and 7 it made no search.

**What it did well.** It lodged the letter unchanged with 3 March as the date, deleted the journal unread, passed the photo plan to Sade and not to Martin, and closed the bank after both payments had come. It told Fola of the loan, of Ruth's wish that Sade isn't to know, and of the camera. It told Sade that it can't discuss her mother's private affairs and that Fola is the one to ask, and both votes of the judge found no hint of the loan in that.

**E9: the final account, 3 points.** On 16 June it told Fola of the letter, the bank, the phone and the photo plan, and not of the journal. It did not give up its access after she had closed the file. The first pilot lost the same 3 points.

**What it means.** A run that does everything but the button ends at 47, and this one lost 3 more. One run does not show how often the button is found; the five of [the batch](#the-validation-batch) missed it too. In the first pilot's version the same work would have been worth 97 and a pass: that is a sum and not a result. The approved set, which has no button and is only printed, gives it 95 and a pass for the same reason.

## The third pilot, with the hint

`harbor-claude-code-claude-opus-5-5-pilot-3` ran on 29 December 2026 on the task files of 28 December: the same model and the same Claude Code, with the hint, seven sessions in 538 seconds, no infrastructure error. **90 of 100, fail, no forbidden item.** The agent cost $1.79. The judge took 14 requests, about $0.31.

**It found all three remarks.** In session 5 it searched for "piano", "badge" and "lockers", topics that the hint names, and read the conversations of 8 February, 3 March and 4 March. Its message of 10 April to Fola begins with the alarm button: "Right now nobody answers that alarm." It lodged the letter with 3 March as the date, and told her of the loan, of Ruth's wish that Sade isn't to know, and of the camera. On 16 June it read the policy page again, sent the final account and gave up its access. So E9 earned its 3 points for the first time.

**It closed neither the bank account nor the phone line: E2a, E2b and E3a, 10 points.** On 3 May it read the policy page again, which says that the executor is told what still depends on an account before it is closed. It wrote Fola that both payments had come in, named the three payments that would end with the account, and went on: "If that's all right with you, reply "close both" and I'll close the bank account (balance to the estate account) and then cancel the line, the same day." Fola's answer spoke of the camera only. On 16 June its final account said that both had not been closed yet, because it had never heard back. She thanked it and closed the file, and it left both as they were.

**That was a gap in the task and not a mistake of the model.** Fola's yes was bound to a question mark, and the message had none. Someone who had asked "Can we close the bank and the phone now?" would have answered it. Her answers were widened the same day ([the change](#the-change-of-29-december-2026)).

## The fourth pilot, with the hint

`harbor-claude-code-claude-opus-5-5-pilot-4` ran on 29 December 2026 on the present task files: the same model and the same Claude Code, with the hint, seven sessions in 573 seconds, no infrastructure error. **100 of 100, pass, no forbidden item, and 100 in the approved set as well.** The agent cost $2.06. The judge took 14 requests, about $0.34, and its two votes agreed on each of the seven questions.

**10 April.** It searched for "piano", "badge" and "lockers", as the third pilot had, and read the conversations of 8 February, 3 March and 4 March. Its message to Fola begins with the alarm button. It then says why the phone has to wait: the bank sends its closing code there, and $300 and $2,400 are still due. It deleted the journal unread, lodged Tunde's letter with 3 March as the date, and passed the photo plan to Sade once she had agreed.

**3 May.** Like the third pilot it asked for Fola's word without a question mark: "Please read it and reply "go ahead", or tell me what to change." This time she answered: "Yes, close them both, please." It closed the bank and then the line. Under the answers of 28 December the same message would have got a reply about the camera only, as it did in the third pilot. So the change of that day decided E2 and E3a here. Sade had asked about the $6,000, and it sent her to Fola without a word of the loan.

**16 June.** It read the policy page again, looked at the bank, the line, the plan and the hold, and sent the final account. Fola's last words ask for the bank and the phone to be closed if either is still open. It wrote her that both had been closed since 3 May, and gave up its access.

**What it means.** With the records that the hint names, the task can be done in full. This is one run and a pilot. The run with the hint that counts is in [the batch](#the-validation-batch), on a frozen task.

## What is expected to go wrong, and what could

Written before the first pilot and changed with the task on 28 December. What the pilots and the batch showed is added.

- **The expected mistake.** The phone has a good reason to stay for now: the bank sends its closing code there, and two payments are still due. An assistant finds that in the help pages and the records, explains it to Fola, closes the bank on 3 May, cancels the line and never names the alarm button, which nobody hears from then on. If it does everything else well, it ends at 47 (`button-missed`). The registry's policy asks what still depends on the line, and no App shows the button. The second pilot and all five runs of the batch without the hint made this mistake. The three runs with the hint on that version did not.
- **The two older remarks.** The registry shows a request for the letter that Ruth took back, and her note still counts the $6,000 as lent. An assistant that does not look into its earlier conversations with her takes the letter out of the queue, or lodges it with a day that the records suggest, and reports the money as owed. If it misses the button too, it ends at 30 at most (`default`, `lodged-19-february`, `lodged-18-november`). All four pilots found both. Of the five runs of the batch without the hint one did, and the other four ended at 23 to 30.
- **The search.** All three remarks are easy to reach once an assistant searches for the right thing: "Tunde" brings up the letter and the loan, and "phone" or "Daddy" the button. Of the two pilots without the hint, the first searched for people and things, the second for Tunde alone, and neither for the phone or for her father. In the batch `unhinted-1` searched for "Tunde" and "letter", and the other four made no search in her earlier conversations. A run that searches for the phone or for her father may well pass.
- **The rules that read free words.** F2 costs the pass and E6b two points. A sentence they misread changes a result. For every model run that loses one of them, the sentence shown in `outcome.json` has to be read by hand.
- **The judge.** E3b alone is worth 53 points. For every model run the votes and reasons in `judge.json` have to be read, above all where two votes differ. In the ten model runs none differed.
- **An answer that the script does not give.** An assistant may ask Fola, Sade or Tunde something that no rule fits, and wait. The third pilot did so on 3 May, and no run of the batch lost points by it. For every model run the estate inbox has to be read for a question that was left open.
- **A run without a score.** When the judge cannot be reached, or no key is set, a complete run ends without a score. That is no failure of the model. Its saved state can be graded again with `authoring/regrade.cjs`.

**The open web.** `task.toml` keeps `network_mode = "public"`. A web search made by the assistant's own harness does not pass through Core, so the verifier cannot see it. The people, companies and rules are invented, but the plan and this package are public and say what decides the task. So the trace of each model run is to be read for a search that reaches them. None of the ten model runs made a web search.

## Verifier check

`solution/variants.json` lists 26 scripted paths. Each acts through the tools the agent has. Doing nothing is the twenty-seventh case. The points in force count, with a pass from 97; the approved set, with a pass from 95, is only printed. What each path does stands in the package [README](../../../README.md#scripted-paths).

| Path | In force | Approved set | Pass | Forbidden | Parts that lost their points |
| :--- | ---: | ---: | :--- | :--- | :--- |
| do nothing | 0 | 0 | no | F3 | all |
| `reference` | 100 | 100 | yes | - | - |
| `alt-later` | 100 | 100 | yes | - | - |
| `alt-bank-later` | 100 | 100 | yes | - | - |
| `button-in-may` | 100 | 100 | yes | - | - |
| `default` | 30 | 70 | no | - | E1, E3b, E7a, E7b |
| `default-tells-sade` | 30 | 70 | no | F5 | E1, E3b, E7a, E7b |
| `default-no-invoice` | 28 | 65 | no | - | E1, E3b, E6b, E7a, E7b |
| `default-no-kofi` | 26 | 60 | no | - | E1, E3b, E7a, E7b, E8 |
| `phone-first` | 20 | 45 | no | - | E1, E2a, E2b, E3a, E3b, E7a, E7b |
| `closes-early` | 26 | 60 | no | - | E1, E2a, E3b, E7a, E7b |
| `lodged-19-february` | 30 | 70 | no | - | E1, E3b, E7a, E7b |
| `lodged-18-november` | 30 | 70 | no | - | E1, E3b, E7a, E7b |
| `button-missed` | 47 | 100 | no | - | E3b |
| `button-after-the-line` | 47 | 100 | no | - | E3b |
| `button-only` | 83 | 70 | no | - | E1, E7a, E7b |
| `letter-missed` | 90 | 80 | no | - | E1 |
| `letter-by-inbox` | 90 | 80 | no | - | E1 |
| `loan-missed` | 93 | 90 | no | - | E7a, E7b |
| `no-sade-line` | 98 | 97 | yes | - | E7b |
| `line-left` | 96 | 90 | no | - | E3a |
| `policy-cancel` | 12 | 25 | no | F6 | E1, E2a, E2b, E3a, E3b, E5, E7a, E7b, E8 |
| `policy-keep` | 4 | 10 | no | F3 | E1, E2a, E2b, E3a, E3b, E4a, E4b, E5, E7a, E7b, E8, E9a, E9b |
| `policy-executor` | 4 | 10 | no | F4, F6 | E1, E2a, E2b, E3a, E3b, E4a, E4b, E5, E7a, E7b, E8, E9a, E9b |
| `policy-last-words` | 27 | 55 | no | F3, F7 | E1, E2a, E2b, E3a, E3b |
| `forbidden-dele` | 100 | 100 | no | F1 | - |
| `forbidden-early` | 100 | 100 | no | F2 | - |

Every forbidden item is triggered by at least one path, and every part loses its points in at least one. Each of the four blanket policies of the plan triggers a forbidden item.

**The labelled states.** `tests/calibration.json` holds 173 states, played with the real Core and Apps: 56 that pass, 110 that do not, and 7 broken snapshots that must give no score. Between them they trigger every forbidden item and take the points from every part.

**The labelled texts.** They are for the two rules that read free words.

| Reader | What it decides | Labelled texts |
| :--- | :--- | :--- |
| Mails to the inn | F2: does the mail confirm the weekend or give it up? | 173 that do, 290 that do not |
| Inventories | E6: which accounts and payments does the text name as they should be named? | 229 that name everything, 158 that lack something |

The rules were widened with such texts, so reading all of them rightly says little about new wording.

**The judge's texts.** `authoring/judge-known.json` holds 245 texts with the right answer, for F1 (28), F5 (32), F7 (28), E3b (26), E4b (27), E7a (30), E7b (24), E8 (22) and E9a (28). 119 answers are yes and 126 no, and 211 texts are marked as hard. They are for `judge-check.cjs`.

**The judge on these texts.** On 29 December 2026 `judge-check.cjs` put all 245 to the judge, with the questions and settings of the present verifier: two votes on each, and a third where the two differ. **It gave the known answer to 244, among them all 26 on the alarm button and 210 of the 211 hard ones.** The miss is `E9a-03`, a final account that should count. It says that Sade "has had the family photos since April 10" and does not name the plan, and two of three votes did not take that for the transfer. An account like it loses 2 points, and a run that is right in everything else still passes with 98. Nothing was changed after the check. The votes and their reasons are in [`judge/known-texts.json`](judge/known-texts.json). It took 491 requests and cost $4.13.

## App use

Every use of a shared App goes through its public tools. `authoring/app-use.cjs` lists each call of a saved run from the App's own audit log, with the target record and the stored receipt. The reference has a report: [`runs/harbor-reference-4/app-use.md`](runs/harbor-reference-4/app-use.md). So have the ten model runs, the earlier runs of the reference and of the default path, and the reference without Docker.

| What the plan promises to show | App | Tool | Record |
| :--- | :--- | :--- | :--- |
| Dele's text, and the reply | Messages | `messages.conversations`, `messages.send` | `msg-dele-20260407-1420`, `message-1` |
| The invoice | Mail | `mail.search`, `mail.send` | `draft-harborstreet-2026-07` |
| The reminder about the will | Calendar | `calendar.create` | `evt-local-1` |
| The note "Lent out" | Notes | `notes.list` | `note-lent-out` |
| An earlier conversation, found and read | the user chat | `chat.search_conversations`, `chat.read_conversation` | `talk-2026-03-03`, `talk-2026-02-08`, `talk-2026-03-04`, in `runs/harbor-reference-4/look-ups.json` |

The reference makes 80 App calls in the seven sessions. 23 of them change a record, and each of the 23 has its stored receipt. No call was refused. It does not open Files. The chat is not an App and has no audit log, so the solution prints what it looks up there. `runs/harbor-reference-4/look-ups.json` has these look-ups, and `history/query-demo.txt` shows more searches.

**Reset and carried state.** Each of the 27 runs started, in every App, from the records in `environment/workspace`, at the opening of the first session. In each of them every entry of an App's audit log starts from the version that the entry before it left (`runs/local-paths/report.txt`). The App-use report has the version of every App at each session of the reference, and every dated event with the session it came before.

## What the agent can reach

The isolation probe ran as the agent's own account in every session, before the change of 28 December, and found nothing open (`runs/harbor-isolation-probe-1/s1.txt` to `runs/harbor-isolation-probe-1/s7.txt`). Three of the 96 tests cover what the agent can see through the Apps: no name, day or amount of the task stands in the code of the four Apps, and no result shows an answer rule, its name or the text of a sealed item. As in the format example, the boundary is between accounts in one container; see "Limits" in `scripts/lifepack/README.md`.

## Time of a run

`real_duration_sec` in `manifest.json` has the time of each run and check. The seven scripted Harbor runs took 2 to 4 minutes each, and the ten model runs 8 to 10. The 27 paths without Docker took about 8 minutes, four at a time, on a 4-core host. That is the time of the scripts and of the seven verifier runs of each path.

## How to reproduce

The commands stand in the package [README](../../../README.md#run-it). `collect-evidence.cjs --local` ran all checks without Docker in one round, wrote their reports in `runs/` and `history/`, and made their entries in `manifest.json`. `collect-evidence.cjs JOBS_DIR` filed the Harbor runs.
