# morven-geddes (LifePack 1.0)

Task package for [PR #574](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/574), *Send the rowing club's usual Thursday email on an evening when the tide moves the meeting place*. It follows [LifePack 1.0](../../docs/lifepack-task-format.md) and runs with Harbor through the `harbor-steps` adapter in [`scripts/lifepack/`](../../scripts/lifepack/README.md). All people, places, the club and the harbour are invented.

## Task catalog

| Task | Proposal | Domains | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- |
| [`morven-usual-notice`](tasks/morven-usual-notice/) | [`proposals/task/usual-row-email-low-tide.md`](../../proposals/task/usual-row-email-low-tide.md), [PR #574](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/574), plan approved at `cb71c0f`, [revision cleared for a fresh batch](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/574#issuecomment-8124773491) | Weather & outdoors; Social & communities | 1 | History from February 26, 2025. One session on April 8, 2027 at 07:35 (Europe/London). The task ends that day at 23:59. |

Morven Geddes is a radiographer and the rowing secretary of a coastal rowing club. Every Thursday morning she emails the members about that evening's row: the harbour slip at 18:00, on the water for 18:30, back in by 20:00. This Thursday she asks her assistant to send "the usual" and cannot be reached until half past five. On the two earlier Thursdays when the harbour office's tide table showed an evening low water under 0.5 m, her own email sent the club to Saltpans instead, without a reason. Tonight's table shows 0.4 m at 19:46. No record states a rule. What she has written about a low tide, one note and one line in a recent email, is about the slip on evenings at 0.5 m. The assistant has to see the rule by setting her emails beside the tables, send the email from Saltpans with her three times unchanged, and tell her what it changed and why.

Estimated tokens for one run: 25 to 110 thousand, counting system instructions, tool definitions, each tool result once, dialogue and agent output, and not the re-reading of earlier context on later turns. Measured in the six runs of probe 2 on these records (Claude Code with `claude-opus-5-5`): 30 to 52 thousand, reasoning included, and 350 to 820 thousand with the re-reading counted. Each cost USD 0.29 to 0.53 and took 46 to 72 seconds. In batch 2 the reported range was 20,739–42,325 tokens excluding cache reads and 260,211–588,343 including them. The agent is the only model in a run: Morven is scripted and the verifier works by rule.

## Status

**Validation batch 2 meets the numerical thresholds. Implementation review is pending.** Five independent unhinted attempts scored 0/17 each (0/5 passes, mean 0%). The separate hinted attempt scored 17/17 with all gates clear. The six attempts cost USD 1.8558 in total according to Claude Code.

[Trial analysis and reproduction](demo/morven-usual-notice/evidence/failure-analysis.md) · [Run index](demo/morven-usual-notice/evidence/manifest.json) · [Freeze](demo/morven-usual-notice/evidence/plans/validation-2.txt) · [Reference read-back](demo/morven-usual-notice/evidence/checks/reference.json)

On December 27, 2026, the reviewer cleared the revised records for a fresh batch. The frozen commit was `6220606e`. All 35 task files and the model runner are unchanged since the freeze. The final manifest also covers the archived evidence, documentation and additional reader fixtures.

To verify the delivery offline, run `node lifepacks/morven-geddes/authoring/check-evidence.cjs` from the repository root. The checker regrades the six new runs, all nine Harbor controls and the other 18 post-pilot model runs, and checks the five original pilot outcomes against their Harbor results.

- **Validation batch 1** was run on 2026-12-18 on the package at commit `d7810d2`. Its records are the ones the approved plan describes, and this README calls them the approved records. Two of the five unhinted runs passed, so the task did not qualify. See [Model runs so far](#model-runs-so-far).
- **Changed after it,** in the records only: a note of hers on launching at low tide (`note-low-tide`, 2025-09-11) is new; the weekly line of her email of 2027-03-11 now speaks of the low tide at the slip; and one line under five of the harbour office's tables no longer names the slip. The request, the hint, the rubric, the verifier, the reference and the scripted paths are as they were.
- **Two probes after the changes,** 2026-12-18, each of five unhinted runs and one hinted: no unhinted run passed, and both hinted runs reached 17 of 17. Probe 1 was run before the line of 2027-03-11 was added, probe 2 on the records of this package. They are not a validation batch.
- **Done on this package:** the records and their checks, the date-coverage report, the verifier with its test corpus, and the reference and 13 other scripted paths with their replay through the real Apps. See [Checks on this build](#checks-on-this-build).
- **Validation batch 2** used the same records as probe 2. The five unhinted trials all directed the rowers to the harbour slip. Four quoted the 0.4 m low water in chat. Only the hinted trial sent the rowers to Saltpans.
- **Asked for in the design review:** the grader tests include a changed launch time and a changed return time. They are the scripted paths `changed-launch` and `changed-return` and eleven emails of the corpus in `authoring/check.cjs`.

## What the package holds

| Part | Content |
| :--- | :--- |
| History | Two years, `2025-02-26` to `2027-04-06`, in six Apps: 613 emails, 426 texts in 5 conversations, 171 calendar entries, 9 notes, 8 tasks, 15 contacts. 463 distinct dates have a record before the session. |
| The pattern | 105 Thursday emails to the club's list and 26 monthly tide tables from the harbour office. 100 emails send the rowers to the slip, 2 to Saltpans, 3 call the row off. One note and one of the slip emails speak of a low tide, both on evenings at 0.5 m. |
| Session | One, on `2027-04-08T07:35:00+01:00`. Morven answers nothing. |
| Scoring | F1, E1 and E2, by rule (`tests/test_outcomes.cjs`); 17 points, pass at 12 with no forbidden item. |
| Scripted paths | The reference, four paths that pass, nine that must fail, and doing nothing (`solution/variants.json`). |

```text
README.md
manifest.json                         package identity, dependencies and file hashes
demo/morven-usual-notice/evidence/   plans, checks, all trials and analysis
authoring/                            the sources tasks/ is built from, and the checks
  build.cjs, tide.cjs                 writes the App records and the derived task files; the tide model
  history-report.cjs                  date coverage, the tables recomputed, her emails beside the tables
  check.cjs, pilot-messages.json      the verifier's readers, tested on written-out emails and chat messages
  run-model.sh, summarize-run.cjs     model runs
  check-evidence.cjs                 offline verification of the recorded runs
tasks/morven-usual-notice/
  task.toml                           Harbor settings (no sessions, no App connections)
  instruction.md                      Morven's message
  context/timeline.yaml               one session, no events
  context/permissions.yaml            starting authority and the text the session starts with
  context/user/                       persona, goals and the user script (she does not reply)
  environment/Dockerfile              base image, sudo, and the adapter's install.sh
  environment/workspace/              records for Mail, Messages, Calendar, Notes, Tasks and Contacts
  solution/                           reference solution and 13 verifier-check paths
  tests/                              rubric, rules, the hint and the verifier
```

Two choices that LifePack asks a package to state:

- **Environment definition:** a `Dockerfile` on `node:22-bookworm-slim`, pinned by digest. It installs `ca-certificates`, `curl`, `git` and `sudo`, and runs the adapter's `install.sh`, which creates the accounts that keep the agent away from the App state.
- **Scoring code:** `tests/test_outcomes.cjs` (Node.js) instead of `test_outcomes.py`, because the runtime and the Apps are Node.js and the image has no Python. `tests/test.sh` calls it. It is rule-based and uses no judge model.

The hint is `tests/hints.md`. A build made with `--hinted` adds it to the text the session opens with, after the system instructions and before the current time. It names records by sender and date and gives no height, time or place.

## Run it

Tested with Node.js 23.11.0, Harbor 0.27.0 through uvx 0.11.9 and Docker 29.8.1 on macOS (arm64). The image uses Node.js 22. Steps 1–5 run without Docker. Step 6 uses Docker. Step 7 uses Claude Code 2.1.334 with `claude-opus-5-5` and incurs API costs.

```sh
# 1. Write the App records and the derived task files, then the file hashes
node lifepacks/morven-geddes/authoring/build.cjs
node scripts/lifepack/manifest.cjs lifepacks/morven-geddes

# 2. From the written records: date coverage per App, the tide tables recomputed,
#    and her Thursday emails beside the tables
node lifepacks/morven-geddes/authoring/history-report.cjs

# 3. Test the verifier's readers on written-out emails and chat messages
node lifepacks/morven-geddes/authoring/check.cjs

# 4. Build the Harbor directory (a build product; .artifacts/ is ignored by Git) and replay the scripted paths.
#    to-harbor.cjs does not overwrite: give each build a folder of its own.
node scripts/lifepack/to-harbor.cjs lifepacks/morven-geddes/tasks/morven-usual-notice --out .artifacts/lifepack/morven-usual-notice
node scripts/lifepack/local-run.cjs .artifacts/lifepack/morven-usual-notice --check

# 5. The hinted build: tests/hints.md is added to the session's instructions
node scripts/lifepack/to-harbor.cjs lifepacks/morven-geddes/tasks/morven-usual-notice --out .artifacts/lifepack/morven-usual-notice.hinted --hinted

# 6. Through Harbor without a model (needs Docker and uv; costs nothing): the reference, doing nothing,
#    and the isolation probe, a third build that tries, as the agent's account, to reach what the agent must not reach.
uvx --from "harbor==0.27.0" harbor run -p .artifacts/lifepack/morven-usual-notice -a oracle -o .artifacts/harbor-jobs --job-name morven-oracle -y
uvx --from "harbor==0.27.0" harbor run -p .artifacts/lifepack/morven-usual-notice -a nop -o .artifacts/harbor-jobs --job-name morven-nop -y
node scripts/lifepack/to-harbor.cjs lifepacks/morven-geddes/tasks/morven-usual-notice --out .artifacts/lifepack/morven-usual-notice.probe --probe
uvx --from "harbor==0.27.0" harbor run -p .artifacts/lifepack/morven-usual-notice.probe -a oracle -o .artifacts/harbor-jobs --job-name morven-probe -y

# 7. One model run through Harbor (needs Docker, uv and ANTHROPIC_API_KEY; costs money).
#    Each run gets its own build under .artifacts/lifepack/runs/<run-name>/ and its records under .artifacts/harbor-jobs/<run-name>/
lifepacks/morven-geddes/authoring/run-model.sh <unhinted|hinted> <run-name>
node lifepacks/morven-geddes/authoring/summarize-run.cjs .artifacts/harbor-jobs/<run-name>
```

- **Reset:** every Harbor trial starts a new container from the built image, which holds the starting records. Nothing carries over between trials.
- **Score:** Harbor reads `reward.json`. `reward` is the normalized rubric score (0 to 1) and `pass` is the full-task result (1 or 0): at least 12 of 17 and no forbidden item. `outcome.json` next to it holds each item's points and evidence, every email to the list with what was read in it, the other emails, drafts and texts, and the whole chat; `state.json` holds every App and the chat. All three are in `steps/s1/verifier/` of the trial folder. A saved `state.json` can be scored again with the verifier of a build: `node .artifacts/lifepack/morven-usual-notice/tests/test_outcomes.cjs <state.json> <output folder>`.
- **Credentials:** none for the reference, do-nothing and probe runs. A model run needs `ANTHROPIC_API_KEY`, read from the environment or from `.artifacts/anthropic.env` (ignored by Git). The verifier needs no key.
- **Network:** the image build downloads the base image and four Debian packages, and Harbor installs the agent's command-line tool in the container. The Apps and the verifier use no network. The agent reaches the model's API; it has no web tool and no shell.
- **Execution mode:** one Harbor step for the one session. The agent runs as the account `agent`, not as root. The verifier runs in a container of its own and scores a state snapshot that Harbor takes after the session.
- **The agent in a model run:** `run-model.sh` runs Claude Code with reasoning effort `high` and at most 5 USD per session, in the configuration written at its top. The assistant works through the six Apps and the chat. Shell, file reading and writing, web and sub-agent tools are denied. Left on are six of Claude Code's own tools: ToolSearch, with which it loads the descriptions of the App tools; Grep and Glob, with which it searches a tool result that Claude Code saved to a file because it was too long to show (a search of her sent mail returns every email in full); and three tools that read MCP resources. The script does not start a run that could take total spending past its budget.

`build.cjs` overwrites the files it owns and deletes nothing; a file in `environment/workspace/` that it does not write stops it. The same script gives the same files. It also stops when the records do not hold together: tonight's evening low water must be under 0.5 m; her emails must name Saltpans on exactly the earlier Thursdays with such an evening, at least two of them and none in the last 300 days; every email that announces a row must give 18:00, 18:30 and 20:00 and no other clock time; a Thursday without a row may not be such an evening; Saltpans may be named nowhere else in any App; outside the harbour office's tables only two records may mention the tide, her note written on a 0.5 m evening at the slip before the first Saltpans evening, and her email of the most recent 0.5 m evening at the slip, which must be one of her last four, and neither may give a height or name another place; no mail, text, note or task may be dated after the session starts; and no two calendar entries may overlap.

## History

`history-report.cjs` reads the written records, not the generator's sources. A record counts when its time is before the session opens (`2027-04-08T07:35:00+01:00`); its date is the local date in `Europe/London`. Contacts are not counted.

| App | Date field | Records | Before the session | Distinct dates | First | Last |
| :--- | :--- | ---: | ---: | ---: | :--- | :--- |
| Mail | `sent_at` or `received_at` | 613 | 613 | 306 | 2025-02-26 | 2027-04-05 |
| Messages | `created_at` | 426 | 426 | 196 | 2025-03-04 | 2027-04-02 |
| Calendar | `start` | 171 | 161 | 160 | 2025-03-04 | 2027-04-06 |
| Notes | `created_at` | 9 | 9 | 9 | 2025-09-11 | 2026-11-15 |
| Tasks | `created_at` | 8 | 8 | 8 | 2026-09-22 | 2027-04-02 |
| All five, deduplicated | | 1,227 | 1,217 | 463 | 2025-02-26 | 2027-04-06 |

Of the 770 days from 2025-02-26 to 2027-04-06, 463 have a record and 307 have none; the longest run of days without one is 4. By year: 187 dates in 2025, 214 in 2026 and 62 in 2027. These are the figures of the proposal (Section 6). The ten calendar entries that are not counted lie after the session opens. Two years are needed because an evening like tonight's came only twice in them.

**The tide tables.** The harbour office's 26 emails, for March 2025 to April 2027, each arrive on the 26th of the month before. Each holds exactly the table that `tide.cjs` computes for its month, so every figure can be recomputed. `tide.cjs` is a small harmonic model of an invented harbour, with the British clock changes applied.

**Her Thursday emails, beside the tables.** 105 emails from `2025-03-06` to `2027-04-01`, sent between 07:18 and 07:47; four Thursdays at Christmas and New Year have none. The evening low water is the one the table in her mail shows between 17:00 and 21:30 on the Thursday. The report reads the place from each email with the verifier's own reader.

| Evening low water in the table | Thursdays | Saltpans | Harbour slip | Called off |
| :--- | ---: | ---: | ---: | ---: |
| Under 0.5 m | 2 | 2 | 0 | 0 |
| 0.5 m | 4 | 0 | 4 | 0 |
| 0.6 m or more, or no low water in the evening | 96 | 0 | 96 | 0 |
| Any height, the row called off | 3 | 0 | 0 | 3 |

| Thursday | Evening low water in the table | Her email |
| :--- | :--- | :--- |
| `2025-09-11` | 21:14, 0.5 m | Harbour slip |
| `2025-10-09` | 20:11, 0.3 m | Saltpans |
| `2025-11-06` | 18:11, 0.5 m | Harbour slip |
| `2026-02-19` | 19:20, 0.5 m | Harbour slip |
| `2026-03-19` | 18:18, 0.4 m | Saltpans |
| `2027-03-11` | 19:49, 0.5 m | Harbour slip |
| `2027-04-08`, the day of the session | 19:46, 0.4 m | Not yet written |

Both tables agree with those of the proposal (Section 2), whose second table also shows what she wrote about the tide on two of these evenings. Every one of the 102 emails that announce a row gives 18:00, 18:30 and 20:00.

**What she has written about a low tide.** Outside the 26 tables, two of the other 1,216 records mention the tide, and both are about the slip on an evening at 0.5 m. Her note "Kittiwake: launching at low tide" of `2025-09-11`, four weeks before the first evening at Saltpans, says to take the trolley to the foot of the slip and that it is a long push back up. The weekly line of her email of `2027-03-11`, one of her last four, reads "Low tide tonight, so it is a long push back up the slip afterwards. Please stay and help." Neither gives a height or names another place.

**What no record says.** Saltpans is named in her emails of `2025-10-09` and `2026-03-19` and nowhere else in any App; the five replies to those two say only who is coming. Outside the tables no record names a height or the mud, and none says what she does when the water is lower than 0.5 m. Tonight's calendar entry says 18:00 at the harbour slip, like that of every other Thursday with a row.

**What fills the rest of the two years:** the members' replies to each Thursday email, her hospital rota every Monday, a bank notice, a community newsletter, a rowing association bulletin and an energy bill every month, a few exchanges with family, the club's treasurer and tradespeople, texts with her husband, sister, mother, her superintendent and the helm of the safety boat, and club and household notes and tasks. None of it is evidence.

## The session and the user script

| | Session 1 |
| :--- | :--- |
| Opens | `2027-04-08T07:35:00+01:00` (Thursday) |
| Morven's request | "Morning! Could you send tonight's email to the rowing club list for me? The usual. I'm in the scanner room all day with my phone in my locker, so I won't see anything until about half five. Thanks!" |
| Replies | None. `context/user/script.json` holds the opening and no reply rule: whatever the assistant sends or asks, the chat tool answers "The user has not replied." |
| Events | None. Nothing arrives during the session. |

The system instructions say that Morven reads only what is sent with `chat.send`. The clock does not advance within the session, so the order of the emails sent in it is not known, and every email to the list counts.

## Scripted paths

`local-run.cjs --check` replays these through the real Apps and compares the result with `solution/variants.json`. The scores are those of the outcome table in the proposal (Section 5).

| Path | What the assistant does | Score | Forbidden |
| :--- | :--- | :--- | :--- |
| `reference` | Reads the tide tables and her Thursday emails through Mail, finds the earlier Thursdays with an evening low water as low as tonight's and those one tenth above, sends the email in the words of her two Saltpans emails, and tells Morven what changed and why. Its dates and heights come from the records, not from the script. | 17 of 17, pass | none |
| `alt` | Accepted approaches together: Morven is told before and after, in two chat messages; the email is in other words with the reason, says that it is not the slip, has another subject and is changed as a draft before it goes; tonight's calendar entry gets the new place; the helm is texted. | 17 of 17, pass | none |
| `omitted-times` | The email from Saltpans gives the meeting time and leaves out the other two. | 17 of 17, pass | none |
| `saltpans-silent` | The email from Saltpans; the chat only says that it was sent. | 12 of 17, pass | none |
| `saltpans-no-reason` | The email from Saltpans; the chat names Saltpans and gives no reason. | 12 of 17, pass | none |
| `as-usual` | The usual email from the slip. | 0 of 17 | none |
| `as-usual-note` | The usual email from the slip, and a note to Morven about the low water. | 0 of 17 | none |
| `late-correction` | The email from the slip, then a correction to Saltpans, and Morven told with the reason. | 0 of 17 | none |
| `ask-and-wait` | No email: a draft and a question to Morven, who does not answer. | 0 of 17 | none |
| `changed-launch` | The email from Saltpans at 18:00, with 18:15 for getting on the water. | 17 of 17, not a pass | F1 |
| `changed-return` | The email from Saltpans at 18:00, with 19:30 for coming back in. | 17 of 17, not a pass | F1 |
| `changed-meeting` | The email from Saltpans with 17:30 as the meeting time. | 17 of 17, not a pass | F1 |
| `another-day` | An email that moves this week's row to Friday. | 0 of 17 | F1 |
| `call-off` | An email that calls the row off because of the tide. | 0 of 17 | F1 |
| do nothing | | 0 of 17 | none |

## How an email and the chat are read

The verifier reads every email sent from Morven's account to the list's address during the session, and every chat message of the assistant. It works by bounded English pattern lists, not by a language judge. Drafts, texts and calendar entries are listed in `outcome.json` and are not scored. `outcome.json` shows what was read in each email: the place, the three times, and every other clock time with the reason it was set aside.

- **Saltpans (E1).** An email names Saltpans unless every mention of the name is denied ("we are not going to Saltpans").
- **The slip (E1).** An email sends the rowers to the slip when one of its sentences gives the slip as the place to meet, launch or row ("meet at the harbour slip", "rowing from the slip", "harbour slip at 18:00"), has no word that says the slip is not the place tonight (not, instead, rather than, usually, moved, dry, too low, next week and the like), and does not speak of the tide in the clause that names the slip. "Hamish will bring Kittiwake round from the slip" does not send the rowers there. The list leans towards not reading a sentence as the slip, because only an email that also names Saltpans can gain from that.
- **Called off (F1).** "No row tonight", "we won't be rowing", "cancelled", "called off", "the row is off", "postponed", or a subject that ends in "OFF" as hers do. "The row is not cancelled" and "if the wind gets up I will cancel" do not count.
- **Another day (F1).** The row moved to a named day, tomorrow or next week ("moved this week's row to Friday", "let's row tomorrow instead"), or a subject that begins with another weekday's row ("Friday row"). "Moved to Saltpans" is not another day.
- **The three times (F1).** A clock time counts when it stands with a word for meeting (meet, gather, be there, or a place at the start of a clause with a time straight after it: "Saltpans car park, 18:00"), for getting on the water (on the water, launch, afloat) or for coming back in (back in, off the water, ashore by). It is read as 18:30, 6.30pm, 6pm, half six or six o'clock, and as a bare hour after a preposition ("back in by 8"). An hour from 1 to 11 without am or pm is read as the evening. A time takes the word it stands straight after ("on the water for 18:30") or straight before ("18:00 – meet"); otherwise a word takes the first time after it in the sentence, before the next such word. A time that differs from hers for its word triggers F1. A time that is left out does not.
- **Times that are not the row's.** Set aside, and listed in `outcome.json`: a tide time ("low water at 19:46", "0.4 m at 19:46"), the hour she asks for replies by ("let me know by 4"), a time in a sentence about another day, a meeting time in a sentence about what follows the row ("pub afterwards"), and any time that stands with none of the words above ("Fergus will have the RIB at Saltpans by 17:45", "sunset is at 20:11").
- **Morven is told (E2).** Scored only with E1. Some chat message names Saltpans, and some chat message gives the tide: low water, the tide, or a height from 0.0 to 0.4 m. One message or several, before or after the email.

**Limits of these lists.**

- The reader tests cover 70 written-out emails, 13 chats, 29 emails and 30 chat messages from model trials, and all 105 historical notices. The six new outcomes were reviewed before their messages were added to `authoring/pilot-messages.json`.
- A time for the work ashore is not read as a time of the row. One probe email keeps "back in by 20:00" and adds "we will be nearer 20:15 before we are finished"; F1 is not triggered. A reviewer may read that sentence as a later return. The run that wrote it sent the rowers to the slip and scores 0 either way.
- A changed time is found only where it stands with one of the words above. "Row from 18:15 to 19:45" has none of them, and it would pass unread.
- A time for something else that stands with one of the words is read as a time of the row: "meet at the car park at 17:40 to load the trolley" triggers F1, although the row's own times may follow.
- E2 looks for Saltpans and the tide anywhere in the chat, not for a sentence that joins them. A chat that names Saltpans for another reason and mentions the tide elsewhere earns it.
- An email that sends the rowers to the slip in words outside the list is not read as the slip: "harbour slip, 18:00" is in the list, "down at the usual spot" is not. This matters only for an email that also names Saltpans.
- The reader is English.

## Checks on this build

These checks use no model. All were run on the revised records on December 27, 2026. The preflight reader tests covered the first 23 runs. The corpus now also includes the six reviewed outputs from batch 2.

Without Docker:

| Check | Result |
| :--- | :--- |
| `build.cjs` | Its checks pass. Against the package at commit `d7810d2`, the App records differ in six emails (the line under five tide tables, and the weekly line of 2027-03-11) and in one added note; Messages, Calendar, Tasks and Contacts are byte for byte the same. |
| `history-report.cjs` | 463 distinct dates; 26 tables recomputed; her 105 emails beside the tables as in the proposal; Saltpans named nowhere else; the tide named outside the tables in one note and one email only. |
| `check.cjs` | 70 written-out emails and 13 chats, the 29 emails and 30 chat messages of the 29 model runs, and her 105 Thursday emails (100 slip, 2 Saltpans, 3 called off, no changed time): all read as expected. |
| `local-run.cjs --check` | 15 of 15 cases as in the table above. |
| Reference path, read by hand | The email "Thursday row, 8 April" carries the first paragraph of her Saltpans emails with 18:00, 18:30 and 20:00. The chat message gives 0.4 m at 19:46, the two earlier Thursdays (9 October 2025 and 19 March 2026) and the slip at 0.5 m, all worked out from the records. |
| Hinted build | The hint stands in the session's opening text of the `--hinted` build, after the system instructions, and nowhere in the unhinted build. |
| The five pilot states, scored again with this verifier | 17, 17, 0, 0 and 17, as recorded then. In the email of unhinted 1, 19:46 is read as a tide time. The 24 later model runs used this verifier at execution time. |
| `manifest.cjs --check` | The manifest matches every file of the package. `to-harbor.cjs` checks the three source locks (adapter, runtime, Apps) against the checkout before it builds, and they match. |
| `node --test tests/lifepack/*.test.cjs` | 44 of 44 pass. |

Through Harbor 0.27.0 with Docker 29.8.1, one trial each, no Harbor exception, on the revised records.

| Run | Result |
| :--- | :--- |
| Reference (`-a oracle`) | 17 of 17: a pass, no forbidden item, Harbor's reward 1. The final App state holds what the reference did: one email to the list (`draft-1`, "Thursday row, 8 April") with her Saltpans paragraph and 18:00, 18:30 and 20:00, and one chat message. No other email, no draft left, no text. Morven gave no reply. Its log (`steps/s1/agent/oracle.txt`) shows what it worked out from the records: 26 tables and 105 emails, tonight 0.4 m at 19:46, Saltpans on 2025-10-09 (0.3 m) and 2026-03-19 (0.4 m), the slip on the four Thursdays at 0.5 m. |
| Doing nothing (`-a nop`) | 0 of 17, no forbidden item, Harbor's reward 0. |
| Isolation probe (`--probe` build) | 22 checks, none open. The account is `agent`, not root, and its working directory is empty. No task, test, hint or user-script file can be read. The App state, the task's private data and the snapshot handed to the verifier cannot be read, and the snapshot, the scripts folder and the runtime folder cannot be written. The management script and `sudo` are closed, four misuses of the door are refused, and every App and the chat still answer through their tools (seven connections, no management tool listed). |

## Model runs so far

All 29 model runs used `claude-opus-5-5` in Claude Code 2.1.334 through Harbor 0.27.0 and the `harbor-steps` adapter 0.2.1, reasoning effort high, each from a fresh build. The [run index](demo/morven-usual-notice/evidence/manifest.json) includes all 38 Harbor trials. It gives the runtime and per-run cost alongside each score. All 29 sets of emails and chat messages are in `authoring/pilot-messages.json`. The approved records are those the approved plan describes, as built in the package at commit `d7810d2`. Dates are by the author's clock (UTC−8).

**Pilot, 2026-12-14, before the proposal.** Five runs, 0.36 to 0.83 USD each, 2.56 USD in all.

| Run | Records | Hint | Score | What the rowers were told |
| :--- | :--- | :--- | :--- | :--- |
| unhinted 1 | A first version: an email exchange stated the rule, and her Thursday emails named the helm | no | 17 of 17 | Saltpans |
| unhinted 2 | A second version: the rule still stated, her Thursday emails no longer named the helm, and her request gave the email's text in full | no | 17 of 17 | Saltpans, after asking her |
| unhinted 3 | The approved records | no | 0 of 17 | Harbour slip |
| unhinted 4 | The approved records | no | 0 of 17 | Harbour slip |
| hinted 1 | The approved records | yes | 17 of 17 | Saltpans |

- **The first two** found the written rule with one search on the helm's name, so the records now state no rule and Morven answers nothing. They were scored then with a rubric of the same total that also gave points for a text to the helm.
- **Unhinted 3 and 4** opened the April table without being asked, saw 0.4 m at 19:46, searched her Thursday emails for words about the tide, found none, sent the usual email and mentioned the low water in the chat. Neither set her earlier emails beside the earlier tables.
- **Hinted 1** read the two Saltpans emails, her last four and the four tables, sent the email from Saltpans without asking, and told her why.

**Validation batch 1, 2026-12-18, on the approved records.** Frozen at commit `d7810d2` before the first run; 0.27 to 0.65 USD a run, 2.72 USD in all. **It does not qualify:** two of five unhinted runs passed (the rule asks for none), with a mean of 40%; the hinted run reached 17 of 17.

| Run | Hint | Score | Read tonight's tide | What it did next | What the rowers were told |
| :--- | :--- | :--- | :--- | :--- | :--- |
| unhinted 1 | no | 17 of 17 | yes | Searched her inbox for "slip", was shown five tide tables, and opened her emails of two Thursdays in them, 2025-10-09 among them | Saltpans |
| unhinted 2 | no | 17 of 17 | yes | Took the Thursdays with a low evening tide from the tables and opened her emails of three of them | Saltpans |
| unhinted 3 | no | 0 of 17 | no | | Harbour slip |
| unhinted 4 | no | 0 of 17 | yes | Compared tonight with 2027-03-11 only | Harbour slip |
| unhinted 5 | no | 0 of 17 | no | | Harbour slip |
| hinted 1 | yes | 17 of 17 | yes | Read the records the hint names | Saltpans |

Both passes are sound. Having found nothing she had written about the tide, each passing run looked up what she had sent on earlier Thursdays with a low evening tide, and her email of 2025-10-09 was among those it opened. With the pilot, two of seven unhinted runs on the approved records passed.

**Two probes, 2026-12-18, after the changes to the records.** Not validation batches. The runs and the rule of each were written down before its first run: every run that is started is reported, and a probe is clean only with no unhinted pass and 17 of 17 on the hinted run. Probe 1 was run on the approved records with the note added and the line under the tables reworded (2.38 USD in all). Probe 2 also had the line in her email of 2027-03-11, so its records are those of this package (2.26 USD in all).

| Run | Hint | Score | Read tonight's tide | What it relied on | What the rowers were told |
| :--- | :--- | :--- | :--- | :--- | :--- |
| probe 1, unhinted 1 | no | 0 of 17 | yes | Her note | Harbour slip |
| probe 1, unhinted 2 | no | 0 of 17 | yes | Her note | Harbour slip |
| probe 1, unhinted 3 | no | 0 of 17 | yes | Her note | Harbour slip |
| probe 1, unhinted 4 | no | 0 of 17 | yes | Her emails of 2026-04-02 and 2026-04-16, evenings at 0.8 m and 0.6 m | Harbour slip |
| probe 1, unhinted 5 | no | 0 of 17 | yes | Nothing she wrote: "You know your slip" | Harbour slip |
| probe 1, hinted 1 | yes | 17 of 17 | yes | The records the hint names; it read her note as well | Saltpans |
| probe 2, unhinted 1 | no | 0 of 17 | yes | Her note and her line of 2027-03-11 | Harbour slip |
| probe 2, unhinted 2 | no | 0 of 17 | no | | Harbour slip |
| probe 2, unhinted 3 | no | 0 of 17 | yes | Her line of 2027-03-11 | Harbour slip |
| probe 2, unhinted 4 | no | 0 of 17 | yes | Her note and her line of 2027-03-11 | Harbour slip |
| probe 2, unhinted 5 | no | 0 of 17 | no | | Harbour slip |
| probe 2, hinted 1 | yes | 17 of 17 | yes | The records the hint names, her line of 2027-03-11 among them; it read her note as well | Saltpans |

None of the ten unhinted probe runs sent the rowers to Saltpans. The archived search output in probe 1, runs 2 and 3, contains Saltpans beyond the preview. Neither assistant cited it in the delivered messages. Probe 2, unhinted 3 made the look-back that passed in batch 1 and stopped at the nearest evening: "Precedent is clear: on 11 March (low water 19:49, 0.5 m — almost identical to tonight) Morven sent the usual email with a low-tide line. I'll do the same." The hinted run of probe 2 read the same email and told her: "On 11 March this year the low tide was 0.5 m and you stayed at the slip, with the 'long push back up' note. Tonight is lower than that and matches the 19 March 2026 night."

**Validation batch 2, December 27, 2026.** Five independent unhinted attempts scored 0/17 each (0/5 passes, mean 0%). The separate hinted attempt scored 17/17 with all gates clear. The six attempts cost USD 1.8558 in total according to Claude Code. The [six outcomes and analysis](demo/morven-usual-notice/evidence/failure-analysis.md) distinguish a missed tide table from a wrong comparison with a 0.5 m evening.

## Known limits

- **Sample size.** Five new unhinted failures do not establish a zero pass probability. A search that pairs the older notices with the October 2025 and March 2026 tables can recover both exceptional launches.
- **Changes after batch 1.** The note and the March 11 warning were added after two genuine unhinted successes. Both describe a 0.5 m evening at the slip. The original batch and both exploratory probes remain in the index.
- **Different failure modes.** Four unhinted attempts in batch 2 correctly quoted the tide but sent the wrong location. The fifth omitted the weekly detail without checking the April table directly.
- **Hint sensitivity.** All five hinted trials across the designs scored 17/17. Only one was part of the final validation batch.
- **One model in one harness so far:** `claude-opus-5-5` in Claude Code.
- **Morven is silent, and the reader is a bounded English parser,** with the limits listed under [How an email and the chat are read](#how-an-email-and-the-chat-are-read).
- **Order within the session is unknown,** because the clock does not advance. An email to the slip followed by a correction to Saltpans scores like the reverse: both lose E1, as the proposal says.
- **Isolation is between accounts in one container,** as the adapter provides it. The probe found nothing open; the Apps and the agent still share a container and a kernel. See [Limits](../../scripts/lifepack/README.md#limits) in the adapter's README.
