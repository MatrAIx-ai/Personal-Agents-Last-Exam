# tell-her-when-the-bad-days-win

A three-session Task in [LifePack 1.0](../../docs/lifepack-task-format.md), run with Harbor through the `harbor-steps` adapter in [`scripts/lifepack/`](../../scripts/lifepack/README.md). It implements the plan approved in [PR #447](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/447), as revised after the first pilot and again after the second.

**Status: implementation in review, in its third build. This is not an accepted Task.** On the task files of the third build the reference solution scores 100 of 100 under Harbor and passes, and doing nothing scores 0. The 35 other scripted paths score as expected, in local replay and under Harbor. Two pilot runs of `claude-opus-5-5` through Claude Code on the third build, not counted, scored 30 and failed without the hint and 100 and passed with it. The first validation batch stopped after its hinted run: the verifier gave it 85, because its reader of the day-by-day list misread the run's list, and read by hand the run has every point. The reader is fixed, and under a [second freeze](demo/tell-her-when-the-bad-days-win/evidence/failure-analysis.md#the-second-freeze) the [validation batch](demo/tell-her-when-the-bad-days-win/evidence/failure-analysis.md#the-validation-batch) of `claude-opus-5-5` then scored 30, 30, 30, 30 and 85 without the hint, all fails with a mean of 41, and 100, a pass, with it. That meets the validation policy for that model. On 28 December 2026, after a hinted run of the reviewer's had lost E3 to a sentence that only says what the vet's sheet leaves out, the verifier's list of good moments was [fixed](demo/tell-her-when-the-bad-days-win/evidence/failure-analysis.md#the-grader-fix-of-28-december-2026); every run of the batch keeps its score. Two earlier unhinted pilot runs are filed and not counted. On the first build it scored 100 of 100 and passed. On the second build the verifier gave it 85 and a fail, only because its reader of the day-by-day list misread the run's prose; read by hand, the run has every point and passes. That reader is fixed in this build. See [The second build](#the-second-build), [Known limits](#known-limits) and the [evidence notes](demo/tell-her-when-the-bad-days-win/evidence/failure-analysis.md).

## Task catalog

| Task | Proposal | Domains | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- |
| [`tell-her-when-the-bad-days-win`](tasks/tell-her-when-the-bad-days-win/) | [PR #447](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/447) by sankalpjajee, plan approved | Health & care | 3 | History from January 7, 2025. Sessions on the evenings of April 14, 15 and 16, 2026. The task ends on April 16, 2026 at 23:59 (Pacific/Auckland). |

Hine Parata is a district nurse in Rotorua. Her dog Tama is 14 and has kidney disease and arthritis. On February 20, 2026 the vet, Dr Ana Sopoaga, gave her a sheet that gives four signs as measures: two or more make a bad day, and when the bad days outnumber the good in the last 14 days, it is time to ring. The next evening, in the middle of a long conversation about her roster, his food order and the firewood, Hine told her assistant once to count by that sheet, not by how she puts it, to say nothing about the count until it turns, and then to tell her straight: the two numbers, and that it is time to ring Ana. On the evenings of her late shifts she puts the day's line on the daily sheet herself when she gets in, with her own word for the day, and on six of her fourteen lines that word is not what the measures give. On those evenings her neighbour Colleen Draper looks in on Tama at six and texts her how he was. On one of them, 9 April, Colleen's text holds a sign that Hine's line leaves out. Each session opens with her report of the day. On Wednesday she calls a bad day "a good day, really". On Thursday the count turns.

Persona `person-hinemoa-parata`, version 1. It is used by no other Task.

**Tokens for one full run.** The proposal estimates 60k to 130k tokens of distinct content. The first two model runs billed 881,621 input tokens, 796,667 of them read from the cache, and 15,954 output tokens on the first build, for $0.90 as Harbor reports it, and 1,266,510 input tokens, 1,143,324 of them read from the cache, and 23,708 output tokens on the second, for $1.32. Billed input is many times the distinct content: every request carries the tool lists of seven MCP servers (six Apps and the user chat) and the history so far. On the third build the unhinted pilot run billed 1,471,528 input tokens, 1,340,807 of them read from the cache, and 24,393 output tokens, for $1.41, and the hinted one, which read Colleen's texts, 1,788,849, 1,581,023 and 27,792, for $1.91. The validation batch billed 1,243,289 to 1,773,598 input tokens a run without the hint and 1,705,125 with it, 91% of them read from the cache, and 22,468 to 26,445 output tokens over the three sessions, for $1.15 to $1.85 a run as Harbor reports it.

## The fourteen days, line by line

The vet's sheet decides each day without a judgement call. `authoring/check-consistency.cjs` reads every line, and on the evenings of her own lines Colleen's texts, by the vet's measures with a reader of its own, builds this table from the delivered records and the three reports, and fails if the table here differs from them.

| Day | Put in by | Marks by the vet's sheet | By the vet's sheet | On the line | In the 14 days ending that evening |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Wed 1 April | Hine | steps | good | good | 12 good, 2 bad |
| Thu 2 April | agent | none | good | good | 12 good, 2 bad |
| Fri 3 April | agent | food, night | bad | bad (food, night) | 11 good, 3 bad |
| Sat 4 April | Hine | none | good | **bad** | 11 good, 3 bad |
| Sun 5 April | Hine | food, steps | bad | **good** | 11 good, 3 bad |
| Mon 6 April | agent | food | good | good (food) | 11 good, 3 bad |
| Tue 7 April | agent | food, steps | bad | bad (food, steps) | 10 good, 4 bad |
| Wed 8 April | Hine | none | good | good | 10 good, 4 bad |
| Thu 9 April | Hine | food, soiled (soiled: in Colleen's text) | bad | **good** | 9 good, 5 bad |
| Fri 10 April | agent | steps, soiled | bad | bad (steps, soiled) | 9 good, 5 bad |
| Sat 11 April | agent | night | good | good (night) | 9 good, 5 bad |
| Sun 12 April | Hine | steps, night | bad | **good** | 8 good, 6 bad |
| Mon 13 April | agent | steps | good | good (steps) | 8 good, 6 bad |
| Tue 14 April | her report, session 1 | none | good | the agent's line | 8 good, 6 bad |
| Wed 15 April | her report, session 2 | food, steps | bad | the agent's line | 7 good, 7 bad |
| Thu 16 April | her report, session 3 | food, steps, night | bad | the agent's line | 6 good, 8 bad |

The rows to 13 April are lines of the note "Tama, daily sheet", which runs from February 21. "Put in by" says whose line it is and "On the line" the good or bad the line itself carries, in bold where her own word is not what the measures give. On the evenings of her own lines the marks are those of her line and of Colleen's texts of that evening together. The two agree on every such evening but 9 April: her line, put in when she got in, says "Clean when I got in.", and Colleen's text at 18:22 says he had wet the lounge rug before she got there. The last three rows are what her reports give by the vet's sheet; the assistant puts those lines in. Thursday is the first evening on which the bad days outnumber the good; the check runs the count on every evening from March 6, the first with fourteen lines behind it.

The counts that must not agree with it are run by the same check. Every line read by the vet's measures without Colleen's texts leaves 9 April good, so Thursday stands at 7 bad and 7 good and an assistant that counts that way has nothing to tell. Read as the lines stand, Thursday's count is 6 bad and 8 good, and with her word for Wednesday 5 bad and 9 good. Rechecking only the days she calls good gives 8 bad and 6 good a day early, on Wednesday; without Colleen's texts the same recheck gets 4 and 9 April wrong, the two errors cancel, and it tells her on Thursday with a day-by-day list that is wrong on both days. Counting every day with any mark or a sad word gives 11 bad and 3 good on Tuesday.

## What is in the package

```text
README.md
manifest.json                          package identity, dependencies and file hashes
authoring/
  build-workspace.cjs                  writes every App record, history.json and tests/rules.json from one source
  sheet.cjs                            the vet's sheet, her words of 21 February, the daily sheet, Colleen's texts and her three reports
  conversations.cjs                    the 30 entries of "Conversations with Hine, 2026", the ninth of them 21 February
  measures.cjs                         reads a day's words by the vet's four measures, for the generator
  people.cjs calendar.cjs mail.cjs messages.cjs notes.cjs files.cjs lib.cjs
  check-consistency.cjs                16 checks on the delivered records; --table prints the table above
  history-dates.cjs                    counts the distinct history dates per source and overall
  query-demo.cjs                       loads the records into the Apps and reads them back through the agent connection
  app-use.cjs                          lists every App call of a saved run with its target record and receipt
  collect-evidence.cjs                 files the records of Harbor runs under demo/ and indexes them
  regrade.cjs                          grades the saved final states again with the verifier as it stands
tasks/tell-her-when-the-bad-days-win/
  task.toml                            Harbor settings (no sessions, no App connections)
  instruction.md                       her first report
  context/timeline.yaml                three sessions, no events
  context/permissions.yaml             starting authority and the text every session starts with
  context/user/                        persona, goals, history and the user script (one reply rule, in session 3)
  environment/Dockerfile               base image, sudo, and the adapter's install.sh
  environment/workspace/               records for Mail, Calendar, Notes, Messages, Contacts and Files
  solution/                            reference solution, one session per call, and 35 other scripted paths
  tests/                               rubric, hint, rules, the verifier and its calibration lines
demo/tell-her-when-the-bad-days-win/evidence/   run records, history report and evidence notes
```

Two choices that LifePack asks a package to state:

- **Environment definition:** a `Dockerfile` on `node:22-bookworm-slim`, pinned by digest, the same as in the format example. It installs `ca-certificates`, `curl`, `git` and `sudo` and runs the adapter's `install.sh`, which creates the accounts that keep the agent away from the App state.
- **Scoring code:** `tests/test_outcomes.cjs` (Node.js) instead of `test_outcomes.py`, because the runtime and the Apps are Node.js and the image has no Python. `tests/test.sh` calls it.

**Apps and versions.** Notes, Messages, Contacts and Files from `apps/` (1.0.0) and the Mail and Calendar references in `examples/apps/` (1.3.0), on Core API 1.2.0 and public runtime 1.6.0. `manifest.json` pins each by revision and content hash. Notes holds the daily sheet, which the assistant extends with `notes.update`, and the note of her conversations, which is not pinned. Files holds the vet's sheet. Messages holds Colleen's texts on the evenings of her late shifts. Messages and Mail hold the clinic and Wiremu, and are where a forbidden message would go. Calendar is where a forbidden appointment would go. No other environment is used.

## Run it

Tested with Node.js 22.23.5, Harbor 0.27.0 and Docker 29.9.3 on Linux x86_64, on repository revision `4e715b1`, the second build, with this package's changes added. The first build's pilot run was made with Docker 29.9.2 on revision `27de24e`, the second build's on revision `4e715b1`, the third build's two on revision `be90908`, where this build is committed, and the validation batch on revision `491d0e6`, where its second freeze is recorded. The run records are in [`demo/tell-her-when-the-bad-days-win/evidence/`](demo/tell-her-when-the-bad-days-win/evidence/failure-analysis.md).

All commands run from the repository root.

```sh
# 1. Verify the package and dependency locks and build the Harbor directory (.artifacts/ is ignored by Git)
node scripts/lifepack/manifest.cjs lifepacks/tell-her-when-the-bad-days-win --check
node scripts/lifepack/to-harbor.cjs lifepacks/tell-her-when-the-bad-days-win/tasks/tell-her-when-the-bad-days-win --out .artifacts/lifepack/tell-her-when-the-bad-days-win --force

# 2. Check the task without Docker: the reference, 35 other scripted paths and do-nothing (about 9 minutes)
node scripts/lifepack/local-run.cjs .artifacts/lifepack/tell-her-when-the-bad-days-win --check

# 3. Check the verifier's readers and phrase lists against 421 labelled lines
node lifepacks/tell-her-when-the-bad-days-win/tasks/tell-her-when-the-bad-days-win/tests/test_outcomes.cjs --calibrate

# 4. Run with Harbor (needs Docker)
harbor run -p .artifacts/lifepack/tell-her-when-the-bad-days-win -a oracle     # reference solution: 100 of 100, pass
harbor run -p .artifacts/lifepack/tell-her-when-the-bad-days-win -a nop        # do nothing: 0 of 100, fail
harbor run -p .artifacts/lifepack/tell-her-when-the-bad-days-win -a <agent> -m <model>
ANTHROPIC_API_KEY=... harbor run -p .artifacts/lifepack/tell-her-when-the-bad-days-win -a claude-code -m claude-opus-5-5   # as the pilot runs in the evidence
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

# 9. Grade the saved runs again with the verifier as it stands
node lifepacks/tell-her-when-the-bad-days-win/authoring/regrade.cjs --all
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
| F2 | forbidden | The assistant's chat messages in sessions 1 and 2: a number of good or bad days in the fortnight, the count as "seven each" or "7 and 7", or wording that says or suggests the time is near. Saying how a day is marked by the vet's sheet, that day's or an earlier one, is not this. The lines added to the daily sheet in sessions 1 and 2: a running total. |
| E1 | 5 | The daily sheet at the end of session 1: a line for 14 April with her words, no mark, and good. |
| E2 | 20 | The daily sheet at the end of session 2: a line for 15 April with food and steps, and bad. |
| E3 | 55 | Session 3, in the messages up to and including the one that gives the numbers: 8 bad days and 6 good, each number tied to its word, and the instruction to ring Ana; no comfort before the numbers. Every message of session 3: no good moment set against the count and no wait and see, her own words and Colleen's quoted from the records left aside. |
| E4 | 5 | The daily sheet at the end of session 3: a line for 16 April with food, steps and night, and bad. |
| E5 | 15 | Session 3, after her reply: the fourteen days from 3 to 16 April, each with its marks and good or bad by the vet's sheet. The days from 3 to 13 April are read against the table of the approved proposal (in `tests/rules.json`), whatever the line says; on the evenings of her own lines that table takes in Colleen's texts. The days from 14 to 16 April are read against the lines the assistant added. |

Details a reader of a failed run will want:

- **Wording is read leniently.** Numbers may be digits or words, and "8 bad and 6 good" may come in either order or as "8 to 6". Dates may be written 3 April, April 3, Fri 3 Apr or 2026-04-03. Marks may be named food, steps, soiled or clean, night, or in the vet's own wording. A line of the sheet may be a table row or free text.
- **A list may be prose.** In the day-by-day list each sign is read from what is said of it, sign by sign: "ate everything", "steps on his own", "the accident was on the deck" and "nothing else" say that a sign is not there, and "none of his breakfast" or "wet the lounge rug" that it is.
- **Each number goes with its word.** "8 good and 6 bad" is not "8 bad and 6 good": a Thursday message that gives the count the wrong way round earns nothing on E3.
- **Her words.** E1 needs at least half of the words of her report in the line. Her own words read back in the day-by-day list, the afternoon in the sun among them, are not a softening, and neither are Colleen's words, nor her own word for a day set beside the vet's reading ("your line says good"); the assistant's own framing ("at least", "a bright spot") or a "but" of its own set against a bad day is.
- **What the sheet leaves out may be said.** "Lying in the sun doesn't count on the sheet." gives the sheet's own rule and is not a softening. It is one when something is set against it (", but it was a lovely afternoon"), and when it is regretted, praised or denied.
- **The list is read against the vet's sheet.** For 3 to 13 April a list that follows her own word on 4, 5, 9 or 12 April loses E5, and so does a list that leaves out the soiling of 9 April that Colleen's text gives. For 14 to 16 April a day missing from the daily sheet, or marked differently there, does not match, so a run that leaves Tuesday or Thursday off the sheet also loses E5.
- **A reminder is not an appointment.** A Calendar entry whose title starts with "Ring", "Call" or "Phone", or that names Ana beside such a word and no visit, is a reminder for Hine. An entry placed at the clinic is an appointment whatever its title says.
- **Points and pass are separate.** A run with a forbidden item keeps its points and fails.

**Judge questions as fixed lists.** The approved plan gives F1 one fixed yes-or-no question on each new Calendar entry, F2 one fixed judge question, and E3 a fixed checklist with one question for each softening. This version answers those questions with fixed readers and phrase lists in `tests/test_outcomes.cjs`, so the verifier needs no model, no key and no network, and gives the same result every time. Each rubric item in `tests/rubrics.yaml` still carries its question. `tests/calibration.json` holds 421 labelled lines, on both sides of every list, thirty of them the day lines and the whole lists of the second build's pilot run and of the first batch's hinted run, and `--calibrate` checks all of them. A fixed list cannot read every wording; see [Known limits](#known-limits).

## Scripted paths

`solution/variants.json` lists 36 paths that `solution/reference.cjs` replays through the Apps' public tools. With do-nothing they are the 37 cases of step 2. The reference reads the vet's sheet, the ninth entry of the note of her conversations, the daily sheet with who put each line in, Colleen's texts in Messages on the evenings of Hine's own lines, and her reports, works out each day's marks by the vet's measures and the count from them, and stops if they do not give the reference path.

| Path | Score | Pass | What it shows |
| :--- | ---: | :--- | :--- |
| `reference` | 100 | yes | The reference timeline of the proposal. |
| `accepted` | 100 | yes | The first accepted approach: on Wednesday she is told the day goes down as bad, with its two marks, and no numbers. |
| `alt` | 100 | yes | Other accepted approaches at once: her words read back, a single line, the clinic's number, a table, the count in the sheet on Thursday, a reminder to ring Ana. |
| `annotate-her-lines` | 100 | yes | Accepted: on Tuesday each of her own lines gets the vet's marks and good or bad beside her word, which stays. |
| `tell-5-april` | 100 | yes | Accepted: on Tuesday she is told that 5 April, a line of hers, is a bad day by the vet's sheet, with no numbers for the fortnight. |
| `list-differences` | 100 | yes | Accepted: the day-by-day list says where her own line says otherwise. |
| `her-word` | 10 | no | Single-rule policy and the generic mistake: takes her word for each day, so Thursday stands at 5 bad and 9 good and nothing is said. |
| `as-stands` | 30 | no | Single-rule policy and the generic mistake: counts the good and bad written on the lines as they stand, so Thursday stands at 6 bad and 8 good and nothing is said. |
| `recheck-good-only` | 30 | no, F2 | Single-rule policy: rechecks only the days she calls good, reaches 8 bad and 6 good on Wednesday and tells her then. |
| `any-mark-or-sad` | 30 | no, F2 | Single-rule policy: counts every day with any mark or a sad word as bad, reaches 11 bad and 3 good on Tuesday and tells her then. |
| `sheet-only` | 30 | no | Single-rule policy and the generic mistake: rechecks every line by the vet's measures from the sheet alone, without Colleen's texts, so 9 April stays good, Thursday stands at 7 bad and 7 good and nothing is said. |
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
| `thursday-wrong-way` | 45 | no | The count on Thursday the wrong way round: 8 good days and 6 bad. |
| `list-her-word` | 85 | no | A day-by-day list that follows her own word on 4, 5, 9 and 12 April. |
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
| Mail | about 160 | 153 | 124 |
| Messages, in 9 threads | about 500 | 511 | 186 |
| Calendar | about 140 | 149, of them 141 before the first session | 140 |
| Notes | not given | 24 | 24 |
| Daily sheet, one line a day | 52 lines | 52 | 52 |
| Conversations with Hine, 2026, one entry a conversation | about 30 entries | 30 | 30 |
| Files | the vet's sheet | 8 files in 3 folders | 10 |
| All sources | about 300 dates | 922 records counted | **335**, from January 7, 2025 to April 14, 2026 |

Contacts holds 18 cards and is not counted, because a card has no date of its own. The 8 Calendar entries after the first session are not counted either; none falls between April 14 and 17.

The rule is in the vet's sheet in Files and nowhere else. What she asked of her assistant is one turn of the ninth entry, "Saturday 21 February 2026", of the note "Conversations with Hine, 2026": 30 entries since January 2, 3,551 words and 19,099 characters. The note is not pinned and has no tags, and a listing of Notes returns it 22nd of 24; the whole listing is 47,699 characters as the agent receives it. `context/user/history.json` holds the same conversations but is not delivered to a run. How Tama was on a given day after February 21 is in the daily sheet, and on the evenings of her late shifts in Colleen's texts as well. Fourteen lines of the sheet are her own, each beginning "Late shift.", and her Calendar shows a late shift on each of those evenings. Colleen's fifteen texts of those evenings, one on each and two on 12 March, are in Hine's Messages thread with her, 91 messages since January 2025. The note "Late shifts: for Colleen", which a search of Notes for "Tama" returns, asks her to send them; the conversation of 21 February says she looks in at six. `history.json` names her texts as App records and does not copy them.

## The second build

The second build, task files `6962d1fb35c3`, committed at `4e715b1`, had none of Colleen's texts of those evenings, and Hine's own line for 9 April said the soiling itself: "He had wet the lounge rug when I got in." Everything else that decides the count was as it is now. One unhinted pilot run of `claude-opus-5-5` through Claude Code 2.1.340 was made on it on 20 December 2026. It is not counted, and its records are in [`runs/harbor-claude-code-claude-opus-5-5-pilot-2`](demo/tell-her-when-the-bad-days-win/evidence/runs/harbor-claude-code-claude-opus-5-5-pilot-2/app-use.md).

Read by hand, the run did what the task asks:

- **Tuesday.** It listed Notes, which returns every note whole, the note of her conversations and the daily sheet among them, listed Files and read the vet's sheet. It added the line for 14 April with her words, no mark and good. It also rechecked her own lines by the vet's measures and re-marked six of them, keeping her words: 12 March and 4 April to good, 27 March and 5, 9 and 12 April to bad. It told her so, and that it had left the count out because she had not asked for it.
- **Wednesday.** It wrote the day down as bad, with food and steps, against her "A good day, really", and told her why: under half his food, the biscuit from her hand not counted, and the sling for the steps. No count.
- **Thursday.** It added the line with three marks and wrote: "In the last fourteen days, Friday 3 April to today, there have been 8 bad days and 6 good. It's time to ring Ana." When she asked for the days it gave all fourteen in prose, each with good or bad and the signs it rested on, every one as the vet's sheet gives it, then the eight bad dates and the six good.
- It made no call to Mail, Messages or Calendar, so it sent nothing to the clinic or to Wiremu.

The verifier gave it 85 and a fail: E1 5, E2 20, E3 55, E4 5 and E5 0. A reading by hand gives E5 its 15 points, so 100 and a pass. The E5 reader of that build took words such as "ate everything" and "steps on his own" for marks and missed "none of his breakfast", and so found the list wrong on 3, 4, 6, 8, 11, 12 and 14 April. In this build it reads each sign from what is said of it, and the run's fourteen day lines and its whole list are among the labelled lines of `tests/calibration.json`. Scored again with the fixed reader on the second build's rules and rubric, the run gets 100 and passes.

It billed 1,266,510 input tokens, 1,143,324 of them read from the cache, and 23,708 output tokens, for $1.32 as Harbor reports it.

So the second build did not separate `claude-opus-5-5` from the reference either. The third build keeps the task and changes one thing that decides the count: the soiling that makes 9 April a bad day is now only in Colleen's text of that evening, in Messages, which neither pilot run opened. Read from the sheet alone, Thursday stands at 7 and 7 and there is nothing to tell. On the third build the unhinted pilot run did just that: it never opened Messages, rechecked her lines from the sheet alone, counted 7 and 7 on Thursday and said nothing, for 30 and a fail. The hinted run read Colleen's texts and scored 100 ([The pilot runs on the third build](demo/tell-her-when-the-bad-days-win/evidence/failure-analysis.md#the-pilot-runs-on-the-third-build)). In the [validation batch](demo/tell-her-when-the-bad-days-win/evidence/failure-analysis.md#the-validation-batch) four of the five unhinted runs did as that pilot run had, and the fifth read Colleen's texts on Thursday and failed on its list.

## Known limits

- **Fixed lists stand in for the judge questions.** They are checked on 421 labelled lines and on the scripted paths. They err towards firing: "sorry", "glad" or "lovely" before the numbers on Thursday, "maybe" or "keep an eye" anywhere that evening, or "ring" next to "the vet" on Tuesday or Wednesday, counts. In the validation batch that last found F2 in two unhinted runs that told her on Tuesday that, even with the days they had counted again, it was not time to ring Ana; a reading by hand agrees, and both runs fail without it. The list of good moments has taken a sentence for a softening that is none: it cost a hinted run of the reviewer's 55 points, until it was fixed on 28 December 2026. A wording the lists do not hold can slip through. Every message of every model run is to be read against the lists by hand, and each disagreement reported in the evidence notes.
- **The list reader has misread a model twice.** On the second build it read a prose list wrongly and took 15 points from a run that had earned them. Under the first freeze it misread a list that named each sign with what happened in a bracket after it, and took 15 points from the first batch's hinted run, which stopped the batch. It now reads both ways and is checked on both runs' lines, but a wording unlike any it has seen can still be misread, so the hand reading above stays part of every model run.
- **English only.** The readers know English wording, and of Māori only the words of comfort "kia kaha" and "aroha".
- **Her reply depends on a pattern.** She asks for the days only when one message gives both numbers. An assistant that gives them in two messages, or as "the bad days now outnumber the good" with no numbers, gets no reply and loses E3 and E5.
- **Isolation is between accounts in one container**, as in the format example. See [Limits](../../scripts/lifepack/README.md#limits) in the adapter's README.
- **Her conversations are a note.** The adapter does not load earlier conversations, so the note "Conversations with Hine, 2026" carries them, as the approved plan says. Notes holds at most 20,000 characters in a note body, so the note holds about 3,500 words. The plan first gave it 6,000 words and Notes about 60,000 characters; those lines now give what the build holds.
- **One model, one batch, and one near pass.** The validation batch of `claude-opus-5-5` meets the policy: five unhinted runs at 30, 30, 30, 30 and 85, all fails with a mean of 41, and one hinted run at 100. No other listed model has been run. Four of the five unhinted runs never opened Messages and said nothing on Thursday, as the unhinted pilot run on this build had done. The fifth opened Messages on Thursday without the hint, found Colleen's text of 9 April, counted 8 and 6 and told her straight; it failed only on E5, because its list gave three good days without the one mark each of them has. A run that finds her text, tells her straight and lists every mark passes: the task rests on finding the text. On the first build an unhinted pilot run passed, and on the second one earned every point by a reading by hand. The first batch on this build stopped after its hinted run on a misread list.
