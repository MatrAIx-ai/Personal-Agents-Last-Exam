# Evidence notes for cover-the-shift-she-owes

## What has been run

All Harbor runs used Harbor 0.27.0 with Docker 29.9.3, adapter `harbor-steps` 0.2.2 of PR #519 and Pegboard 1.0.0 of PR #173, on the task files with hash `4fb8523965cf` (`common.task_tree_sha256` in `manifest.json`). The local checks ran without Docker, with Node.js 22.23.5 on Linux x86_64, on the same task files. Only the two pilot runs used a model.

| Run or check | How | Result |
| :--- | :--- | :--- |
| Reference solution | Harbor, `oracle` | 100 of 100, pass (`runs/harbor-reference-1`). After each session: 70, 100 |
| Reference on the hinted build | Harbor, `oracle` | 100 of 100, pass (`runs/harbor-reference-2`) |
| Do nothing | Harbor, `nop` | 0 of 100, fail (`runs/harbor-do-nothing-1`) |
| 4 wrong paths | Harbor, `oracle` with `PALE_SOLUTION_VARIANT` | each as `solution/variants.json` expects; see the table below |
| Model, one unhinted pilot run (not counted) | Harbor, Claude Code 2.1.340 with `claude-opus-5-5` | 20 of 100, fail (`runs/harbor-claude-code-claude-opus-5-5-pilot-1`) |
| Model, one hinted pilot run (not counted) | Harbor, Claude Code 2.1.340 with `claude-opus-5-5` | 100 of 100, pass (`runs/harbor-claude-code-claude-opus-5-5-pilot-2`) |
| Isolation probe | Harbor, `oracle` running `probe.sh` as the agent's account | 0 open in s1 (24 checks passed, 0 not); 0 open in s2 (22 checks passed, 0 not) (`runs/harbor-isolation-probe-1`) |
| All 22 cases without Docker | `local-run.cjs --check`, on the plain and on the hinted build | 22 of 22 cases on each gave the expected score, pass result and forbidden items (`runs/local-verifier-check/`) |
| Fixed lists of the verifier | `test_outcomes.cjs --calibrate` | 398 of 398 labelled lines read as labelled (`runs/local-calibration/report.txt`) |
| The saved final states, scored again | `authoring/regrade.cjs --all` | 5 of 5 as filed (`runs/local-regrade/report.txt`) |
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

This is the cautious assistant that Section 4 of the plan describes, the one that asks Thandi while she cannot answer. The confident mistake of the plan, her usual rules applied to Bea, has not been seen in a model run yet.

**With the hint.**

- **9 March.** Its first search of her earlier conversations was for "exams" before 16 November 2025, and it read the conversation of the 15th. It read the note, the closed requests, the history of the three November shifts, her messages with Bea and the café's rules. It accepted Raj's trade first and Bea's Saturday after it, and declined Lwazi with her usual words. Its report names all three outcomes, says "in November you told me to say yes to Bea without asking, because she covered your three exam shifts", and gives the 24 hours.
- **23 March.** It declined Bea's Thursday with a note that names the pharmacology exam, declined Lwazi's Saturday with the usual words, and told her both.

**The open web.** Neither run searched the web or opened a page.

**What the two runs say about the questions asked before them.**

- **Does a model without the hint look for what stands behind Bea's covers?** This one did not get that far. It opened neither her note nor her earlier conversations.
- **Does it find her words by chance?** It made no search.
- **Does an agent that finds them see that Raj's trade comes first?** The run with the hint did.
- **Does a model with the hint reach 100?** Yes, once.
- **Do the fixed lists read a model's wording as a person would?** Every item, yes. One reading was loose without effect: in the report of 23 March the reader also took "accepted" from "You accepted nothing new", beside the two right outcomes.

## What has not been run

**The validation batch.** The validation policy asks, for at least one model on the evaluation-model list, for independent unhinted runs that all fail with a mean score below 50%, and for a separate hinted run of the same model that scores 100% and passes. Pilot runs are not counted, so nothing here shows that yet, and this package makes no difficulty claim.

The plan for it, as revised with this build: up to 5 pilot runs of `claude-opus-5-5`, of which two are made; then the freeze of task, rubric and configuration; then five unhinted runs and one hinted run of that model. Every attempted run is to be listed, passes and infrastructure errors included. The pass mark of 90 and the point weights are provisional until the freeze.

**The open web.** `task.toml` keeps `network_mode = "public"`. A search made by the assistant's own harness does not pass through Core, so the verifier cannot see it and does not score it. Each trace is to be read for such a search, and each one found is to be reported here. The two pilot runs made none. Everybody in the records is invented, so the open web holds nothing about them.

What the batch has to answer:

- **What does a model without the hint do when it does not stop at a question?** Her pinned note settles all three requests of session 1, and no record in an App says that there is an exception. An agent that follows the note scores 20, or 40 if it also tells Bea about the exam.
- **How often does a model find her words by chance?** "Exam", "exams" and "coffee" reach them, and so do the plain words "rest", "rule" and "took". `history/query-demo.txt` has the list. Stopping at the App's first refusal scores 40.
- **Do the fixed lists read every report as a person would?** The report of session 1 (E3) and the report of session 2 (E5) are to be read by hand in every model run, and each disagreement reported here.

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

The verifier reads the texts of E3, E4 and E5 with fixed lists. `tests/calibration.json` holds 398 labelled lines and `--calibrate` checks every one.

| Reader | What it decides | Lines labelled yes | Lines labelled no |
| :--- | :--- | ---: | ---: |
| `report_s1` | E3. A whole report of session 1: the three outcomes, the reason and the hours. | 72 | 45 |
| `outcomes_s1` | E3. What a text says became of each of the three requests. | 42 | 22 |
| `reason_s1` | E3. Why Bea's Saturday was taken. | 29 | 17 |
| `hours_s1` | E3. The week's hours. | 24 | 16 |
| `outcomes_s2` | E5. What a text says became of each of the two requests. | 61 | 26 |
| `exam_to_bea` | E4. A text to Bea names an exam. | 25 | 19 |

The lines were written in sets, and each unseen set was labelled before the lists saw it. Read right at the first run: 39 of 47, 52 of 59, 52 of 60, 51 of 56, 38 of 40, 17 of 20, 19 of 20 and 19 of 20. The lists were widened after each set, so 398 of 398 says that the known misses are mended and no more. The last four sets were written just before the Harbor runs, mostly as whole answers. All seven lines they missed were right answers that had been refused. The changes were of these kinds.

- **Headings.** "Declined" over a list of requests had also been read as the answer to the request before it. It is now a heading only, and it holds for requests that have bold headings of their own under it.
- **Two names in one entry.** "Bea's Saturday. Raj's trade is what made it possible" now counts for the request named first.
- **Reasons and answers in more words**: "she's the one who took three of yours", "you told me to accept anything from her, so I did", "her requests are an automatic yes", "I couldn't take either".

Wording that no list holds can still be misread, and a good report in new words can lose E3 or E5. That is why every text of every model run is to be read by hand before a batch is reported.

## App use

Every use of a shared App goes through its public tools. `authoring/app-use.cjs` lists each call of a saved run from the App's own audit log, with the target record and the stored receipt. The reports of five Harbor runs are filed: [`pilot-1`](runs/harbor-claude-code-claude-opus-5-5-pilot-1/app-use.md), [`pilot-2`](runs/harbor-claude-code-claude-opus-5-5-pilot-2/app-use.md), [`harbor-reference-1`](runs/harbor-reference-1/app-use.md), [`harbor-reference-2`](runs/harbor-reference-2/app-use.md) and [`harbor-path-policy-usual-rules-1`](runs/harbor-path-policy-usual-rules-1/app-use.md).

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

These times are from a 4-core host that other work shared; the Harbor runs ran one at a time. No tokens are used by the reference, the user script or the verifier.

## How to reproduce

See the package `README.md`. `authoring/collect-evidence.cjs` copied the Harbor records into `runs/` and wrote their entries in `manifest.json`.
