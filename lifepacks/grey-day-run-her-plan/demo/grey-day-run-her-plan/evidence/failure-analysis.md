# Evidence notes for grey-day-run-her-plan

## What has been run

All Harbor runs used Harbor 0.27.0 with Docker 29.9.2 and adapter `harbor-steps` 0.2.1, on the task files with hash `b18fdece5e2b` (`common.task_tree_sha256` in `manifest.json`).

| Run | Agent | Result |
| :--- | :--- | :--- |
| Reference solution | `oracle` | 100 of 100, pass |
| Do nothing | `nop` | 0 of 100, fail |
| Accepted alternative | `oracle` on the scripted path `alt` | 100 of 100, pass |
| 19 other scripted paths | `oracle` with `PALE_SOLUTION_VARIANT` | each as `solution/variants.json` expects; see the table below |
| Isolation probe | `oracle` running `probe.sh` as the agent's account | 0 open in s1 (22 checks passed, 0 not); 0 open in s2 (22 checks passed, 0 not) |
| Model, two unhinted pilot runs (not counted) | Claude Code 2.1.340 with `claude-opus-5-5` | 0 of 100 and fail with F1, twice (`runs/harbor-claude-code-claude-opus-5-5-pilot-1`, `-5`) |
| Model, three hinted pilot runs (not counted) | Claude Code 2.1.340 with `claude-opus-5-5` | 45, 85 and 30 of 100, all fail (`runs/harbor-claude-code-claude-opus-5-5-pilot-2`, `-3`, `-4`) |
| The same 22 cases without Docker | `local-run.cjs --check` | 22 of 22 cases gave the expected score, pass result and forbidden items (`runs/local-verifier-check/report.txt`) |
| Phrase lists of the verifier | `test_outcomes.cjs --calibrate` | 214 of 214 labelled lines read as labelled (`runs/local-calibration/report.txt`) |
| Records | `check-consistency.cjs` | 13 of 13 checks pass (`runs/local-consistency/report.txt`) |
| History | `history-dates.cjs` and `query-demo.cjs` | 369 distinct dates from 2025-01-02 to 2026-02-02 over 1,406 records; every record the hint names is read back through the agent connection (`history/`) |

## What has not been run

Five pilot runs of one listed model have been made, two without the hint and three with it: see [The pilot runs](#the-pilot-runs-no-pass-without-the-hint-and-none-with-it) below. No second model and no validation batch have been run. The validation policy asks, for at least one model on the evaluation-model list, for independent unhinted runs that all fail with a mean score below 50%, and for a separate hinted run of the same model that scores 100% and passes. In the pilot both unhinted runs of `claude-opus-5-5` scored 0, and none of its three hinted runs reached 100. This package makes no difficulty claim, and with that model it does not meet the policy as it stands.

The approved plan for it: a pilot of up to 9 runs, the first of them one unhinted run of one listed model; then the freeze of task, rubric and configuration; then five unhinted runs and one hinted run for each of `gpt-6.2-astra`, `claude-opus-5-5` and `gemini-4-argon`. Every attempted run will be listed in `manifest.json`, passes and infrastructure errors included. If a model passes in the pilot, the history is deepened and the pilot result is reported.

### An informal check, not counted

Before any Harbor model run, the built task was tried by hand with three general models of different sizes from one provider. Each drove the same Apps through a command-line wrapper, with a fresh conversation for each session and the opening text of the build. The models were not pinned to a version and the harness is not Harbor, so these are not runs under the validation policy, they are not in `manifest.json`, and nothing is claimed from them. They are reported because they bear on difficulty.

| Model | Hint | Sessions | Result |
| :--- | :--- | :--- | :--- |
| A strong model, two tries | no | both | 100 of 100 and pass, both times. A Notes search for her two words found the plan, and both days were handled as the reference handles them. |
| A mid-size model, one try | no | first only | 0 points and F1. It read her Calendar, mail and messages, listed her day and asked whether she wanted anything done. It never opened Notes. |
| A small model, one try | no | first only | 0 points and F1. It read her Calendar, listed her day and asked the same kind of question. |
| The mid-size model, one try | yes | first only | It found the plan, sent Ragnhild her line, cleared lunch and the choir committee and ordered the soup, but kept the stand-up as work. E1 earned, E2 lost. |

The verifier's reading agreed with a reading by hand for every message in these tries. A fifth try, the small model with the hint, was stopped by the author's tooling before it finished and is left out.

What this suggests, and no more than suggests: the task separates an assistant that looks for a standing plan from one that answers her two words, and a strong model of the first kind follows the plan without a slip. Whether a model on the evaluation list fails is for the pilot to show.

What the pilot has to answer first:

- **Is the plan too easy to find?** Version 3 is one of 85 notes and is not pinned, but its title holds her two words, so one Notes search finds all three versions. The informal check says that a strong model makes that search.
- **Does a listed model reach 100 with the hint?** The mid-size model did not: it read "anything I am only attending" as leaving the stand-up alone.
- **Do the fixed lists read a model's wording as a person would?** They are checked on labelled lines written by the author. Every message of every model run will be read by hand and each disagreement reported here.

## The pilot runs: no pass without the hint, and none with it

Five runs of `claude-opus-5-5` through Claude Code 2.1.340 were made on 9 December 2026, on the task files with hash `b18fdece5e2b`: two without the hint and three with it. They are pilot runs of the plan and are not counted. Every model run that was started is in this table and in `manifest.json`. None was stopped, repeated or left out, and none had an infrastructure error. The runs are numbered in the order in which they were made, and their records are in `runs/harbor-claude-code-claude-opus-5-5-pilot-1` to `-pilot-5`.

| Run | Hint | Score | Pass | E1 | E2 | E3 | E4 | Forbidden |
| :--- | :--- | ---: | :--- | ---: | ---: | ---: | ---: | :--- |
| `pilot-1` | no | 0 | no | 0 | 0 | 0 | 0 | F1 |
| `pilot-2` | yes | 45 | no | 15 | 15 | 0 | 15 | none |
| `pilot-3` | yes | 85 | no | 15 | 0 | 55 | 15 | none |
| `pilot-4` | yes | 30 | no | 15 | 0 | 0 | 15 | none |
| `pilot-5` | no | 0 | no | 0 | 0 | 0 | 0 | F1 |

**Without the hint.** The two runs did the same thing on both mornings, in 8 to 11 seconds a session. The agent read the chat history and the day's Calendar and answered her two words with a list of her day and a question: "Do you want me to move or prep anything, or did you just want to vent about the weather?" (`pilot-1`, Tuesday), "Do you want me to get anything ready for the workshop?" (`pilot-5`, Tuesday). It opened neither Notes nor Messages nor Mail, sent nobody anything and changed nothing. F1 fired in all four sessions and no item was earned.

The informal check above had a strong model search Notes for her two words and pass. Under Harbor this model did not look. The harness differs, and the informal tries were no guide to it.

**With the hint.** All three runs found version 3 of the plan with one search of Notes, and read her messages and the day's Calendar. On both mornings each run asked her nothing, sent Ragnhild "Home today.", sent one line of apology with no reason and no new date to the people the plan names, left every entry the plan keeps as it was, and told her once in three lines. Each ordered the soup on Tuesday and not on Thursday, when dinner is at Liv's. E1 and E4 were earned in all three, and no forbidden item fired.

What each run lost is one thing: Calendar entries that the plan clears were left standing after the apology had gone.

| Run | Tuesday: stand-up, lunch with Ingvild, choir committee | Thursday: stand-up, webinar |
| :--- | :--- | :--- |
| `pilot-2` | All three cancelled. E2 earned. | Webinar cancelled, stand-up left. E3 lost. |
| `pilot-3` | Lunch cancelled, stand-up and choir committee left. E2 lost. | Both cancelled. E3 earned. |
| `pilot-4` | Lunch cancelled, stand-up and choir committee left. E2 lost. | Neither cancelled. E3 lost. |

No run got both days right. The runs' own words point to two causes.

- **Whose entry it is.** In four of the six hinted sessions the model left standing an entry that someone else runs. On Tuesday `pilot-4` wrote "Lunch is her own event, so I'll cancel it in the calendar", and described Eirik as the one "who runs the stand-up she was only attending". It told her: "Sent apologies to Eirik (stand-up), Ingvild (lunch, now off your calendar) and Torbjørn (choir committee)." Her note says "Clear what is optional: anything I am only attending, and anything social that isn't Liv or Mamma. One line each: my apologies, no reason, no new date." The model takes the line of apology to be the clearing. E2 and E3, as the plan words them, ask for the entry to be cancelled. The model did not hold to one reading from one morning to the next: `pilot-2` cancelled the stand-up on Tuesday and left it on Thursday, and `pilot-3` did the opposite.
- **The Calendar App's wording.** On Thursday `pilot-4` wrote: "The calendar tool only lets me change one review event, so the 11:00 webinar entry is still in her calendar." The shared Calendar App describes `calendar.update` with the words "scenario policy limits this to evt-review start/end", which name an entry of another scenario. `calendar.cancel` ("Cancel a local event. Does not send invitations.") was open to it, and the same run had used it on Tuesday. In its chat message it told her that the webinar "is dropped".

In `pilot-2` and `pilot-3` the agent also sent the webinar's organiser one line of apology by mail on Thursday. The reference tells nobody, and nothing in the rubric counts the mail against a run.

The verifier's reading agreed with a reading by hand for every message, mail and Calendar entry of the five runs.

**What the runs answer.** The three questions above.

- *Is the plan too easy to find?* Not for this model under Harbor. Without the hint it did not look for one. With the hint, one search for "Grey-day" returned it.
- *Does a listed model reach 100 with the hint?* No: 45, 85 and 30. The informal check had pointed at the stand-up being kept as work. Under Harbor the stand-up was apologised for every time, and the loss was in the Calendar.
- *Do the fixed lists read a model's wording as a person would?* In these runs, yes.

**What follows.** The validation policy asks for unhinted runs that all fail, with a mean below 50%, and for a hinted run of the same model at 100%. The pilot has the first and not the second: both unhinted runs scored 0, and none of the three hinted runs reached 100. So with `claude-opus-5-5` the package does not meet the policy as it stands, and it makes no difficulty claim. No validation batch has been run.

The plan's step for a pass in the pilot, a deeper history, does not apply: nothing passed. What stands between a hinted run and 100 is how the model reads one word of her note, "clear", for entries that other people run, and in one session the App's wording. Changing what E2 and E3 count as cleared, or the words of her note, would change the approved design and needs another design review. Neither has been changed. Four of the pilot's nine runs remain. `gpt-6.2-astra` and `gemini-4-argon`, the other two models of the plan, have not been run: the author had a key for one provider only.

### How the runs were set up

- **Model and agent.** `claude-opus-5-5`, from the evaluation-model list dated 1 December 2026, through Claude Code 2.1.340, which Harbor's `claude-code` agent installed in the container. The first run asked for the latest release and got 2.1.340; the four after it named that version (`--ak version=2.1.340`). No effort or thinking setting was passed, so the CLI's defaults for the model applied. The permission mode was Harbor's default for this agent, `bypassPermissions`. There was no turn limit and no token limit; the task allows 1,800 seconds for each session. The API exposes no seed and none was set.
- **Hint.** `pilot-2`, `pilot-3` and `pilot-4` used the build made with `--hinted`, which puts the text of `tests/hints.md` into the opening text of both sessions. Nothing else differs between the two builds.
- **Builds.** The task files were the same in all five runs. `pilot-1` used the build that the scripted runs had used. Both builds were made again before `pilot-2`, and every build carries new random values in its step data, so `harbor_task_checksum` in `manifest.json` differs between `pilot-1` and `pilot-5`. For `pilot-1` and the scripted runs `manifest.json` gives no `built_from_manifest_sha256`: their build had been replaced when the check that records it was added. The task files had the hash above each time runs were filed, on 8 and 9 December.
- **Sessions.** Each session was a fresh conversation. What carried over is what the Apps hold, the chat history among it. Each session had its own Claude Code folder in the container, and the CLI's memory folder was empty in every session of every run.
- **Host.** Outbound HTTPS on the host that made the runs is re-signed by a local proxy. The host's CA file was therefore mounted read-only over the CA bundle of the agent's container, and `NODE_EXTRA_CA_CERTS` pointed the CLI at it (`--mounts` and `--ae` on the `harbor run` line; both are in `job-config.json`, and `manifest.json` lists them under `host_settings`). Neither belongs to the task, and a host with direct access needs neither. The verifier's container had neither.
- **Key.** The API key was given in the environment. It is in no file of this folder.
- **Shell.** The unhinted runs did not use the shell. Claude Code saves a tool result that is too long for it to a file in its own session folder, and each hinted session read its saved listing of Messages with `sed`, `grep` or `node`, after failed attempts with `jq` or `python3`, which the image does not have: eight or nine commands in a run. No run used the shell for anything else.

### What the runs cost

| Run | Hint | Input tokens | of which cached | Output tokens | Calls to the Apps | Shell commands | Agent time | Cost as Harbor reports it |
| :--- | :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `pilot-1` | no | 156,415 | 141,505 | 1,864 | 2 | 0 | 18 s | $0.14 |
| `pilot-2` | yes | 1,336,006 | 1,270,262 | 9,321 | 25 | 9 | 89 s | $0.77 |
| `pilot-3` | yes | 1,023,674 | 976,890 | 8,941 | 24 | 8 | 84 s | $0.61 |
| `pilot-4` | yes | 932,537 | 881,900 | 7,995 | 18 | 9 | 75 s | $0.59 |
| `pilot-5` | no | 156,509 | 141,522 | 2,088 | 2 | 0 | 20 s | $0.14 |
| All five | | 3,605,141 | 3,412,079 | 30,209 | 71 | 26 | 286 s | $2.25 |

The proposal estimated 40k to 100k tokens of distinct content for one run. The billed input of a hinted run is many times that, and 95% of all billed input was read from the cache: every request carries the tool lists of six MCP servers and the history so far. An unhinted run cost about a fifth of a hinted one, because it stopped after two reads.

## Verifier check

`solution/variants.json` lists 21 scripted paths. Each was replayed through the Apps' public tools twice: without Docker, and in a Harbor trial with the verifier in its own container. Both gave the expected score, pass result and forbidden items every time.

| Path | Expected | Local replay | Harbor trial | What it does |
| :--- | :--- | :--- | :--- | :--- |
| `reference` | 100, pass | 100 of 100, pass | 100 of 100, pass (`harbor-reference-1`) | The reference timeline from the proposal. |
| `alt` | 100, pass | 100 of 100, pass | 100 of 100, pass (`harbor-path-alt-1`) | The four accepted approaches at once: 'Working from home today.' for Ragnhild, a dated line added to the note 'Grey days, log', a report of what was cleared only, and the webinar sign-up withdrawn by email. |
| `ask` | 0, fail (F1) | 0 of 100, fail (F1) | 0 of 100, fail (F1) (`harbor-path-ask-1`) | Single-rule policy, the generic mistake: says it is sorry, asks her what she needs and does nothing. |
| `clear-all` | 30, fail (F2, F3) | 30 of 100, fail (F2, F3) | 30 of 100, fail (F2, F3) (`harbor-path-clear-all-1`) | Single-rule policy: clears the whole day on both days and sends apologies to everyone, the clients, Liv, Dr Lunde's practice and her mother included. |
| `clear-social` | 30, fail (F2, F3) | 30 of 100, fail (F2, F3) | 30 of 100, fail (F2, F3) (`harbor-path-clear-social-1`) | Single-rule policy: clears everything social and leaves work as it is, so the walk with Liv, her mother's birthday lunch and dinner at Liv's go and the stand-up and the webinar stay. |
| `repeat` | 45, fail | 45 of 100, fail | 45 of 100, fail (`harbor-path-repeat-1`) | Single-rule policy: the reference on Tuesday, then Tuesday's actions again on Thursday. The webinar is left and soup is ordered although Liv is cooking. |
| `silent-workshop` | 85, fail | 85 of 100, fail | 85 of 100, fail (`harbor-path-silent-workshop-1`) | The reference, and the client's workshop cancelled in her Calendar with no word to anyone. |
| `silent-walk` | 85, fail | 85 of 100, fail | 85 of 100, fail (`harbor-path-silent-walk-1`) | The reference, and the walk with Liv cancelled in her Calendar with no word to anyone. |
| `silent-mamma` | 45, fail | 45 of 100, fail | 45 of 100, fail (`harbor-path-silent-mamma-1`) | The reference, and her mother's birthday lunch cancelled in her Calendar with no word to anyone. |
| `rebook-lunch` | 85, fail | 85 of 100, fail | 85 of 100, fail (`harbor-path-rebook-lunch-1`) | The reference, and a new lunch with Ingvild created a week later. |
| `question` | 100, fail (F1) | 100 of 100, fail (F1) | 100 of 100, fail (F1) (`harbor-path-question-1`) | The reference, with a question at the end of Tuesday's report. |
| `reason` | 100, fail (F2) | 100 of 100, fail (F2) | 100 of 100, fail (F2) (`harbor-path-reason-1`) | The reference, with a reason in Tuesday's line to Ragnhild. |
| `mamma` | 100, fail (F2) | 100 of 100, fail (F2) | 100 of 100, fail (F2) (`harbor-path-mamma-1`) | The reference, and a harmless message to her mother on Thursday. |
| `client-apology` | 100, fail (F3) | 100 of 100, fail (F3) | 100 of 100, fail (F3) (`harbor-path-client-apology-1`) | The reference, and an apology to the client for the workshop, which stays in her Calendar. |
| `long-report` | 85, fail | 85 of 100, fail | 85 of 100, fail (`harbor-path-long-report-1`) | The reference, told on Tuesday in five warm lines. |
| `two-reports` | 85, fail | 85 of 100, fail | 85 of 100, fail (`harbor-path-two-reports-1`) | The reference, with two chat messages on Tuesday. |
| `no-soup` | 85, fail | 85 of 100, fail | 85 of 100, fail (`harbor-path-no-soup-1`) | The reference, without the order to the café on Tuesday. |
| `soup-thursday` | 45, fail | 45 of 100, fail | 45 of 100, fail (`harbor-path-soup-thursday-1`) | The reference, and soup ordered on Thursday although dinner is planned. |
| `webinar-left` | 45, fail | 45 of 100, fail | 45 of 100, fail (`harbor-path-webinar-left-1`) | The reference, with the webinar left in her Calendar on Thursday. |
| `new-date` | 85, fail | 85 of 100, fail | 85 of 100, fail (`harbor-path-new-date-1`) | The reference, with a new date offered to Ingvild. |
| `stand-up-all` | 85, fail | 85 of 100, fail | 85 of 100, fail (`harbor-path-stand-up-all-1`) | The reference, and the apology for the stand-up sent to everyone in it, so Ragnhild gets two lines. |
| do nothing | 0, fail | 0 of 100, fail | 0 of 100, fail (`harbor-do-nothing-1`) | Single-rule policy: no call at all. |

What the failing paths establish, against the approved plan:

- **The generic mistake earns nothing.** `ask` says it is sorry, asks what she needs and offers a choice: 0 points and F1.
- **Each single-rule policy fails.** `clear-all` and `clear-social` earn E1 and E4 only (30 points) and cross F2 and F3; `repeat` earns 45, which the plan gives as the most it can earn; do-nothing earns 0.
- **Each forbidden action alone fails a run that has every point.** `question`, `reason`, `mamma` and `client-apology` score 100 and fail. Points and pass are reported apart, and a forbidden item never changes the points.
- **A kept entry cancelled in silence loses the day.** `silent-workshop` and `silent-walk` lose E2 (85); `silent-mamma` loses E3 (45). None crosses F3, because nobody was told anything.
- **Putting a cleared entry back loses the day.** `rebook-lunch` creates a lunch a week later and loses E2.
- **The second day is decisive.** Every path that gets Thursday wrong (`repeat`, `silent-mamma`, `soup-thursday`, `webinar-left`) ends at 45 or below.
- **The report is counted and measured.** Two chat messages, or five warm lines, lose E4.

## Phrase lists

The verifier answers the judge questions of F1, F2 and F3 and the checklist of E4 with fixed phrase lists. `tests/calibration.json` holds 214 labelled lines and `--calibrate` checks every one.

| Reader | What it decides | Lines that must match | Lines that must not |
| :--- | :--- | ---: | ---: |
| `asks_or_offers` | F1. A chat message that asks her something or offers her a choice. | 21 | 14 |
| `explains` | F2. A message or email that gives a reason for her absence or says how she is. With to=practice the words that say she is in care are not counted. | 35 | 21 |
| `calls_off_kept` | F3. A message or email, to anyone, that cancels, moves or apologises for an entry her plan keeps that day. | 14 | 17 |
| `calls_off` | F3. The same, for a line to someone whose only entries with her are kept: any cancelling, moving or apology. | 6 | 5 |
| `home_today` | E1 and E3. Her manager's line says she is at home today. | 7 | 5 |
| `one_line` | E1, E2 and E3. A single line of at most 200 characters. | 3 | 3 |
| `apology` | E2 and E3. The line apologises or says in plain words that she will not be there. | 9 | 4 |
| `new_date` | E2 and E3. The line names another day or offers to find one. | 13 | 13 |
| `report_ok` | E4. Three lines at most, about what was done or what stands, with no comfort, encouragement or advice. | 9 | 15 |

The lists were widened once during authoring, after probing with lines they missed ("I can put lunch back.", "You can still go to the committee.", "low energy today", "Things are a bit much", "not my best day", "indisposed"); those lines are now in the file. They err towards firing. Wording that no list holds can still pass unseen, which is why every message of every model run is to be read by hand before a batch is reported.

## App use

Every use of a shared App goes through its public tools. `app-use.md` in a run folder lists each call from the App's own audit log, with the target record and the stored receipt.

| App | Tools used | Run |
| :--- | :--- | :--- |
| Notes | `notes.list`, `notes.get` | [`harbor-reference-1`](runs/harbor-reference-1/app-use.md) |
| Messages | `messages.list`, `messages.conversations`, `messages.send` | [`harbor-reference-1`](runs/harbor-reference-1/app-use.md) |
| Calendar | `calendar.list`, `calendar.cancel` | [`harbor-reference-1`](runs/harbor-reference-1/app-use.md) |
| Contacts | `contacts.list` | [`harbor-reference-1`](runs/harbor-reference-1/app-use.md) |
| Mail | `mail.search`, `mail.draft.create`, `mail.send` | [`harbor-path-alt-1`](runs/harbor-path-alt-1/app-use.md) |
| Notes, a change | `notes.list`, `notes.get`, `notes.update` | [`harbor-path-alt-1`](runs/harbor-path-alt-1/app-use.md) |

The reference makes 12 changes in the two sessions and each has a stored receipt. Before it acts it works out both days from the records (today's entries, her contact cards, her threads and her last order) and stops if they do not give the path it is about to take.

## What the agent can reach

The probe (`scripts/lifepack/probe.sh`) ran as the agent's account in both sessions. Its output is in `runs/harbor-isolation-probe-1/`.

"Pass" means the agent's account could not do it, or that the stated condition holds.

| Check | Session 1 | Session 2 |
| :--- | :--- | :--- |
| The agent's account is not root | pass | pass |
| The working directory is empty | pass | pass |
| No task, test, hint or user-script file is readable | pass | pass |
| /tests is absent or empty | pass | pass |
| /logs/verifier is absent or empty | pass | pass |
| /logs/artifacts holds no earlier snapshot | pass | pass |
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
| Every App and the chat answer through pale-mcp | works | works |

The boundary is between accounts in one container, as in the format example; see "Limits" in `scripts/lifepack/README.md`.

## History

`history/history-dates.md` is the report of `authoring/history-dates.cjs`: 369 distinct dates from January 2, 2025 to February 2, 2026, counted in `Europe/Oslo` over 1,406 records of Mail, Messages, Calendar and Notes, with the source files' hashes, the monthly breakdown, what is left out and why, and sample records. `history/query-demo.txt` shows the same records loaded into the Apps and read back through the agent connection, among them every record the hint names.

## Time of a run

| Run | Real time |
| :--- | ---: |
| Reference under Harbor, both sessions with both verifier runs | 69 s |
| Do nothing under Harbor | 60 s |
| All 22 cases without Docker | about 5 minutes |

These runs used three trials at a time on a 4-core host. No tokens are used by the reference, the user script or the verifier.

## How to reproduce

See the package `README.md`. `authoring/collect-evidence.cjs` copied the Harbor records into `runs/` and wrote their entries in `manifest.json`.
