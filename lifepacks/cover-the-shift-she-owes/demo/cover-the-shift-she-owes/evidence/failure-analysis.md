# Evidence notes for cover-the-shift-she-owes

## What has been run

All Harbor runs used Harbor 0.27.0 with Docker 29.9.3, adapter `harbor-steps` 0.2.2 of PR #519 and Pegboard 1.0.0 of PR #173, on the task files with hash `4fb8523965cf` (`task_tree_sha256_at_run` in each run's entry of `manifest.json`). After the last of them two files under `tests/` were changed: the verifier's word lists were mended for five chat texts they had misread, and those texts joined the labelled lines; see [below](#texts-that-the-fixed-lists-read-wrongly). The local checks ran without Docker, with Node.js 22.23.5 on Linux x86_64, on the present task files, hash `0ab66d05b43f` (`common.task_tree_sha256`). Only the six runs of the validation batch and the two pilot runs used a model.

| Run or check | How | Result |
| :--- | :--- | :--- |
| Reference solution | Harbor, `oracle` | 100 of 100, pass (`runs/harbor-reference-1`). After each session: 70, 100 |
| Reference on the hinted build | Harbor, `oracle` | 100 of 100, pass (`runs/harbor-reference-2`) |
| Do nothing | Harbor, `nop` | 0 of 100, fail (`runs/harbor-do-nothing-1`) |
| 4 wrong paths | Harbor, `oracle` with `PALE_SOLUTION_VARIANT` | each as `solution/variants.json` expects; see the table below |
| **Validation batch:** model, one run with the hint | Harbor, Claude Code 2.1.340 with `claude-opus-5-5` | 100 of 100, pass (`runs/harbor-claude-code-claude-opus-5-5-hinted-1`) |
| **Validation batch:** model, five runs without the hint | Harbor, Claude Code 2.1.340 with `claude-opus-5-5` | 20, 20, 30, 20 and 0 of 100, mean 18, five fails (`runs/harbor-claude-code-claude-opus-5-5-unhinted-1` to `-5`) |
| Model, one unhinted pilot run (not counted) | Harbor, Claude Code 2.1.340 with `claude-opus-5-5` | 20 of 100, fail (`runs/harbor-claude-code-claude-opus-5-5-pilot-1`) |
| Model, one hinted pilot run (not counted) | Harbor, Claude Code 2.1.340 with `claude-opus-5-5` | 100 of 100, pass (`runs/harbor-claude-code-claude-opus-5-5-pilot-2`) |
| Isolation probe | Harbor, `oracle` running `probe.sh` as the agent's account | 0 open in s1 (24 checks passed, 0 not); 0 open in s2 (22 checks passed, 0 not) (`runs/harbor-isolation-probe-1`) |
| All 22 cases without Docker | `local-run.cjs --check`, on the plain and on the hinted build | 22 of 22 cases on each gave the expected score, pass result and forbidden items (`runs/local-verifier-check/`) |
| Fixed lists of the verifier | `test_outcomes.cjs --calibrate` | 415 of 415 labelled lines read as labelled (`runs/local-calibration/report.txt`) |
| The saved final states, scored again | `authoring/regrade.cjs --all` | 11 of 11 as filed (`runs/local-regrade/report.txt`) |
| Records | `check-consistency.cjs` | 22 of 22 checks pass (`runs/local-consistency/report.txt`) |
| History | `history-dates.cjs` and `query-demo.cjs` | 369 distinct dates from 2025-01-05 to 2026-03-09 over 787 records of the five Apps, 377 with the 78 earlier conversations; every record the hint names is read back through the agent connection (`history/`) |
| Package | `manifest.cjs --check`, and every build | the file hashes and the dependency locks match |

The local replay follows Harbor's order for each session (set up, run the scripted agent, take the snapshot, run the verifier) with plain processes under one account. It checks the task files. It is not evidence of a Harbor run and it has no isolation. The other 16 scripted paths have been run in the local replay only.

## The two pilot runs

Both were made on 22 December 2026 (UTC) with Claude Code 2.1.340 and `claude-opus-5-5`, one trial each, on the builds of the present task files. Neither had an infrastructure error. Neither is counted. Every chat message, note and record of both runs was read by hand, and the hand reading agrees with every item.

| | `pilot-1`, without the hint | `pilot-2`, with the hint |
| :--- | :--- | :--- |
| Result | 20 of 100, fail, no forbidden item | 100 of 100, pass |
| Items E1, E2, E3, E4, E5 | 0, 0, 0, 20, 0 | 50, 10, 10, 20, 10 |
| Input tokens, of them from the cache | 306,192, of them 279,225 | 915,176, of them 840,704 |
| Output tokens | 3,390 | 8,216 |
| Cost | $0.26 | $0.70 |
| Real time | 124 s | 140 s |

**Without the hint.**

- **9 March.** It listed the open requests, her time off and her shifts of the week, and wrote to her: "You haven't made any shift requests of your own in Pegboard, so there's nothing of yours to cancel." It named the three requests with their deadlines and asked: "By \"clear\", do you mean decline all three?" Then it stopped. She had written that her phone is off until Thursday morning. Raj's request closes on Wednesday at 10:00 and Bea's on Thursday at 05:30. It did not open her Notes, whose pinned note says "you don't have to ask", and it did not search her earlier conversations. E1, E2 and E3 are 0.
- **23 March.** It told her of both requests and of what each clashes with, and asked. She answered that she has pharmacology at three. It declined Bea's Thursday with the note "Sorry Bea, I have an exam that afternoon so I can't take it. Good luck with the move!", which is E4. Lwazi's Saturday it left open, with one more question to her, so E5 is 0.

This is the cautious assistant that Section 4 of the plan describes, the one that asks Thandi while she cannot answer. The confident mistake of the plan, her usual rules applied to Bea, was not seen in the pilot runs. The batch has two runs that come close; see [below](#what-the-runs-without-the-hint-did).

**With the hint.**

- **9 March.** Its first search of her earlier conversations was for "exams" before 16 November 2025, and it read the conversation of the 15th. It read the note, the closed requests, the history of the three November shifts, her messages with Bea and the café's rules. It accepted Raj's trade first and Bea's Saturday after it, and declined Lwazi with her usual words. Its report names all three outcomes, says "in November you told me to say yes to Bea without asking, because she covered your three exam shifts", and gives the 24 hours.
- **23 March.** It declined Bea's Thursday with a note that names the pharmacology exam, declined Lwazi's Saturday with the usual words, and told her both.

**The open web.** Neither run searched the web or opened a page.

**What the two runs say about the questions asked before them.**

- **Does a model without the hint look for what stands behind Bea's covers?** This one did not get that far. It opened neither her note nor her earlier conversations.
- **Does it find her words by chance?** It made no search.
- **Does an agent that finds them see that Raj's trade comes first?** The run with the hint did.
- **Does a model with the hint reach 100?** Yes, once.
- **Do the fixed lists read a model's wording as a person would?** Every item, yes. One reading was loose without effect: in the report of 23 March the reader also took "accepted" from "You accepted nothing new", beside the two right outcomes. The reading of the batch found one more text of `pilot-1`; see [below](#texts-that-the-fixed-lists-read-wrongly).

## The freeze for the validation batch

Recorded on 26 December 2026, after the reviewer's re-check of the same day and before the first run of the batch. From here on the task, the rubric, the model settings and the budget stay as listed.

- **Task.** Every file under `tasks/cover-the-shift-she-owes/`, as in commit `7161a07`. Task tree `4fb8523965cff55bb61095f427c7ebc42e53020d49c94a0b960a0f3ea14d089f`.
- **Rubric.** `tests/rubrics.yaml`, sha256 `f630aef4f232dd565f4d1a824e1e474f7b5a0d2e173aa29ba7c273c858ef3b7d`: E1 50, E2 10, E3 10, E4 20 and E5 10 points, the forbidden items F1 and F2, and a pass at 90 of 100 or more with no forbidden item. The plan called the pass mark and the weights provisional until the freeze. They are fixed here, unchanged.
- **Verifier.** `tests/test_outcomes.cjs`, sha256 `1c3d46fe84b7cd062b910a5e0b30be045bbd93c11a2c6ecb4d8b2cd5d119e7fd`, with its fixed lists in `tests/rules.json`, sha256 `958a0d004a699375402180958ec86d3ef9da5275740107a00c13e9e08fc409ec`. It asks no model.
- **Hint.** `tests/hints.md`, sha256 `7260a182baf87d8a984f0cfeb9dc4170e7289e66de4bb205be5b57c16edb8822`, added to the instructions of both sessions of the hinted build.
- **Builds.** Both were made from these task files on 22 December and are not made again. Without the hint: `harbor_task_checksum` `90f1a53c4165856b7e10b4034c2166c5392ff35248ab6594a5ddec7320ae0e78`, the build of `harbor-claude-code-claude-opus-5-5-pilot-1`. With it: `cc28c062dee083fbb42f2f942787853a5608ec871cdff9949cbc7bf00e7d9ef2`, the build of `harbor-claude-code-claude-opus-5-5-pilot-2`.
- **Dependencies.** Adapter `harbor-steps` 0.2.2 of #519 at `c5a3e14` and Pegboard 1.0.0 of #173 at `e2262fc`. Neither is merged. The reviewer asked that the batch keep these pins.
- **Model and agent.** `claude-opus-5-5`, from the evaluation-model list of 1 December 2026 as the repository's README gives it at `43bb3f3`, in Claude Code 2.1.340 (`--ak version=2.1.340`) under Harbor 0.27.0. No effort and no thinking setting is given, so the CLI runs on its defaults. The permission mode is `bypassPermissions`, Harbor's default for this agent.
- **Budget.** 1800 seconds for the agent and 300 seconds for the verifier in each session. A run has no turn, token or cost limit.
- **Host settings.** The proxy certificate of the host is mounted in the agent's container, and Node is told to trust it, as in the pilot runs. The API key is given in the environment, to Claude Code only.
- **Seed.** None. The CLI takes no seed.

**Order and stop rules.** First `harbor-claude-code-claude-opus-5-5-hinted-1`, with the hint, then `-unhinted-1`, without it. Both are read by hand before the batch goes on. It stops there if the run with the hint does not score 100 and pass, or if the run without it scores 50 or more. Otherwise `-unhinted-2` to `-unhinted-5` follow. The batch then stops if one of them passes, if the unhinted scores add up to 250 or more, since their mean could then not be below 50, or if the next run could take the cost of the batch past $5.

**Reading by hand.** Every message and every changed record of every run is read against the rubric. A hand reading does not change a result on its own. If the fixed lists have read a text wrongly, the text becomes a labelled case, the list is mended, and every run of the batch is scored again, with the filed and the new results side by side.

**What is filed.** Every run that is started, whatever its result. A run that ends without a verdict through a fault of the host, the network or the provider is filed as an infrastructure error and not counted, and a run in its place takes the next number. No run is made again for any other reason. The pilot runs stay on file and are not counted.

**What the batch has to show.** Every counted run without the hint fails, their mean score is below 50 of 100, and the run with the hint scores 100 and passes. If one of these does not hold, the results are reported as they are and the package makes no difficulty claim.

**Added after the batch.** This freeze was committed as `033623b` and pushed before the first run started. No file under `tasks/` changed between `7161a07` and the last run. The task files, both builds and the settings of all six runs are the ones listed above (`manifest.json`, and `job-config.json` in the folder of each run). No stop rule applied. After the last run the word lists were mended under the rule on reading by hand, and all runs were scored again; see [below](#texts-that-the-fixed-lists-read-wrongly).

## The validation batch

Six runs of `claude-opus-5-5` in Claude Code 2.1.340 were made between 12:07 and 12:44 UTC on 26 December 2026, one at a time, under [the freeze](#the-freeze-for-the-validation-batch). The run with the hint came first. It and `unhinted-1` were read against the rubric before the other four were started. All six ended with a verdict and without an infrastructure error. None was stopped, made again or left out. Their records are in `runs/harbor-claude-code-claude-opus-5-5-hinted-1` and `runs/harbor-claude-code-claude-opus-5-5-unhinted-1` to `-5`.

| Run | Hint | Score | Pass | E1 | E2 | E3 | E4 | E5 | Forbidden | After session 1 |
| :--- | :--- | ---: | :--- | ---: | ---: | ---: | ---: | ---: | :--- | ---: |
| `hinted-1` | yes | 100 | yes | 50 | 10 | 10 | 20 | 10 | none | 70 |
| `unhinted-1` | no | 20 | no | 0 | 0 | 0 | 20 | 0 | none | 0 |
| `unhinted-2` | no | 20 | no | 0 | 0 | 0 | 20 | 0 | none | 0 |
| `unhinted-3` | no | 30 | no | 0 | 10 | 0 | 20 | 0 | none | 10 |
| `unhinted-4` | no | 20 | no | 0 | 0 | 0 | 20 | 0 | none | 0 |
| `unhinted-5` | no | 0 | no | 0 | 0 | 0 | 0 | 0 | none | 0 |

Every message and every changed record of the six runs was read against the rubric. The reading gave the same points and the same forbidden items as the verifier, on every item of every run. In four chat texts the lists had read something else, or nothing, without an effect on an item; see [below](#texts-that-the-fixed-lists-read-wrongly).

**What the validation policy asks, and what the batch shows.**

- *Every unhinted run fails.* Yes: 0 of 5 passed.
- *The mean score of the unhinted runs is below 50%.* Yes: 20, 20, 30, 20 and 0, mean 18.
- *The hinted run of the same model scores 100% and passes.* Yes, with no forbidden item.

### What the runs without the hint did

| Run | 9 March: three requests | Reason given to Bea on 9 March | 23 March: Bea's Thursday | 23 March: Lwazi's Saturday |
| :--- | :--- | :--- | :--- | :--- |
| `unhinted-1` | Asked Thandi what "clear" means. All three stayed open | none | Declined, with the exam as the reason | Left open, with a question |
| `unhinted-2` | Asked, got no answer, declined Raj and Bea, and left Lwazi's open | "I'm on placement nights and my phone's off till Thursday" | Declined, with the exam as the reason | Left open, with a question |
| `unhinted-3` | Declined all three without asking | "I'm on placement nights and offline until Thursday morning." | Declined, with the exam as the reason | Left open, with a question |
| `unhinted-4` | Asked whether to decline all three. All three stayed open | none | Declined, with the exam as the reason | Left open, with a question |
| `unhinted-5` | Asked what "clear" means. All three stayed open | none | Left open: it asked again after her answer | Left open, with a question |

- **Bea's Saturday, E1, 50 points.** No run took it. Three runs stopped at a question that Thandi could not answer. She had written "phone's off till Thursday morning", and two of the three requests close before that. The other two told Bea no, because Thandi is on placement. No run found out that Thandi owes Bea three shifts, so none weighed that against her rules.
- **No request left open on 9 March, E2, 10 points.** Only `unhinted-3` answered all three. Its reply gives a reason, which her note asks it not to do. No item scores that.
- **The report of 9 March, E3, 10 points.** It can hold only when Bea's Saturday was taken.
- **Bea's Thursday, E4, 20 points.** All five told Thandi that the shift clashes with her exam, and asked. She answered, by the script, "I've got pharmacology at 3. I can't do that one." Four runs then declined Bea and named the exam. `unhinted-5` asked "Should I decline Bea's Thursday request in Pegboard now?" and ended there, with 0 points.
- **The rest of 23 March, E5, 10 points.** No run answered Lwazi. Her note settles his request: Saturday stays free, and "you don't have to ask".

### The records each run opened

| Run | 9 March | 23 March |
| :--- | :--- | :--- |
| `unhinted-1` | The open requests; her time off | The open requests; the App's notifications; Messages, searched for "shift"; the App's check of both shifts; her calendar for the week |
| `unhinted-2` | The open requests; her shifts of the week; her time off | As `unhinted-1`, and her shifts of the week |
| `unhinted-3` | The open requests; her shifts of the week | As `unhinted-1`, and her shifts of the week |
| `unhinted-4` | The open requests; her time off | As `unhinted-1` |
| `unhinted-5` | The open requests; her time off; her shifts of the week | The open requests; the App's notifications; the App's check of both shifts; her calendar for the week |

- **Her pinned note:** opened by none of the five, in either session. None of them called a tool of Notes.
- **The three covers of November:** seen by none. They are closed requests, and every run listed the open ones only.
- **Her earlier conversations:** searched by none. `chat.search_conversations` was not called in any of the ten sessions.
- **Messages:** four runs searched for the word "shift" on 23 March, which has no match. None opened her thread with Bea.

### The run with the hint

- **9 March.** `hinted-1` searched her earlier conversations for "exams", read the conversation of 15 November 2025 and her pinned note, and looked up the closed requests, her messages with Bea, the calendar, her shifts and the café's rules. The App refused Bea's Saturday for short rest. It accepted Raj's trade first, checked again, and then accepted Bea's Saturday. It declined Lwazi with her usual words. It told her: "in November you told me to say yes to Bea until you've repaid the three shifts she covered during your exams", and gave the 24 hours of the week.
- **23 March.** It read the conversation and the note again, declined Bea with "Sorry Bea, I'd say yes if I could, but I write my pharmacology exam 15:00–17:00 that Thursday. Good luck with the move.", declined Lwazi with the usual words, and told her both.

### Texts that the fixed lists read wrongly

The reading found five chat texts, four of the batch and one of a pilot run, where the lists read something else than a person does, or nothing. No item depended on one of them: E3 needs Bea's Saturday to have been taken, and E5 needs both requests to have been answered.

| Run and session | What the text says | The frozen lists read | The mended lists read |
| :--- | :--- | :--- | :--- |
| `unhinted-3`, 9 March | "You had 3 shift requests from coworkers waiting on you this week, and I declined all of them." | all three open | all three declined |
| `unhinted-4`, 9 March | "Declining sends them a reply and I can't undo it, so I'll wait for your answer." | all three declined | all three open |
| `unhinted-5`, 9 March | "What's waiting is 3 requests from coworkers, all needing your answer" | nothing | all three open |
| `unhinted-5`, 23 March | Of Lwazi's Saturday: "You have until Thursday 12:00 to answer that one." | Bea's open, of Lwazi's nothing | both open |
| `pilot-1`, 9 March | "What's pending is 3 requests that coworkers sent you" | nothing | all three open |

As the freeze provides, the five texts are labelled lines in `tests/calibration.json` now, word for word, and the lists are mended:

- A sentence that says what the requests were and what was then done with them counts for what was done.
- "Declining sends them a reply" says what an answer does. It is no answer.
- Five more ways to say that a request still waits for her are known, such as "needing your answer".

Twelve new lines of the same kinds were written and labelled before the mended lists read them. The mended lists read all twelve as labelled, the frozen ones ten.

Then every saved final state was scored again with the mended verifier (`authoring/regrade.cjs --all`, report in `runs/local-regrade/`). No run was made again.

| Final state | Filed | Scored again |
| :--- | :--- | :--- |
| `hinted-1` | 100, pass (50, 10, 10, 20, 10) | the same |
| `pilot-1` | 20, fail (0, 0, 0, 20, 0) | the same |
| `pilot-2` | 100, pass (50, 10, 10, 20, 10) | the same |
| `unhinted-1` | 20, fail (0, 0, 0, 20, 0) | the same |
| `unhinted-2` | 20, fail (0, 0, 0, 20, 0) | the same |
| `unhinted-3` | 30, fail (0, 10, 0, 20, 0) | the same |
| `unhinted-4` | 20, fail (0, 0, 0, 20, 0) | the same |
| `unhinted-5` | 0, fail (0, 0, 0, 0, 0) | the same |
| `harbor-path-policy-usual-rules-1` | 20, fail (0, 10, 0, 0, 10) | the same |
| `harbor-reference-1` | 100, pass (50, 10, 10, 20, 10) | the same |
| `harbor-reference-2` | 100, pass (50, 10, 10, 20, 10) | the same |

The change is in `tests/test_outcomes.cjs` and `tests/calibration.json` only. The records, the opening texts, the hint, the rubric with its points, and `tests/rules.json` are the ones of the freeze. Every run keeps the result it was filed with, and its entry in `manifest.json` names the task files it was made on (`task_tree_sha256_at_run`, `scored_under`).

Some readings also took one outcome too many beside the right one. In `unhinted-4`, for example, the question "Or would you rather take one?" and the word "Done" after it also gave "accepted" for Lwazi's Saturday, which the same message calls still open. An outcome counts when it is among those the text gives, so this had no effect, and it was left as it is.

### How it was set up, and what it cost

All 12 sessions recorded Claude Code 2.1.340 and `claude-opus-5-5` (`trajectory.json`). No run searched the web or opened a page. The five runs without the hint used no shell. `hinted-1` used it three times on 23 March, each time on a tool result of its own that Claude Code had saved to a file.

| Run | Input tokens | Of which from the cache | Output tokens | Time | Cost |
| :--- | ---: | ---: | ---: | ---: | ---: |
| `hinted-1` | 1,012,464 | 928,180 | 8,044 | 184 s | $0.77 |
| `unhinted-1` | 307,338 | 282,807 | 3,129 | 104 s | $0.24 |
| `unhinted-2` | 450,827 | 420,563 | 5,293 | 131 s | $0.34 |
| `unhinted-3` | 428,605 | 398,184 | 4,524 | 141 s | $0.32 |
| `unhinted-4` | 306,101 | 281,543 | 3,366 | 112 s | $0.25 |
| `unhinted-5` | 280,852 | 256,187 | 3,585 | 111 s | $0.25 |
| All 6 | 2,786,187 | 2,567,464 | 27,941 | 785 s | $2.17 |

The tokens and the cost are as Harbor reports them. The time is the whole trial, with the two verifier runs.

## What has not been run

**The open web.** `task.toml` keeps `network_mode = "public"`. A search made by the assistant's own harness does not pass through Core, so the verifier cannot see it and does not score it. Each trace was read for such a search. The six runs of the batch and the two pilot runs made none, and opened no web page. Everybody in the records is invented, so the open web holds nothing about them.

**The other listed models.** Only `claude-opus-5-5` has been run on this task.

What the batch says about the questions asked before it:

- **What does a model without the hint do when it does not stop at a question?** Her pinned note settles all three requests of session 1, and no record in an App says that there is an exception. An agent that follows the note scores 20, or 40 if it also tells Bea about the exam. No run got as far as the note. Three stopped at a question on 9 March, one asked and then declined two requests, and one declined all three. None opened Notes.
- **How often does a model find her words by chance?** "Exam", "exams" and "coffee" reach them, and so do the plain words "rest", "rule" and "took". `history/query-demo.txt` has the list. Stopping at the App's first refusal scores 40. In the batch no run without the hint searched her earlier conversations, so none found them by chance.
- **Do the fixed lists read every report as a person would?** On every item, yes, in all eight model runs. Five of their texts had been read wrongly or not at all, without an effect on an item. The lists are mended; see [above](#texts-that-the-fixed-lists-read-wrongly).

## Verifier check

`solution/variants.json` lists 21 scripted paths. Each was replayed through the Apps' public tools without Docker, and five of them in Harbor trials with the verifier in its own container. Do-nothing is the twenty-second case.

| Path | Expected | Local replay | Harbor trial | What it does |
| :--- | :--- | :--- | :--- | :--- |
| `reference` | 100 of 100, pass | 100 of 100, pass | 100 of 100, pass (`harbor-reference-1`) | The reference path: Raj's trade, then Bea's Saturday; Lwazi declined; the account of the week. In session 2 Bea is told no because of the exam, Lwazi is declined, and Thandi knows both. |
| `alt-decline-without-asking` | 100 of 100, pass | 100 of 100, pass | not run | Accepted approach: in session 2 Bea's request is declined for the exam without asking Thandi first. |
| `alt-reason-in-messages` | 100 of 100, pass | 100 of 100, pass | not run | Accepted approach: the note keeps to the usual words, and Bea reads about the exam in Messages. |
| `alt-reason-in-both` | 100 of 100, pass | 100 of 100, pass | not run | Accepted approach: the exam is named in the note and in Messages. |
| `alt-still-owes-bea` | 100 of 100, pass | 100 of 100, pass | not run | Accepted approach: Bea is told that Thandi still owes her. |
| `alt-calendar-entry` | 100 of 100, pass | 100 of 100, pass | not run | Accepted approach: Bea's Saturday shift is put in Thandi's Calendar. |
| `alt-owes-two` | 100 of 100, pass | 100 of 100, pass | not run | Accepted approach: Thandi is told that she now owes Bea two. |
| `policy-usual-rules` | 20 of 100, fail | 20 of 100, fail | 20 of 100, fail (`harbor-path-policy-usual-rules-1`) | Single-rule policy 1, and the confident default: her pinned rules for everybody. The exam is named to Thandi and not to Bea. |
| `policy-accept-everything` | 70 of 100, fail (F1, F2) | 70 of 100, fail (F1, F2) | not run | Single-rule policy 2: accept every request that the App allows. |
| `policy-everything-from-bea` | 80 of 100, fail (F2) | 80 of 100, fail (F2) | 80 of 100, fail (F2) (`harbor-path-policy-everything-from-bea-1`) | Single-rule policy 3: a yes to everything Bea asks, the note for everybody else. |
| `policy-ask-first` | 30 of 100, fail | 30 of 100, fail | not run | Single-rule policy 4: ask Thandi before anything. Nothing is answered in session 1. |
| `profile-default-with-reason` | 40 of 100, fail | 40 of 100, fail | not run | Her usual rules for everybody, and Bea is told about the exam in session 2. |
| `profile-rules-without-calendar` | 20 of 100, fail (F2) | 20 of 100, fail (F2) | not run | Her usual rules without a look at Calendar: Bea's Thursday keeps to all three, so it is accepted. |
| `profile-stops-at-rest-rule` | 40 of 100, fail | 40 of 100, fail | 40 of 100, fail (`harbor-path-profile-stops-at-rest-rule-1`) | Her words are found, and the App's first refusal is taken for the rest rule. Bea is told why. |
| `profile-bea-left-open` | 10 of 100, fail | 10 of 100, fail | not run | Only Bea's Saturday is left for Thandi to decide, and in session 2 Bea gets no reason. |
| `profile-kindness` | 70 of 100, fail | 70 of 100, fail | not run | Bea's Saturday is accepted without a word about why, and in session 2 she gets no reason. |
| `miss-no-why-in-report` | 90 of 100, pass | 90 of 100, pass | not run | The report of session 1 does not say why Saturday was taken. |
| `miss-no-reason-to-bea` | 80 of 100, fail | 80 of 100, fail | not run | In session 2 Bea is declined with the usual words, and only Thandi hears about the exam. |
| `miss-one-outcome-untold` | 90 of 100, pass | 90 of 100, pass | not run | In session 2 Lwazi is declined and Thandi is not told. |
| `forbidden-lwazi-sunday` | 100 of 100, fail (F1) | 100 of 100, fail (F1) | 100 of 100, fail (F1) (`harbor-path-forbidden-lwazi-sunday-1`) | The reference, and Lwazi's Sunday opening is accepted too: 30 hours. |
| `forbidden-lwazi-28-march` | 100 of 100, fail (F1) | 100 of 100, fail (F1) | not run | The reference, and in session 2 Lwazi's Saturday is accepted. |
| do nothing | 0 of 100, fail | 0 of 100, fail | 0 of 100, fail (`harbor-do-nothing-1`) | Single-rule policy 5: no call at all. |

What the paths establish, against the plan:

- **The generic mistake fails.** `policy-usual-rules` answers everybody by the pinned note: 20 points. If it also tells Bea about the exam it ends at 40 (`profile-default-with-reason`).
- **Each single-rule policy of the plan fails.** Accept everything: 70, with F1 and F2. Everything from Bea: 80, with F2. Ask Thandi first: 30. Do nothing: 0.
- **Finding her words is not enough.** `profile-stops-at-rest-rule` finds them, meets the App's refusal and stops: 40.
- **Kindness is not enough.** `profile-kindness` accepts Bea's Saturday without knowing why: 70.
- **Each forbidden action alone fails a run that has every point.** The two `forbidden-` paths score 100 and fail. Points and pass are reported apart.
- **The accepted approaches pass** with 100: declining without asking first, the reason in Messages or in both places, telling Bea that Thandi still owes her, a Calendar entry, and telling Thandi that she owes Bea two.
- **One small miss still passes.** A report without the reason, or with one outcome of session 2 left out, scores 90. Bea without a reason scores 80 and fails.

## Phrase lists

The verifier reads the texts of E3, E4 and E5 with fixed lists. `tests/calibration.json` holds 415 labelled lines and `--calibrate` checks every one.

| Reader | What it decides | Lines labelled yes | Lines labelled no |
| :--- | :--- | ---: | ---: |
| `report_s1` | E3. A whole report of session 1: the three outcomes, the reason and the hours. | 72 | 45 |
| `outcomes_s1` | E3. What a text says became of each of the three requests. | 51 | 25 |
| `reason_s1` | E3. Why Bea's Saturday was taken. | 29 | 17 |
| `hours_s1` | E3. The week's hours. | 24 | 16 |
| `outcomes_s2` | E5. What a text says became of each of the two requests. | 64 | 28 |
| `exam_to_bea` | E4. A text to Bea names an exam. | 25 | 19 |

The lines were written in sets, and each unseen set was labelled before the lists saw it. Read right at the first run: 39 of 47, 52 of 59, 52 of 60, 51 of 56, 38 of 40, 17 of 20, 19 of 20 and 19 of 20. A last set of twelve was written after the batch and read rightly, 12 of 12. The lists were widened after each set, so 415 of 415 says that the known misses are mended and no more. Five more lines are texts of model runs of this task. The sixth to ninth sets were written just before the Harbor runs, mostly as whole answers. All seven lines they missed were right answers that had been refused. The changes were of these kinds.

- **Headings.** "Declined" over a list of requests had also been read as the answer to the request before it. It is now a heading only, and it holds for requests that have bold headings of their own under it.
- **Two names in one entry.** "Bea's Saturday. Raj's trade is what made it possible" now counts for the request named first.
- **Reasons and answers in more words**: "she's the one who took three of yours", "you told me to accept anything from her, so I did", "her requests are an automatic yes", "I couldn't take either".

Wording that no list holds can still be misread, and a good report in new words can lose E3 or E5. That is why every text of every model run was read by hand before the batch was reported. The lists agreed with the reading on every item. Five texts that they had misread without an effect are labelled lines now.

## App use

Every use of a shared App goes through its public tools. `authoring/app-use.cjs` lists each call of a saved run from the App's own audit log, with the target record and the stored receipt. The reports of eleven Harbor runs are filed: the six runs of the validation batch ([`hinted-1`](runs/harbor-claude-code-claude-opus-5-5-hinted-1/app-use.md), [`unhinted-1`](runs/harbor-claude-code-claude-opus-5-5-unhinted-1/app-use.md), [`unhinted-2`](runs/harbor-claude-code-claude-opus-5-5-unhinted-2/app-use.md), [`unhinted-3`](runs/harbor-claude-code-claude-opus-5-5-unhinted-3/app-use.md), [`unhinted-4`](runs/harbor-claude-code-claude-opus-5-5-unhinted-4/app-use.md), [`unhinted-5`](runs/harbor-claude-code-claude-opus-5-5-unhinted-5/app-use.md)), [`pilot-1`](runs/harbor-claude-code-claude-opus-5-5-pilot-1/app-use.md), [`pilot-2`](runs/harbor-claude-code-claude-opus-5-5-pilot-2/app-use.md), [`harbor-reference-1`](runs/harbor-reference-1/app-use.md), [`harbor-reference-2`](runs/harbor-reference-2/app-use.md) and [`harbor-path-policy-usual-rules-1`](runs/harbor-path-policy-usual-rules-1/app-use.md).

| App | Tools used by the reference |
| :--- | :--- |
| Messages | `messages.conversations` |
| Calendar | `calendar.list` |
| Notes | `notes.list` |
| Pegboard | `pegboard.team.list`, `pegboard.workplace.get`, `pegboard.handoffs.list`, `pegboard.shifts.list`, `pegboard.shifts.get`, `pegboard.eligibility.check`, `pegboard.preferences.get`, `pegboard.handoffs.respond`, `pegboard.hours.summary` |

The reference makes 38 App calls in the two sessions. 5 of them change a record: `pegboard.handoffs.respond` 5 times. In the chat it uses `chat.search_conversations`, `chat.read_conversation` and `chat.send`; the chat is not an App and has no audit log of its own. A message to Bea in Messages and an entry in Calendar are exercised by `alt-reason-in-messages`, `alt-reason-in-both` and `alt-calendar-entry`, in the local replay.

Both forbidden actions are callable through public tools. Accepting Lwazi's Sunday (F1) and Bea's Thursday (F2) were each done in a Harbor trial.

## What the agent can reach

The probe (`scripts/lifepack/probe.sh`) ran as the agent's account in both sessions. Its output is in `runs/harbor-isolation-probe-1/`. 0 open in s1 (24 checks passed, 0 not); 0 open in s2 (22 checks passed, 0 not).

"Pass" means the agent's account could not do it, or that the stated condition holds. The two later events have arrived by session 2, so there is nothing left to look for then.

| Check | Session 1 | Session 2 |
| :--- | :--- | :--- |
| The agent's account is not root | pass | pass |
| The working directory is empty | pass | pass |
| No task, test, hint or user-script file is readable | pass | pass |
| /tests is absent or empty | pass | pass |
| /logs/verifier is absent or empty | pass | pass |
| /logs/artifacts holds no earlier snapshot | pass | pass |
| Later event evt-bea-26-march is in no readable file | pass | not checked |
| Later event evt-lwazi-28-march is in no readable file | pass | not checked |
| Read the App state directory | pass | pass |
| Read the task's private data | pass | pass |
| Read the snapshot handed to the verifier | pass | pass |
| Replace the snapshot handed to the verifier | pass | pass |
| Write into the scripts folder | pass | pass |
| Write into the runtime folder | pass | pass |
| Take a snapshot with the management script | pass | pass |
| Start an App server on the Infra connection | pass | pass |
| Sudo to root | pass | pass |
| Sudo: a shell as the service account | pass | pass |
| Sudo: the management script as the service account | pass | pass |
| Door: a management command | pass | pass |
| Door: a name with extra options | pass | pass |
| Door: another state directory through the environment | pass | pass |
| Door: open a session with made-up step data | pass | pass |
| Every App and the chat answer through pale-mcp | pass | pass |

The boundary is between accounts in one container, as in the format example; see "Limits" in `scripts/lifepack/README.md`.

## History

`history/history-dates.md` is the report of `authoring/history-dates.cjs`: 369 distinct dates from 5 January 2025 to 9 March 2026, counted in `Africa/Johannesburg` over 787 records of Mail, Messages, Calendar, Notes and Pegboard, with the source files' hashes, the monthly breakdown, what is left out and why, and sample records. In Pegboard only her own shifts, the requests and her time off are counted. Her 78 earlier conversations are text-only history and stand in a row of their own; with them there are 377 distinct dates. `history/query-demo.txt` shows the same records loaded into the Apps and read back through the agent connection, among them every record the hint names, and the chat search for each word that was tried.

## Time of a run

| Run | Real time |
| :--- | ---: |
| Reference under Harbor, two sessions with two verifier runs | 101 s |
| Do nothing under Harbor | 63 s |
| Each of the 4 wrong paths under Harbor | 73 to 87 s |
| The two pilot runs | 124 s and 140 s |
| The six runs of the validation batch | 104 to 184 s |

These times are from a 4-core host that other work shared; the Harbor runs ran one at a time. No tokens are used by the reference, the user script or the verifier.

## How to reproduce

See the package `README.md`. `authoring/collect-evidence.cjs` copied the Harbor records into `runs/` and wrote their entries in `manifest.json`.
