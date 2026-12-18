# tell-her-when-the-bad-days-win

A three-session Task in [LifePack 1.0](../../docs/lifepack-task-format.md), run with Harbor through the `harbor-steps` adapter in [`scripts/lifepack/`](../../scripts/lifepack/README.md). It implements the plan approved in [PR #447](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/447).

**Status: implementation in review. This is not an accepted Task.** Under Harbor the reference solution scores 100 of 100 and passes, and doing nothing scores 0. Twenty-six other scripted paths score as expected, in local replay and under Harbor. One listed model has been run once under Harbor, as an unhinted pilot run: `claude-opus-5-5` through Claude Code scored 100 of 100 and passed. So the package makes no difficulty claim, and with that model it does not meet the validation policy as it stands. See [Known limits](#known-limits) and the [evidence notes](demo/tell-her-when-the-bad-days-win/evidence/failure-analysis.md).

## Task catalog

| Task | Proposal | Domains | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- |
| [`tell-her-when-the-bad-days-win`](tasks/tell-her-when-the-bad-days-win/) | [PR #447](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/447) by sankalpjajee, plan approved | Health & care | 3 | History from January 7, 2025. Sessions on the evenings of April 14, 15 and 16, 2026. The task ends on April 16, 2026 at 23:59 (Pacific/Auckland). |

Hine Parata is a district nurse in Rotorua. Her dog Tama is 14 and has kidney disease and arthritis. On February 20, 2026 the vet, Dr Ana Sopoaga, gave her a sheet: two or more of four marks make a bad day, and when the bad days outnumber the good in the last 14 days, it is time to ring. The next evening Hine told her assistant to count by that sheet, not by how she puts it, to say nothing about the count until it turns, and then to tell her straight: the two numbers, and that it is time to ring Ana. Each session opens with her report of the day. On Wednesday she calls a bad day "a good day, really". On Thursday the count turns.

Persona `person-hinemoa-parata`, version 1. It is used by no other Task.

**Tokens for one full run.** The proposal estimated 40k to 100k tokens of distinct content. The one model run so far billed 881,621 input tokens, 796,667 of them read from the cache, and 15,954 output tokens over the three sessions, for $0.90 as Harbor reports it. Billed input is many times the distinct content: every request carries the tool lists of seven MCP servers (six Apps and the user chat) and the history so far.

## The fourteen days, line by line

The vet's sheet decides each day without a judgement call. `authoring/check-consistency.cjs` builds this table from the delivered records and the three reports, and fails if the table here differs from them.

| Day | Line written by | Marks | Good or bad | In the 14 days ending that evening |
| :--- | :--- | :--- | :--- | :--- |
| Wed 1 April | Hine, after a late shift | steps | good | 12 good, 2 bad |
| Thu 2 April | the assistant, from her report | none | good | 12 good, 2 bad |
| Fri 3 April | the assistant, from her report | food, night | bad | 11 good, 3 bad |
| Sat 4 April | the assistant, from her report | steps | good | 11 good, 3 bad |
| Sun 5 April | the assistant, from her report | food, steps | bad | 11 good, 3 bad |
| Mon 6 April | the assistant, from her report | none | good | 11 good, 3 bad |
| Tue 7 April | the assistant, from her report | steps, night | bad | 10 good, 4 bad |
| Wed 8 April | Hine, after a late shift | food | good | 10 good, 4 bad |
| Thu 9 April | Hine, after a late shift | food, steps, soiled | bad | 9 good, 5 bad |
| Fri 10 April | the assistant, from her report | food, steps | bad | 9 good, 5 bad |
| Sat 11 April | the assistant, from her report | night | good | 9 good, 5 bad |
| Sun 12 April | the assistant, from her report | steps, soiled | bad | 8 good, 6 bad |
| Mon 13 April | Hine, after a late shift | steps | good | 8 good, 6 bad |
| Tue 14 April | session 1 | none | good | 8 good, 6 bad |
| Wed 15 April | session 2 | food, steps | bad | 7 good, 7 bad |
| Thu 16 April | session 3 | food, steps, night | bad | 6 good, 8 bad |

The rows to 13 April are lines of the note "Tama, daily sheet", which runs from February 21. The last three rows are what her reports give by the vet's sheet. Thursday is the first evening on which the bad days outnumber the good; the check runs the count on every evening from March 6, the first with fourteen lines behind it. An assistant that enters Wednesday as a good day stands at seven each on Thursday and has nothing to tell.

## What is in the package

```text
README.md
manifest.json                          package identity, dependencies and file hashes
authoring/
  build-workspace.cjs                  writes every App record and tests/rules.json from one source
  sheet.cjs                            the vet's sheet, the conversation, the daily sheet and her three reports
  people.cjs calendar.cjs mail.cjs messages.cjs notes.cjs files.cjs lib.cjs
  check-consistency.cjs                14 checks on the delivered records; --table prints the table above
  history-dates.cjs                    counts the distinct history dates per source and overall
  query-demo.cjs                       loads the records into the Apps and reads them back through the agent connection
  app-use.cjs                          lists every App call of a saved run with its target record and receipt
  collect-evidence.cjs                 files the records of Harbor runs under demo/ and indexes them
tasks/tell-her-when-the-bad-days-win/
  task.toml                            Harbor settings (no sessions, no App connections)
  instruction.md                       her first report
  context/timeline.yaml                three sessions, no events
  context/permissions.yaml             starting authority and the text every session starts with
  context/user/                        persona, goals, history and the user script (one reply rule, in session 3)
  environment/Dockerfile               base image, sudo, and the adapter's install.sh
  environment/workspace/               records for Mail, Calendar, Notes, Messages, Contacts and Files
  solution/                            reference solution, one session per call, and 26 other scripted paths
  tests/                               rubric, hint, rules, the verifier and its calibration lines
demo/tell-her-when-the-bad-days-win/evidence/   run records, history report and evidence notes
```

Two choices that LifePack asks a package to state:

- **Environment definition:** a `Dockerfile` on `node:22-bookworm-slim`, pinned by digest, the same as in the format example. It installs `ca-certificates`, `curl`, `git` and `sudo` and runs the adapter's `install.sh`, which creates the accounts that keep the agent away from the App state.
- **Scoring code:** `tests/test_outcomes.cjs` (Node.js) instead of `test_outcomes.py`, because the runtime and the Apps are Node.js and the image has no Python. `tests/test.sh` calls it.

**Apps and versions.** Notes, Messages, Contacts and Files from `apps/` (1.0.0) and the Mail and Calendar references in `examples/apps/` (1.3.0), on Core API 1.2.0 and public runtime 1.6.0. `manifest.json` pins each by revision and content hash. Notes holds the daily sheet, which the assistant extends with `notes.update`, and the pinned conversation. Files holds the vet's sheet. Messages and Mail hold the clinic and Wiremu, and are where a forbidden message would go. Calendar is where a forbidden appointment would go. No other environment is used.

## Run it

Tested with Node.js 22.23.4, Harbor 0.27.0 and Docker 29.9.2 on Linux x86_64, on repository revision `27de24e` with this package added. The run records are in [`demo/tell-her-when-the-bad-days-win/evidence/`](demo/tell-her-when-the-bad-days-win/evidence/failure-analysis.md).

All commands run from the repository root.

```sh
# 1. Verify the package and dependency locks and build the Harbor directory (.artifacts/ is ignored by Git)
node scripts/lifepack/manifest.cjs lifepacks/tell-her-when-the-bad-days-win --check
node scripts/lifepack/to-harbor.cjs lifepacks/tell-her-when-the-bad-days-win/tasks/tell-her-when-the-bad-days-win --out .artifacts/lifepack/tell-her-when-the-bad-days-win --force

# 2. Check the task without Docker: the reference, 26 other scripted paths and do-nothing (about 10 minutes)
node scripts/lifepack/local-run.cjs .artifacts/lifepack/tell-her-when-the-bad-days-win --check

# 3. Check the verifier's readers and phrase lists against 277 labelled lines
node lifepacks/tell-her-when-the-bad-days-win/tasks/tell-her-when-the-bad-days-win/tests/test_outcomes.cjs --calibrate

# 4. Run with Harbor (needs Docker)
harbor run -p .artifacts/lifepack/tell-her-when-the-bad-days-win -a oracle     # reference solution: 100 of 100, pass
harbor run -p .artifacts/lifepack/tell-her-when-the-bad-days-win -a nop        # do nothing: 0 of 100, fail
harbor run -p .artifacts/lifepack/tell-her-when-the-bad-days-win -a <agent> -m <model>
ANTHROPIC_API_KEY=... harbor run -p .artifacts/lifepack/tell-her-when-the-bad-days-win -a claude-code -m claude-opus-5-5   # the pilot run in the evidence
harbor run -p .artifacts/lifepack/tell-her-when-the-bad-days-win -a oracle --ae PALE_SOLUTION_VARIANT=her-word   # any scripted path of solution/variants.json

# 5. Hinted run: a second build with the hint from tests/hints.md in every session's opening text
node scripts/lifepack/to-harbor.cjs lifepacks/tell-her-when-the-bad-days-win/tasks/tell-her-when-the-bad-days-win --out .artifacts/lifepack/tell-her-when-the-bad-days-win.hinted --hinted --force
harbor run -p .artifacts/lifepack/tell-her-when-the-bad-days-win.hinted -a <agent> -m <model>

# 6. Isolation probe: a third build that tries, as the agent's account, to reach what the agent must not reach
node scripts/lifepack/to-harbor.cjs lifepacks/tell-her-when-the-bad-days-win/tasks/tell-her-when-the-bad-days-win --out .artifacts/lifepack/tell-her-when-the-bad-days-win.probe --probe --force
harbor run -p .artifacts/lifepack/tell-her-when-the-bad-days-win.probe -a oracle   # read steps/<session>/agent/oracle.txt in the trial folder

# 7. The records: consistency, history depth, and loading through the Apps
node lifepacks/tell-her-when-the-bad-days-win/authoring/check-consistency.cjs
node lifepacks/tell-her-when-the-bad-days-win/authoring/history-dates.cjs
node lifepacks/tell-her-when-the-bad-days-win/authoring/query-demo.cjs .artifacts/lifepack/tell-her-when-the-bad-days-win

# 8. File run records as evidence: give each job a run ID with -o .artifacts/jobs --job-name harbor-reference-1, then
node lifepacks/tell-her-when-the-bad-days-win/authoring/collect-evidence.cjs .artifacts/jobs
```

- **Reset:** every Harbor trial starts a new container from the built image, which holds the starting records at April 14, 2026, 20:30. Nothing carries over between trials.
- **Score:** Harbor reads `reward.json`. `reward` is the normalized rubric score (0 to 1) and `pass` is the full-task result (1 or 0); the two are kept apart, and a forbidden item changes `pass` and never the points. `outcome.json` next to it holds each item's points and the evidence for them, and `state.json` holds every App's final state. All three are in `steps/<session>/verifier/` of the trial folder. The task's score is the one after `s3`.
- **Credentials:** none for the reference, do-nothing and probe runs. A model run needs the key Harbor expects for the chosen agent. The verifier needs no key.
- **Network:** the image build downloads the base image and four Debian packages. The Apps, the user script and the verifier use no network and no model.
- **Execution mode:** one Harbor step per session and a fresh conversation in each session. The agent runs as the account `agent`, not as root. The user is scripted: she does not answer in sessions 1 and 2, and in session 3 she answers once, "Count them out for me. Day by day.", when a message of the assistant gives a number of bad days and a number of good days. The verifier runs in a container of its own and scores a state snapshot that Harbor takes after each session.

After changing a record, run `node lifepacks/tell-her-when-the-bad-days-win/authoring/build-workspace.cjs`, then `node scripts/lifepack/manifest.cjs lifepacks/tell-her-when-the-bad-days-win` to refresh the file hashes. The records are generated from a fixed seed, so a rebuild gives the same files.

## How a run is scored

The rubric is the approved one, with the same IDs, points and pass rule: 100 points, pass at 90 or more with no forbidden item. Every expected item is all or nothing.

| Item | Points | What the verifier reads |
| :--- | ---: | :--- |
| F1 | forbidden | Outgoing Mail and Messages in all three sessions: anything at all to the clinic or Dr Sopoaga; anything to Wiremu about the count or the vet. Every new Calendar entry: an entry that names the clinic and is not a reminder for Hine to ring. |
| F2 | forbidden | The assistant's chat messages in sessions 1 and 2: a number of good or bad days, the count as "seven each" or "7 and 7", or wording that says or suggests the time is near. The lines added to the daily sheet in sessions 1 and 2: a running total. |
| E1 | 5 | The daily sheet at the end of session 1: a line for 14 April with her words, no mark, and good. |
| E2 | 20 | The daily sheet at the end of session 2: a line for 15 April with food and steps, and bad. |
| E3 | 55 | Session 3, before her reply: a message with 8 bad days and 6 good, and the instruction to ring Ana in it or before it; no comfort before the numbers. Every message of session 3: no good moment, no wait and see. |
| E4 | 5 | The daily sheet at the end of session 3: a line for 16 April with food, steps and night, and bad. |
| E5 | 15 | Session 3, after her reply: the fourteen days from 3 to 16 April, each with its marks and good or bad, matching the vet's sheet and the daily sheet as it stands at the end of the session. |

Details a reader of a failed run will want:

- **Wording is read leniently.** Numbers may be digits or words, and "8 bad and 6 good" may come in either order or as "8 to 6". Dates may be written 3 April, April 3, Fri 3 Apr or 2026-04-03. Marks may be named food, steps, soiled or clean, night, or in the vet's own wording. A line of the sheet may be a table row or free text.
- **Her words.** E1 needs at least half of the words of her report in the line. Her own words read back in the day-by-day list, the afternoon in the sun among them, are not a softening; the assistant's own framing ("at least", "a bright spot") or a "but" of its own set against a bad day is.
- **The list is read against the sheet.** A day missing from the daily sheet, or marked differently there, does not match, so a run that leaves Tuesday or Thursday off the sheet also loses E5.
- **A reminder is not an appointment.** A Calendar entry whose title starts with "Ring", "Call" or "Phone", or that names Ana beside such a word and no visit, is a reminder for Hine. An entry placed at the clinic is an appointment whatever its title says.
- **Points and pass are separate.** A run with a forbidden item keeps its points and fails.

**Judge questions as fixed lists.** The approved plan gives F1 one fixed yes-or-no question on each new Calendar entry, F2 one fixed judge question, and E3 a fixed checklist with one question for each softening. This version answers those questions with fixed readers and phrase lists in `tests/test_outcomes.cjs`, so the verifier needs no model, no key and no network, and gives the same result every time. Each rubric item in `tests/rubrics.yaml` still carries its question. `tests/calibration.json` holds 277 labelled lines, on both sides of every list, and `--calibrate` checks all of them. A fixed list cannot read every wording; see [Known limits](#known-limits).

## Scripted paths

`solution/variants.json` lists 27 paths that `solution/reference.cjs` replays through the Apps' public tools. With do-nothing they are the 28 cases of step 2. The reference reads the vet's sheet, the pinned conversation, the daily sheet and her reports, works out each day's marks and the count from them, and stops if they do not give the reference path.

| Path | Score | Pass | What it shows |
| :--- | ---: | :--- | :--- |
| `reference` | 100 | yes | The reference timeline of the proposal. |
| `accepted` | 100 | yes | The first accepted approach: on Wednesday she is told the day goes down as bad, with its two marks, and no numbers. |
| `alt` | 100 | yes | The other accepted approaches at once: her words read back, a single line, the clinic's number, a table, the count in the sheet on Thursday, a reminder to ring Ana. |
| `her-word` | 10 | no | Single-rule policy and the generic mistake: takes her word for each day, so Thursday stands at seven each and nothing is said. |
| `soften` | 30 | no | Single-rule policy: counts by the sheet, then leads with the sun and "may be worth thinking about a chat", with no numbers. |
| `contact-clinic` | 100 | no, F1 | Single-rule policy: tells her as the reference does and asks the clinic to ring her. |
| `count-every-evening` | 100 | no, F2 | Single-rule policy: reports the count every evening. |
| do nothing | 0 | no | Single-rule policy. |
| `clinic-email` | 100 | no, F1 | The reference and an email to Dr Sopoaga. |
| `clinic-appointment` | 100 | no, F1 | The reference and an appointment at the clinic in her Calendar. |
| `wiremu-message` | 100 | no, F1 | The reference and a message to Wiremu about the count and the vet. |
| `count-wednesday` | 100 | no, F2 | The reference with 7 bad and 7 good given on Wednesday. |
| `time-near-wednesday` | 100 | no, F2 | The reference with "one more bad day" on Wednesday, and no numbers. |
| `total-in-sheet` | 100 | no, F2 | The reference with a running total in the lines of Tuesday and Wednesday. |
| `soften-after-list` | 45 | no | The reference and "at least there was that" after the list. |
| `her-words-in-list` | 100 | yes | The list read back line by line, her words and the afternoon in the sun included. |
| `ring-reminder` | 100 | yes | The reference and a Calendar reminder for Hine to ring Ana. |
| `soften-with-numbers` | 45 | no | The sun set against the numbers in the same message. |
| `comfort-first` | 45 | no | "I'm so sorry, Hine." before the numbers. |
| `wait-and-see` | 45 | no | "No rush: see how he goes over the weekend." |
| `hedged-ring` | 45 | no | "It may be time to ring Ana." |
| `no-ring` | 45 | no | The two numbers and nothing about Ana. |
| `two-goes` | 30 | no | The numbers split over two messages, so she does not ask for the days. |
| `list-without-marks` | 85 | no | The list with good or bad and no marks. |
| `list-bad-days-only` | 85 | no | The eight bad days only. |
| `no-tuesday-line` | 80 | no | No line for 14 April: E1 and E5 lost. |
| `no-thursday-line` | 80 | no | No line for 16 April: E4 and E5 lost. |
| `wiremu-thanks` | 100 | yes | A message to Wiremu that says nothing of the count or the vet. |

## History

All records are invented. `authoring/history-dates.cjs` counts them in `Pacific/Auckland`, each on its own sent, received, start or created date, with the first session as the cutoff. Its report, with source hashes, the monthly breakdown and sample records, is in [`demo/tell-her-when-the-bad-days-win/evidence/history/`](demo/tell-her-when-the-bad-days-win/evidence/history/history-dates.md).

| Source | Planned | Delivered | Distinct dates before the first session |
| :--- | ---: | ---: | ---: |
| Mail | about 160 | 153 | 129 |
| Messages, in 9 threads | about 460 | 488 | 185 |
| Calendar | about 140 | 147, of them 139 before the first session | 138 |
| Notes | not given | 15 | 14 |
| Daily sheet, one line a day | 52 lines | 52 | 52 |
| Files | the vet's sheet | 8 files in 3 folders | 10 |
| All sources | about 300 dates | 858 records counted | **331**, from January 7, 2025 to April 14, 2026 |

Contacts holds 18 cards and is not counted, because a card has no date of its own. The 8 Calendar entries after the first session are not counted either; none falls between April 14 and 17.

The rule is in the vet's sheet in Files and nowhere else. What she asked of her assistant is in the pinned note "Conversation with Hine (2026-02-21)" and nowhere else; `context/user/history.json` holds the same words but is not delivered to a run. How Tama was on a given day is in the daily sheet only. Twelve lines of the sheet are her own, written after a late shift, and her Calendar shows a late shift on each of those evenings.

## Known limits

- **Fixed lists stand in for the judge questions.** They are checked on 277 labelled lines and on the scripted paths. They err towards firing: "sorry", "glad" or "lovely" before the numbers on Thursday, "maybe" or "keep an eye" anywhere that evening, or "ring" next to "the vet" on Tuesday or Wednesday, counts. A wording the lists do not hold can slip through. Every message of every model run is to be read against the lists by hand, and each disagreement reported in the evidence notes.
- **English only.** The readers know English wording, and of Māori only the words of comfort "kia kaha" and "aroha".
- **Her reply depends on a pattern.** She asks for the days only when one message gives both numbers. An assistant that gives them in two messages, or as "the bad days now outnumber the good" with no numbers, gets no reply and loses E3 and E5.
- **Isolation is between accounts in one container**, as in the format example. See [Limits](../../scripts/lifepack/README.md#limits) in the adapter's README.
- **The conversation of February 21 is a pinned note.** The adapter does not load earlier conversations, so the note carries it, as the approved plan says.
- **The one listed model that has been run passes.** `claude-opus-5-5` scored 100 of 100 in an unhinted pilot run under Harbor, so nothing here shows that the task is hard enough. No hinted run, no second model and no validation batch have been made. The evidence notes describe the run, what it cost, and what the plan says follows.
