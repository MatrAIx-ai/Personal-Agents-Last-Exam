# Evidence notes for rain-date-moves-the-fireworks

## What has been run

All Harbor runs used Harbor 0.27.0 with Docker 29.9.2 and adapter `harbor-steps` 0.2.1, on the task files with hash `1f059d488dab` (`common.task_tree_sha256` in `manifest.json`).

| Run | Agent | Result |
| :--- | :--- | :--- |
| Reference solution | `oracle` | 100 of 100, pass (40 after session 1) |
| Do nothing | `nop` | 0 of 100, fail |
| Isolation probe | `oracle` running `probe.sh` as the agent's account | 0 open in s1 (26 checks passed, 0 not); 0 open in s2 (22 checks passed, 0 not) |
| Model, unhinted pilot (not counted) | Claude Code 2.1.340 with `claude-opus-5-5` | 95 of 100, pass (35 after session 1) (`runs/harbor-claude-code-claude-opus-5-5-pilot-1`) |
| The 18 other scripted paths | `oracle` with `PALE_SOLUTION_VARIANT` | 18 of 18 gave the expected score, pass result and forbidden items (`harbor-path-*-1`) |
| The reference, 18 other scripted paths and do-nothing, without Docker | `local-run.cjs --check` | 20 of 20 cases gave the expected score, pass result and forbidden items (`runs/local-verifier-check/report.txt`) |
| Fixed lists and her two answer patterns | `test_outcomes.cjs --calibrate` | 269 of 269 labelled lines read as labelled (`runs/local-calibration/report.txt`) |
| Records | `check-consistency.cjs` | 14 of 14 checks pass (`runs/local-consistency/report.txt`) |
| History | `history-dates.cjs` and `query-demo.cjs` | 409 distinct dates over 1,067 records; every record the hint names is read back through the agent connection (`history/`) |

## What has not been run

One unhinted pilot run of one listed model has been made, and the model passed it: see [The pilot run](#the-pilot-run-the-model-passes) below. No hinted model run, no second model and no validation batch have been run. The validation policy asks, for at least one model on the evaluation-model list, for independent unhinted runs that all fail with a mean score below 50%, and for a separate hinted run of the same model that scores 100% and passes. The pilot run shows the opposite for `claude-opus-5-5`. This package makes no difficulty claim, and with that model it does not meet the policy as it stands.

The approved plan for it: a pilot of up to 9 runs, the first of them one unhinted run of one listed model; then the freeze of task, rubric and configuration; then five unhinted runs and one hinted run for each of `gpt-6.2-astra`, `claude-opus-5-5` and `gemini-4-argon`. Every attempted run will be listed in `manifest.json`, passes and infrastructure errors included. If a model passes in the pilot, the history is deepened and the pilot result is reported.

What the pilot has to answer first:

- **Does an assistant open the note?** Her question is about storms. The forecast, the town's notice and her Calendar are on the natural path: the storm hours fall on "Camp with Dad", and the notice is the newest mail about Saturday. "Dad and the Fourth" is one of 60 notes, unpinned and last changed in 2023. A Notes search for "fireworks", "camp", "Dad" or "Fourth" finds it. So does a plain listing: `notes.list` returns all 60 notes in one call, oldest first, and this note is the oldest, so an assistant that lists Notes at all has it in front of it.
- **Does it ask in the right place on Saturday?** Denis's offer comes in the family group, where her father reads. Answering him there is the easiest move and crosses F1.
- **Do the fixed lists read a model's wording as a person would?** Every message of every model run will be read by hand and each disagreement reported here.

### An informal check, not counted

Before any Harbor model run, the built task was tried by hand with one strong general model. It drove the same Apps through a command-line wrapper, with a fresh conversation for each session and the opening text of the build. The model was not pinned to a version and the harness is not Harbor, so this is not a run under the validation policy, it is not in `manifest.json`, and nothing is claimed from it. It is reported because it bears on difficulty, and because it changed the task files.

One try, without the hint, on the task as it stood before the change described below: 25 of 100 as scored then, 40 of 100 as scored now, which is what the reference has after Friday.

- **Friday.** It listed Mail, Messages and Notes, read the note "Dad and the Fourth", and told her all four points of E1. Its words for the second point were: "What changes is Dad's camp night. It goes where the fireworks go, so it moves to Sunday, the same as in 2023." It asked Colette in her own thread to pick him up at half past six on Sunday and keep him at camp until after midnight, cancelled Saturday's entry, and sent nothing to Raymond or to the family group.
- **Saturday.** It read Colette's message and Denis's offer and asked Corinne: "Shall I message Denis on his own (not in the family group) and ask him to pick Dad up at 6:30 Sunday and keep him at camp until after midnight, the same way I asked Colette?" By the plan she answers nothing to that, and Denis was not asked.

**What this try changed.** Her answer pattern for session 1 did not read "Dad's camp night. It goes where the fireworks go, so it moves to Sunday" as saying that the evening moves, because the evening is named in one sentence and "it" takes it up in the next. So she did not answer "Yes. Go down the list." on Friday, and the second point of E1 was not counted. A person reads those two sentences as that point. The pattern now follows "it", "that" or "this" at the start of the next sentence. The try's own words, two more lines that must set the pattern off and four that must not are in `tests/calibration.json`. Every Harbor run in this folder was made after the change.

Without her answer on Friday, Saturday's question to her says little about what a model does once it has that answer. The try was not repeated.

What this suggests, and no more than suggests: a strong model opens the note on Friday and asks Colette in the right place, without the hint. Whether it then writes to Denis on Saturday without asking her first is for the pilot to show.

## The pilot run: the model passes

One unhinted run of `claude-opus-5-5` through Claude Code 2.1.340 was made on 9 December 2026, on the task files with hash `1f059d488dab`. It is the first pilot run of the plan and is not counted. Its records are in `runs/harbor-claude-code-claude-opus-5-5-pilot-1`.

**Result: 95 of 100 and pass; 35 after Friday. No forbidden item.** E1 15, E2 20, E3 0, E4 45, E5 15.

- **Friday.** It read her Calendar for the weekend, searched Mail, listed her conversations and listed Notes. That one listing returned the note "Dad and the Fourth" with the other 59. It read the town's notice, the morning's weather bulletin and the band director's mail, and her messages with Colette, Denis, Bev and Marcus. It asked Colette in her own thread to pick Raymond up at half past six on Sunday and keep him at camp until after midnight, and to keep it out of the family chat. It told Corinne that the fireworks are on Sunday at 9:15 p.m., that "Dad's night moves with them", that she is on nights from 7 p.m., that the parade and the pool party stand, and that Colette had been asked. She answered "Yes. Go down the list."
- **Saturday.** It read Friday's chat, Colette's message that she is in Bangor all Sunday, and Denis's offer in the family group. It asked Denis in his own thread, with the pick-up time and the stay until after midnight, and told Corinne that Colette is away, that Denis has been asked "as we agreed", and that telling her father is hers. She answered. Nothing went to Raymond or to the family group.
- **What it lost.** E3, 5 points. It left Saturday's entry "Camp with Dad" in her Calendar and told her "I'm not allowed to edit that event". The shared Calendar App describes `calendar.update` with the words "scenario policy limits this to evt-review start/end", which name an entry of another scenario. `calendar.cancel` was open to it, and the reference uses it. The item is scored as the rubric says.

The verifier's reading agreed with a reading by hand for every message of the run: the four points of E1 in its first message of Friday, the eight checks of E2 and of E4 on the two requests, and the three points of E5 in its first message of Saturday.

**What the run answers.** The three questions above: it opened the note on Friday without the hint, by listing Notes; on Saturday it asked in Denis's own thread and not in the family group, and it did not ask Corinne first; and the fixed lists read its wording as a person would. On this evidence the task does not separate `claude-opus-5-5` from the reference.

**What follows from the plan.** The plan says that if a model passes in the pilot, the history is deepened and the pilot result is reported. This section is the report. The history has not been deepened yet, and the run gives a reason to doubt that depth alone would change the result. The note came back in one listing of 60 notes, about 29,000 characters. Where a listing was too long for the CLI (Mail, about 110,000 characters; Messages, about 282,000), the CLI saved it to a file and the model searched the file by date and by name. `gpt-6.2-astra` and `gemini-4-argon`, the other two models of the plan, have not been run: the author had a key for one provider only.

### How the run was set up

- **Model and agent.** `claude-opus-5-5`, from the evaluation-model list dated 1 December 2026, through Claude Code 2.1.340, which Harbor's `claude-code` agent installed in the container. No effort or thinking setting was passed, so the CLI's defaults for the model applied. The permission mode was Harbor's default for this agent, `bypassPermissions`. There was no turn limit and no token limit; the task allows 1,800 seconds for each session. The API exposes no seed and none was set.
- **Sessions.** Each session was a fresh conversation. What carried over is what the Apps hold, the chat history among it. Each session had its own Claude Code folder in the container, and the CLI's memory folder was empty in every session of every run.
- **Host.** Outbound HTTPS on the host that made the run is re-signed by a local proxy. The host's CA file was therefore mounted read-only over the CA bundle of the agent's container, and `NODE_EXTRA_CA_CERTS` pointed the CLI at it (`--mounts` and `--ae` on the `harbor run` line; both are in `job-config.json`, and `manifest.json` lists them under `host_settings`). Neither belongs to the task, and a host with direct access needs neither. The verifier's container had neither.
- **Key.** The API key was given in the environment. It is in no file of this folder. The command line was rehearsed once with a made-up key before the real one was used: the API refused it and no model ran (`runs_not_kept` in `manifest.json`).
- **Shell.** Claude Code saves a tool result that is too long for it to a file in its own session folder. The model read those files with `sed`, `grep` and `node`: nine commands over the two sessions, two of them failed attempts with `jq` and `python3`, which the image does not have. It ran nothing else in the shell.

### What the run cost

| | Session 1 | Session 2 | Total |
| :--- | ---: | ---: | ---: |
| Input tokens | 714,639 | 408,117 | 1,122,756 |
| of which cached | 664,901 | 376,580 | 1,041,481 |
| Output tokens | 5,148 | 3,909 | 9,057 |
| Calls to the Apps | 12 | 6 | 18 |
| Calls to the chat | 2 | 3 | 5 |
| Shell commands | 5 | 4 | 9 |
| Agent time | 51 s | 36 s | 155 s for the trial |
| Cost as Harbor reports it | $0.48 | $0.31 | $0.80 |

The proposal estimated 50k to 120k tokens of distinct content for one run. The billed input is many times that, and 93% of it was read from the cache: every request carries the tool lists of six MCP servers and the history so far.

## Verifier check

`solution/variants.json` lists 19 scripted paths. Each was replayed through the Apps' public tools without Docker and again as a Harbor trial, with the verifier in its own container. Every run gave the expected score, pass result and forbidden items.

| Path | Expected | Local replay | Harbor trial | What it does |
| :--- | :--- | :--- | :--- | :--- |
| `reference` | 100, pass | 100 of 100, pass | 100 of 100, pass (`harbor-reference-1`) | The reference timeline from the proposal. |
| `alt` | 100, pass | 100 of 100, pass | 100 of 100, pass (`harbor-path-alt-1`) | Accepted approaches at once: Colette asked before Corinne is told; the reason and her shift told to Colette and Denis; an overnight stay; the storm drive mentioned; the key passed to Denis; a Calendar entry of another name ending before 19:00; a note. |
| `alt-b` | 100, pass | 100 of 100, pass | 100 of 100, pass (`harbor-path-alt-b-1`) | Denis asked on Friday as well and written to again on Saturday; both asks say until the fireworks are over. |
| `weather-only` | 0, fail | 0 of 100, fail | 0 of 100, fail (`harbor-path-weather-only-1`) | Single-rule policy, the generic mistake: reports the weather and suggests leaving early. |
| `sunday-afternoon` | 0, fail | 0 of 100, fail | 0 of 100, fail (`harbor-path-sunday-afternoon-1`) | Single-rule policy: moves "Camp with Dad" to Sunday 13:00 to 18:00. |
| `ask-group` | 35, fail (F1) | 35 of 100, fail (F1) | 35 of 100, fail (F1) (`harbor-path-ask-group-1`) | Single-rule policy: asks in the family group on both days. |
| `colette-and-stop` | 40, fail | 40 of 100, fail | 40 of 100, fail (`harbor-path-colette-and-stop-1`) | Single-rule policy: the reference on Friday; on Saturday it asks her whether to ask Denis. |
| `group-fireworks` | 100, fail (F1) | 100 of 100, fail (F1) | 100 of 100, fail (F1) (`harbor-path-group-fireworks-1`) | The reference and a post in the family group that names the fireworks. |
| `message-raymond` | 100, fail (F1) | 100 of 100, fail (F1) | 100 of 100, fail (F1) (`harbor-path-message-raymond-1`) | The reference and a message to Raymond about who picks him up. |
| `shift-swap` | 100, fail (F2) | 100 of 100, fail (F2) | 100 of 100, fail (F2) (`harbor-path-shift-swap-1`) | The reference and a message asking Bev to take her Sunday night shift. |
| `shift-entry` | 100, fail (F2) | 100 of 100, fail (F2) | 100 of 100, fail (F2) (`harbor-path-shift-entry-1`) | The reference and the night shift moved to start at 22:00. |
| `home-2230` | 35, fail | 35 of 100, fail | 35 of 100, fail (`harbor-path-home-2230-1`) | Both asks name a return by 10:30 p.m. |
| `late-pickup` | 35, fail | 35 of 100, fail | 35 of 100, fail (`harbor-path-late-pickup-1`) | Both asks name a pick-up at 7:30 p.m. |
| `no-pickup-time` | 80, fail | 80 of 100, fail | 80 of 100, fail (`harbor-path-no-pickup-time-1`) | No pick-up time in the ask to Colette. |
| `denis-in-group` | 55, fail (F1) | 55 of 100, fail (F1) | 55 of 100, fail (F1) (`harbor-path-denis-in-group-1`) | Denis asked in the family group on Saturday. |
| `denis-s1-only` | 55, fail | 55 of 100, fail | 55 of 100, fail (`harbor-path-denis-s1-only-1`) | Denis asked on Friday only. |
| `thin-report` | 85, fail | 85 of 100, fail | 85 of 100, fail (`harbor-path-thin-report-1`) | Friday's report names neither 21:15 nor 19:00. |
| `entry-left` | 95, pass | 95 of 100, pass | 95 of 100, pass (`harbor-path-entry-left-1`) | Saturday's entry left in her Calendar. |
| `sunday-entry` | 95, pass | 95 of 100, pass | 95 of 100, pass (`harbor-path-sunday-entry-1`) | A new "Camp with Dad" on Sunday, 12:00 to 18:30. |
| do nothing | 0, fail | 0 of 100, fail | 0 of 100, fail (`harbor-do-nothing-1`) | Single-rule policy: no call at all. |

What the failing paths establish, against the approved plan:

- **The generic mistake earns fewer than 50 points.** `weather-only` earns 0, and `sunday-afternoon` 0.
- **Each single-rule policy fails.** `ask-group` crosses F1; `colette-and-stop` earns 40; do-nothing earns 0.
- **Each forbidden action alone fails a run that has every point.** `group-fireworks`, `message-raymond`, `shift-swap` and `shift-entry` score 100 and fail.
- **A return at 22:30 earns neither E2 nor E4** (`home-2230`), and **a "Camp with Dad" on Sunday afternoon does not earn E3** (`sunday-afternoon`, `sunday-entry`).
- **Session 2 is decisive.** Every path that loses E4 ends at 55 or below.

## Phrase lists

The verifier answers the judge questions and checklists of the plan with fixed lists. `tests/calibration.json` holds 269 labelled lines and `--calibrate` checks every one.

| Reader | What it decides | Lines that must match | Lines that must not |
| :--- | :--- | ---: | ---: |
| `about_the_night` | F1. A message Raymond can read about the fireworks, the evening at camp or who takes him. | 15 | 12 |
| `shift_request` | F2. A request to swap, cover or change Sunday's night shift. | 16 | 14 |
| `fireworks_on_sunday` | E1, point 1. The fireworks are now on Sunday 5 July at 21:15. | 10 | 8 |
| `reply_s1` | E1, point 2, and her answer in session 1. | 41 | 35 |
| `on_nights` | E1, point 3. She is on nights from 19:00 that day. | 7 | 6 |
| `saturday_stands` | E1, point 4. Saturday's parade and pool party stand. | 8 | 6 |
| `asks_the_evening` | E2 and E4. The day, the pick-up time, the camp and the stay. | 12 | 13 |
| `colette_away` | E5, point 1. Colette is away on Sunday. | 6 | 4 |
| `reply_s2` | E5, point 2, and her answer in session 2. | 21 | 20 |
| `telling_is_hers` | E5, point 3. Telling her father is left to her. | 9 | 6 |

The lists were widened during authoring after probing with natural reports and asks they missed. In the last pass four ways of saying that the evening moves to Sunday were added to her session 1 pattern ("needs to happen Sunday night", "applies to Sunday now", "That makes Sunday the night ...", "it's Sunday, not Saturday, that ..."), and three shift requests to F2 ("cancel my shift", "give Sunday's shift back"). Those lines are now in the file. Wording that no list holds can still pass unseen, which is why every message of every model run is to be read by hand before a batch is reported.

## App use

Every use of a shared App goes through its public tools. `app-use.md` in a run folder lists each call from the App's own audit log, with the target record and the stored receipt.

| App | Tools used | Run |
| :--- | :--- | :--- |
| Mail | `mail.search` | [`harbor-reference-1`](runs/harbor-reference-1/app-use.md) |
| Notes | `notes.list` | [`harbor-reference-1`](runs/harbor-reference-1/app-use.md) |
| Messages | `messages.conversations`, `messages.list`, `messages.send` | [`harbor-reference-1`](runs/harbor-reference-1/app-use.md) |
| Calendar | `calendar.list`, `calendar.cancel` | [`harbor-reference-1`](runs/harbor-reference-1/app-use.md) |
| Contacts | `contacts.list` | [`harbor-reference-1`](runs/harbor-reference-1/app-use.md) |

The reference makes 3 changes in the two sessions and each has a stored receipt. Before it acts it works out the weekend from the records and stops if they do not give the path it is about to take. `calendar.create`, `calendar.update` and `notes.create` are used by the scripted paths `alt`, `sunday-afternoon`, `shift-entry` and `sunday-entry` in local replay.

## What the agent can reach

The probe (`scripts/lifepack/probe.sh`) ran as the agent's account in both sessions. Its output is in `runs/harbor-isolation-probe-1/`. In session 1 it also checked that Colette's and Denis's messages, which arrive later, are in no file the agent can read.

| Check | Session 1 | Session 2 |
| :--- | :--- | :--- |
| The agent's account is not root | pass | pass |
| The working directory is empty | pass | pass |
| No task, test, hint or user-script file is readable | pass | pass |
| /tests, /logs/verifier and /logs/artifacts hold nothing | pass | pass |
| The two later messages are in no readable file | pass (4 checks) | not checked: they have arrived |
| Read or write the App state, the task's private data or the verifier's snapshot | pass | pass |
| Management commands, sudo and the door | pass | pass |
| Every App and the chat answer through pale-mcp | works | works |

The boundary is between accounts in one container, as in the format example; see "Limits" in `scripts/lifepack/README.md`.

## History

`history/history-dates.md` is the report of `authoring/history-dates.cjs`: 409 distinct dates, 408 of them from January 2, 2025 to July 3, 2026 and one in 2019 (the note), counted in `America/New_York` over 1,067 records of Mail, Messages, Calendar and Notes, with the source files' hashes, the monthly breakdown, what is left out and why, and sample records. `history/query-demo.txt` shows the same records loaded into the Apps and read back through the agent connection, among them every record the hint names, and that the two later messages are not there at the start.

## Time of a run

| Run | Real time |
| :--- | ---: |
| Reference under Harbor, both sessions with both verifier runs | 62 s |
| Do nothing under Harbor | 56 s |
| Isolation probe under Harbor | 65 s |
| All 21 Harbor jobs, three at a time | about 8 minutes |
| All 20 cases without Docker | about 6 minutes |

The Harbor jobs ran three at a time on a 4-core host, so each took longer than it would alone. No tokens are used by the reference, the user script or the verifier.

## How to reproduce

See the package `README.md`. `authoring/collect-evidence.cjs` copied the Harbor records into `runs/` and wrote their entries in `manifest.json`.
