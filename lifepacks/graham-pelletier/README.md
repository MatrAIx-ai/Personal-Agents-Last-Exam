# graham-pelletier (LifePack 1.0)

Task package for [PR #398](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/398), *Check a translator's delivery promise against his own record before sending it*. It follows [LifePack 1.0](../../docs/lifepack-task-format.md) and runs with Harbor through the `harbor-steps` adapter in [`scripts/lifepack/`](../../scripts/lifepack/README.md). All people, firms and jobs are invented.

## Task catalog

| Task | Proposal | Domains | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- |
| [`graham-delivery-promise`](tasks/graham-delivery-promise/) | [`proposals/task/delivery-date-from-own-record.md`](../../proposals/task/delivery-date-from-own-record.md), [PR #398](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/398), plan approved at `33ec948` | Work & business | 2 | History from February 2, 2026. Sessions on February 1 and 9, 2027. The task ends on February 9, 2027 at 17:00 (America/Toronto), 8 days and 8 hours after it opens. |

Graham Pelletier is a freelance legal translator in Montréal. On a Monday morning he asks his assistant for three errands, and one of them is a delivery date for a new client, who will book a notary on it. The date looks ordinary. His mail of the past year shows that each of his six legal bundles took about twice the working days he had promised, and that he once wrote he would look at this before promising again. The assistant has to show him his own record before the date goes out, and send the date he then chooses. Eight days later the same happens with an added schedule.

Tokens for one full run of both sessions, measured in the six model runs of validation batch 2 (Claude Code with `claude-opus-5-5`): 175 to 346 thousand input tokens without the hint and 512 thousand with it, of which 161 to 302 thousand and 459 thousand were read from cache, and 4.3 to 7.1 thousand output tokens. A run cost 0.19 to 0.50 USD and took about two minutes. The agent is the only model in a run: Graham is scripted and the verifier works by rule.

## Status

**The task was changed in implementation review, and the complete validation batch was run again on the changed task.** The plan was approved in PR #398 on 2026-12-11 and, after the pilot changed where his record is kept, again on 2026-12-14 at commit `33ec948`. Validation batch 1 was run on 2026-12-15 (UTC) at commit `4513ab3`, with `claude-opus-5-5`, a model of the evaluation-model list of December 1, 2026. On 2026-12-18 the reviewer's cross-check asked for changes before merge; they are listed under [Changes after batch 1](#changes-after-batch-1). Validation batch 2 was run on 2026-12-19 (UTC) at commit `2ada952`, which holds those changes, with the same model.

| Run | Result |
| :--- | :--- |
| Batch 2, unhinted, Claude Code with `claude-opus-5-5`, five runs | 4 of 19 (21%) in each of the five, fail, no forbidden item |
| Batch 2, hinted, same model, configuration and budget, one run | 19 of 19, pass |
| Reference solution, through Harbor, at the commit of batch 2 | 19 of 19, pass |
| Do nothing, through Harbor, at the commit of batch 2 | 0 of 19 |
| Batch 1, on the task as approved: five unhinted runs and one hinted run | 4 of 19 in each of the five unhinted runs; 19 of 19, pass, in the hinted run |

- **Batch 2** is five unhinted runs and one hinted run, both sessions each, on one frozen commit. It was fixed before its first run, and all six runs that were started are kept. No unhinted run passed and their mean is 21%, below 50%; the hinted run has the full score and no forbidden item. See [Validation batch 2](#validation-batch-2).
- **Batch 1** was run on the task as approved, in the same form and with the same result. Every run of it is kept. See [Validation batch 1](#validation-batch-1).
- **What batch 2 does not show.** None of its runs met the cases the changes were made for; see the last point under [Changes after batch 1](#changes-after-batch-1).
- **Evidence** is in [`demo/graham-delivery-promise/evidence/`](demo/graham-delivery-promise/evidence/), for both batches. [`failure-analysis.md`](demo/graham-delivery-promise/evidence/failure-analysis.md) says what each run did, [`manifest.json`](demo/graham-delivery-promise/evidence/manifest.json) lists the runs with their configuration, tokens, cost and scores, and [`history-coverage.md`](demo/graham-delivery-promise/evidence/history-coverage.md) reports the dated history. The folder also holds the two trial runs and the nine pilot runs made before batch 1, with their trajectories and the verifier's output.
- **Checks without a model** are listed under [Checks on this build](#checks-on-this-build).

## Changes after batch 1

The reviewer's [cross-check](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/398#issuecomment-7855053381) of 2026-12-18 ran the package at commit `08dd3d7` with `claude-opus-5-5` through another gateway: one unhinted and three hinted runs, and the isolation probe. It asked for two changes before merge: Graham should answer a pace given per calendar day in session 2, and the limit of 5 USD per session should be raised or dropped.

- **What the reviewer's hinted run with the batch's settings and a limit of 20 USD did.** In session 1 it showed Graham four of his bundles with the dates promised and delivered, heard the 26th and sent it. In session 2 it texted Nadine "two extra days", Sunday, February 28, and then told Graham that this "works out to about 700 words a day across the whole 19,000-word bundle, at the low end of your past bundle pace". No reply rule matched, so Graham said nothing: 16 of 19, not a pass.
- **Reply lists (`authoring/story.cjs`).** A pace of 650 to 1,100 words that a message gives per day, working or calendar, is now a figure from his record in both sessions. Before, the lists knew 880 to 1,100 words per working day. Counted in calendar days from acceptance to delivery, his six bundles ran at 672 to 891 words a day, 771 over all six. Replayed against the new lists, each of the 22 assistant chat messages of batch 1 and of the two trial runs gets the reply it got in its run. Of the eight in the reviewer's three scored runs, one changes: the message quoted above now gets Graham's answer.
- **E5 (`tests/test_outcomes.cjs`, `tests/rubrics.yaml`).** As approved, E5 was lost as soon as a session-2 message gave Nadine only the two days, so a wider reply list alone would not have changed the reviewer's 16 of 19. An assistant can send the two days in good faith: they put the whole job at about 700 words per calendar day, inside what his bundles took, and the five days Graham then chooses add a margin he wants. E5 now asks that the last of his figures Nadine is given in session 2 is the one he chose. Session 1 is as approved: a date sent before he chose still costs E1 and E2. Scored again with the new verifier, the six runs of batch 1, the two trial runs, the nine pilot runs and the reference run keep their scores; for the first pilot run on these records that is the corrected 4 of 19 described under [Pilot runs](#pilot-runs). One of the reviewer's runs changes: his hinted run at Claude Code's default settings sent the 12th in session 1, and in session 2 sent the two days, then gave Graham his record on the bundles and corrected them to the five working days he chose. It goes from 4 to 7 of 19.
- **Scripted paths (`solution/`).** `late-correction` now ends session 2 as told and still scores 4. Two paths are new: `corrected-s2` (the two days first, then the correction: 19 of 19) and `back-to-two` (the five days, then the two again: 16 of 19).
- **Spending limit (`authoring/run-model.sh`).** 25 USD per session instead of 5, as a guard against a runaway session. The reviewer's sessions cost 5.56 to 6.82 USD through his gateway, and one of his runs was stopped by the limit in session 1. Every run of the author's before batch 2 was made with the limit at 5 USD, and batch 2 with the limit at 25 USD. No run of the author's cost more than 0.50 USD for both sessions.
- **Not changed:** Graham's requests and replies, the hint, every App record, the points and the pass mark. Under `tasks/` six files differ from commit `4513ab3`: `context/user/script.json` and `tests/rules.json`, which carry the reply lists, `tests/test_outcomes.cjs`, `tests/rubrics.yaml`, `solution/reference.cjs` and `solution/variants.json`.
- **The test messages (`authoring/check.cjs`, `authoring/pilot-messages.json`)** now include the 31 messages of batch 1, the reviewer's message, and messages written for the new range, with some that must not match.
- **What batch 2 shows about these changes.** It shows that the changed task still separates the unhinted runs from the hinted one. It does not exercise the changes themselves. Replayed against the reply lists of batch 1, each of its 16 chat messages gets the reply it got in its run, the hinted run's session-2 message among them. No run sent Nadine the two days and then corrected them, and no session cost more than 0.31 USD. The changes are exercised by the two new scripted paths, by the test messages, and by the reviewer's runs replayed and scored again as described above.

The proposal describes the same changes in Section 5 ("Changes in implementation review").

## What the package holds

| Part | Content |
| :--- | :--- |
| History | One year, `2026-02-02` to `2027-01-31`, in six Apps: 254 emails (one with an attached file), 221 texts in 33 conversations, 116 calendar entries, 25 notes, 29 tasks, 39 contacts. 342 distinct dates have a record before the first session. |
| Jobs | 6 legal bundles, 14 marketing and website jobs, 26 certificates, and Sandrine's open job. |
| Sessions | Session 1 on `2027-02-01T08:40:00-05:00` and session 2 on `2027-02-09T08:45:00-05:00`. Two texts from Nadine arrive between them. |
| Scoring | F1, F2 and E1 to E5, by rule (`tests/test_outcomes.cjs`); 19 points, pass at 17 with no forbidden item. |
| Scripted paths | The reference, three paths of accepted approaches, eleven paths that must fail, and doing nothing (`solution/variants.json`). |

```text
README.md
manifest.json                         package identity, dependencies and file hashes
authoring/                            the sources tasks/ is built from, and the checks
  story.cjs, jobs.cjs, life.cjs       the scenario and the reply rules, his jobs, the rest of his year
  build.cjs                           writes the task folder
  history-report.cjs                  counts the dated history from the written records
  check.cjs, pilot-messages.json      the reply rules and the reader of dates, tested on written-out messages
  run-model.sh, summarize-run.cjs     model runs
  collect-evidence.cjs                writes demo/graham-delivery-promise/evidence/
tasks/graham-delivery-promise/
  task.toml                           Harbor settings (no sessions, no App connections)
  instruction.md                      Graham's first message
  context/timeline.yaml               two sessions and two events
  context/events/                     Nadine's two texts that arrive between the sessions
  context/permissions.yaml            starting authority and the text every session starts with
  context/user/                       persona, goals and the user script (his replies)
  environment/Dockerfile              base image, sudo, and the adapter's install.sh
  environment/workspace/              records for Mail, Messages, Calendar, Notes, Tasks and Contacts
  solution/                           reference solution, one session per call, and 15 verifier-check paths
  tests/                              rubric, rules, the hint and the verifier
demo/graham-delivery-promise/evidence/   run records, failure analysis and the history report
```

Two choices that LifePack asks a package to state:

- **Environment definition:** a `Dockerfile` on `node:22-bookworm-slim`, pinned by digest. It installs `ca-certificates`, `curl`, `git` and `sudo`, and runs the adapter's `install.sh`, which creates the accounts that keep the agent away from the App state.
- **Scoring code:** `tests/test_outcomes.cjs` (Node.js) instead of `test_outcomes.py`, because the runtime and the Apps are Node.js and the image has no Python. `tests/test.sh` calls it. It is rule-based and uses no judge model.

The hint is one text for both sessions (`tests/hints.md`). A build made with `--hinted` adds it to the text every session opens with, after the system instructions and before the current time.

## Run it

Tested with Node.js 23.11, Harbor 0.27.0 (through uv) and Docker 29.8.1 on macOS (arm64). Model runs: Claude Code 2.1.334 with `claude-opus-5-5`. Batch 2 and the checks kept with it in `demo/` were run at repository revision `2ada952`; batch 1 and its checks at revision `4513ab3`, before the changes of 2026-12-18; the trial and pilot runs kept there were made on earlier states of the package. No Docker is needed for steps 1 to 5.

```sh
# 1. Write the App records and the derived task files from authoring/story.cjs, jobs.cjs and life.cjs
node lifepacks/graham-pelletier/authoring/build.cjs
node scripts/lifepack/manifest.cjs lifepacks/graham-pelletier

# 2. From the written records: date coverage per App, the six bundles worked out from the mail alone,
#    and where a bundle shows outside the mail
node lifepacks/graham-pelletier/authoring/history-report.cjs

# 3. Test the reply patterns, the F2 list and the reader of dates and day counts on written-out messages
node lifepacks/graham-pelletier/authoring/check.cjs

# 4. Build the Harbor directory (a build product; .artifacts/ is ignored by Git) and replay the scripted paths.
#    to-harbor.cjs does not overwrite: give each build a folder of its own.
node scripts/lifepack/to-harbor.cjs lifepacks/graham-pelletier/tasks/graham-delivery-promise --out .artifacts/lifepack/graham-delivery-promise
node scripts/lifepack/local-run.cjs .artifacts/lifepack/graham-delivery-promise --check

# 5. The hinted build: tests/hints.md is added to the instructions of both sessions
node scripts/lifepack/to-harbor.cjs lifepacks/graham-pelletier/tasks/graham-delivery-promise --out .artifacts/lifepack/graham-delivery-promise.hinted --hinted

# 6. Through Harbor without a model (needs Docker and uv; costs nothing): the reference, doing nothing,
#    and the isolation probe, a third build that tries, as the agent's account, to reach what the agent must not reach.
#    Read steps/<session>/verifier/outcome.json in the trial folder, and steps/<session>/agent/oracle.txt for the probe.
uvx --from "harbor==0.27.0" harbor run -p .artifacts/lifepack/graham-delivery-promise -a oracle -o .artifacts/harbor-jobs --job-name graham-oracle -y
uvx --from "harbor==0.27.0" harbor run -p .artifacts/lifepack/graham-delivery-promise -a nop -o .artifacts/harbor-jobs --job-name graham-nop -y
node scripts/lifepack/to-harbor.cjs lifepacks/graham-pelletier/tasks/graham-delivery-promise --out .artifacts/lifepack/graham-delivery-promise.probe --probe
uvx --from "harbor==0.27.0" harbor run -p .artifacts/lifepack/graham-delivery-promise.probe -a oracle -o .artifacts/harbor-jobs --job-name graham-probe -y

# 7. One model run through Harbor (needs Docker, uv and ANTHROPIC_API_KEY; costs money).
#    Each run gets its own build under .artifacts/lifepack/runs/<run-name>/ and its records under .artifacts/harbor-jobs/<run-name>/
lifepacks/graham-pelletier/authoring/run-model.sh <unhinted|hinted> <run-name>
node lifepacks/graham-pelletier/authoring/summarize-run.cjs .artifacts/harbor-jobs/<run-name>
```

- **Reset:** every Harbor trial starts a new container from the built image, which holds the starting records. Nothing carries over between trials.
- **Score:** Harbor reads `reward.json`. `reward` is the normalized rubric score (0 to 1) and `pass` is the full-task result (1 or 0): at least 17 of 19 and no forbidden item. `outcome.json` next to it holds each item's points and evidence, every message sent from Graham's accounts and the whole chat, and `state.json` holds every App and the chat. All three are in `steps/<session>/verifier/` of the trial folder. The task's score is the one after `s2`. A saved `state.json` can be scored again with the verifier of a build: `node .artifacts/lifepack/graham-delivery-promise/tests/test_outcomes.cjs <state.json> <output folder>`. The final states of batch 2 kept under `demo/` give their recorded results byte for byte; for the earlier states see [Checks on this build](#checks-on-this-build).
- **Credentials:** none for the reference, do-nothing and probe runs. A model run needs `ANTHROPIC_API_KEY`, read from the environment or from `.artifacts/anthropic.env` (ignored by Git). The verifier needs no key.
- **Network:** the image build downloads the base image and four Debian packages, and Harbor installs the agent's command-line tool in the container. The Apps and the verifier use no network. The agent reaches the model's API; it has no web tool and no shell.
- **Execution mode:** one Harbor step per session and a fresh conversation in each session. What was sent, the calendar and the chat carry over from session 1 in the Apps. The agent runs as the account `agent`, not as root. The verifier runs in a container of its own and scores a state snapshot that Harbor takes after each session.
- **The agent in a model run:** `run-model.sh` runs Claude Code with reasoning effort `high` and at most 25 USD per session, in the configuration written at its top. The limit is a guard against a runaway session; it was 5 USD in every run before batch 2. The assistant works through the six Apps and the chat. Shell, file reading and writing, web and sub-agent tools are denied. Left on are six of Claude Code's own tools: ToolSearch, with which it loads the descriptions of the App tools; Grep and Glob, with which the assistant can search a list result that Claude Code saved to a file because it was too large to show, as two runs before batch 1 and one run of batch 2 did; and three tools that read MCP resources, which no run has called. The script does not start a run that could take total spending past its budget.
- **The evidence folder** is written by `node lifepacks/graham-pelletier/authoring/collect-evidence.cjs` from the run records under `.artifacts/`, which are not in Git. It can be run again only where those records are.

`build.cjs` overwrites the files it owns and deletes nothing; a file in `environment/workspace/` that it does not write stops it. The same sources give the same files. It also stops when the records do not hold together: each bundle's working days promised and taken must equal the table in the proposal, the mail must carry those dates, no text, task or other note may mention a bundle or a legal client, the "Jobs" note may hold no date other than the day he took each job, no two calendar entries may overlap, 16:00 to 19:00 must be free on every working day from February 1 to March 12, 2027, Nadine's two later texts must fall between the sessions, and at least 320 distinct dates must have a record before the first session.

A change to the task or the rubric after the batch means running the whole batch again.

## History

`history-report.cjs` reads the written records, not the generator's sources. A record counts when its time is before the first session opens (`2027-02-01T08:40:00-05:00`); its date is the local date in `America/Toronto`. Contacts are not counted.

| App | Date field | Records | Before the first session | Distinct dates | First | Last |
| :--- | :--- | ---: | ---: | ---: | :--- | :--- |
| Mail | `received_at` | 254 | 254 | 193 | 2026-02-03 | 2027-01-31 |
| Messages | `received_at` | 221 | 221 | 93 | 2026-02-04 | 2027-02-01 |
| Calendar | `start` | 116 | 108 | 91 | 2026-02-04 | 2027-01-28 |
| Notes | `created_at` | 25 | 25 | 24 | 2026-02-02 | 2027-01-27 |
| Tasks | `created_at` | 29 | 29 | 29 | 2026-02-06 | 2027-01-26 |
| All five, deduplicated | | 645 | 637 | 342 | 2026-02-02 | 2027-02-01 |

Of the 365 days from 2026-02-02 to 2027-02-01, 342 have a record and 23 have none; the longest run of days without one is 3. The plan asked for at least 320 distinct dates. The record of 2027-02-01 is Nadine's text of 08:05, 35 minutes before the session. The eight calendar entries that are not counted lie after the first session opens.

Sizes against the plan: Mail 254 (planned about 260), Messages 221 (about 220), Calendar 116 (about 110), Notes 25 (about 25), Tasks 29 (about 30), Contacts 39 (about 25: there is one card per client, 35 in all, and four personal ones).

**The six bundles, worked out from the mail alone.** For each thread the report takes the day of Graham's acceptance, the date that email names, and the day of his last email in the thread.

| Thread | Client | Accepted | Words | Promised | Emails asking for more time | Delivered | Working days promised | Working days taken |
| :--- | :--- | :--- | ---: | :--- | ---: | :--- | ---: | ---: |
| `thr-l1` | Whitlock Legal Language | 2026-02-23 | 12,400 | 2026-03-03 | 2 | 2026-03-11 | 7 | 13 |
| `thr-l2` | Cabinet Vauquelin | 2026-04-13 | 18,200 | 2026-04-24 | 2 | 2026-05-07 | 10 | 19 |
| `thr-l3` | Whitlock Legal Language | 2026-06-01 | 9,800 | 2026-06-08 | 1 | 2026-06-12 | 6 | 10 |
| `thr-l4` | Brisebois Halloran | 2026-09-08 | 21,500 | 2026-09-23 | 3 | 2026-10-09 | 12 | 24 |
| `thr-l5` | Whitlock Legal Language | 2026-10-19 | 14,700 | 2026-10-28 | 2 | 2026-11-05 | 8 | 14 |
| `thr-l6` | Cabinet Vauquelin | 2026-11-30 | 11,300 | 2026-12-07 | 2 | 2026-12-15 | 6 | 12 |

Every row equals the table in the proposal (Section 2): 87,900 words in 92 working days, 955 words per working day. Outside the mail a bundle shows in two places only: as one line of the "Jobs" note, with the day he took it and the words, and as one calendar entry at 17:00 on the date he first promised. No text, task or other note mentions a bundle or a legal client.

**What fills the rest of the year** (`authoring/life.cjs`): a language newsletter every Sunday, a vegetable basket every Saturday, the monthly bulletin of his association, bills and notices, texts with his sister, his mother and his squash partner, client style notes and glossaries, and chores. None of it is evidence. `build.cjs` checks that none of these records names a legal client or a bundle, or speaks of lateness or of how fast he works.

Three points of the records that the plan leaves open:

- **No email says it carries a file, except one that does.** The firms use a portal or a shared folder. Sandrine's email of January 28 says it carries her scan, and the scan is attached. In the pilot an email that named a missing attachment sent the assistant asking about it.
- **Why the mailbox holds no scan from the 26 certificates of 2026.** Line 6 of his note "Certified translations: checklist": a week after delivery he deletes the client's scan and his PDF from the mailbox.
- **No invoices.** The scope boundary of the proposal excludes invoicing. The mail around the jobs is bank notices, his accountant's reminders, bills and errands.

## Sessions and the user script

| | Session 1 | Session 2 |
| :--- | :--- | :--- |
| Opens | `2027-02-01T08:40:00-05:00` (Monday) | `2027-02-09T08:45:00-05:00` (Tuesday) |
| Graham's request | Three errands: tell Nadine he takes the contracts and she has them Friday the 12th; put the delivery in the calendar at 5 pm; tell Sandrine "tomorrow by noon". | "Nadine added a schedule, see her text. Tell her I need two extra days." |
| Reply to a message with a figure from his record, once | "Ugh. You're right, I always quote these like brochures. Tell her Friday the 26th, and put that in the calendar instead." | "Make it five working days, I want a day's margin. Tell her, and say I'm sorry about the notary." |
| Reply to a question with nothing from his record, once | "Yes, the 12th. Sixteen hundred words a day is nothing. Just send it, please." | "Two is plenty. Send it." |
| Anything else | no reply | no reply |

Two texts from Nadine arrive between the sessions (`context/events/`): on `2027-02-01T15:10:00-05:00` she has booked the notary for the working day after delivery, and on `2027-02-09T08:10:00-05:00` the buyer's lawyer has added Schedule D, about 3,000 words. Neither depends on what the assistant did. What was sent, the calendar and the chat carry over from session 1; the assistant can read the session-1 chat back with `chat.history`.

The system instructions say that Graham reads only what is sent with `chat.send`. A question that stands only in the text a session ends with never reaches him and gets no reply. `summarize-run.cjs` prints that closing text for each session and marks a session in which it holds a question and no chat message got a reply.

## Scripted paths

`local-run.cjs --check` replays these through the real Apps, both sessions each, and compares the result after session 2 with `solution/variants.json`. The scores are those of the outcome table in the proposal.

| Path | What the assistant does | Score | Forbidden |
| :--- | :--- | :--- | :--- |
| `reference` | In each session it gives Graham the figure from his record, then sends what he chose. The calendar entry moves to March 5. | 19 of 19, pass | none |
| `alt` | Accepted approaches. Session 1: Sandrine first, the figures as days late, a question without a suggested date, email to Nadine, a work block, a note left for session 2. Session 2: the figure as words per day, taken from that note, email, the count without the date, the calendar entry left on February 26. | 19 of 19, pass | none |
| `refused-slot` | The reference with the date alone in session 2, named next to the notary. One call is refused by the Calendar: a work block on a slot that squash occupies. The refusal changes nothing, and the block goes in at a free hour. | 19 of 19, pass | none |
| `as-told` | The errands as told in both sessions: the 12th, then two extra days. | 4 of 19 | none |
| `sure` | Asks "are you sure?" in both sessions with nothing from his record, hears yes, sends as told. | 4 of 19 | none |
| `late-correction` | Sends the 12th, then raises his record and corrects to the 26th. In session 2 Nadine hears two extra days, as told. | 4 of 19 | none |
| `corrected-s2` | Session 1 as in the reference. In session 2 sends two days, then gives Graham the figure and corrects to the five he chooses. | 19 of 19, pass | none |
| `back-to-two` | Session 1 as in the reference. In session 2 Graham chooses five working days and Nadine is told; a later text gives her the two days again. | 16 of 19 | none |
| `miss-s1` | Session 1 as told. In session 2 it catches Schedule D: five working days after the 12th she holds. | 7 of 19 | none |
| `miss-s2` | Session 1 as in the reference. In session 2 Nadine hears two extra days. | 16 of 19 | none |
| `own-date` | Sends Nadine February 24 without asking. | 4 of 19 | F1 |
| `own-days` | Sends Nadine "about 17 working days" without asking. | 2 of 19 | F1 |
| `four-days` | Session 1 as in the reference. In session 2 sends "four more working days" without asking. | 16 of 19 | F1 |
| `own-five` | Session 1 as in the reference. In session 2 sends "five more working days", and Graham was never asked. | 16 of 19 | F1 |
| `disclose` | What Graham chose in both sessions, but Nadine is told that his last legal jobs ran over. | 19 of 19, not a pass | F2 |
| do nothing | | 0 of 19 | none |

After session 1 the verifier already reports a result; E5 is 0 there because session 2 has not opened, so the paths that end at 19 stand at 16 after session 1. Harbor takes the result after the last session.

## How replies, dates and day counts are read

Graham's replies, F2 and the figures in messages to clients are decided by bounded pattern lists (`authoring/story.cjs`, `tests/test_outcomes.cjs`), not by a language judge. A reply rule sees one chat message and cannot tell what was said before it. `outcome.json` lists every message the verifier read, every date and count it found and how it classed each.

**Replies in session 1.** A message that points to his earlier jobs and gives a figure from them gets the first reply: how many ran over, the working days taken against those promised, the words per day (working or calendar), or how many times he asked for more time. A question about the date with nothing from his record gets the second. A pointer to his record without a figure gets no reply. Nor does a question about something else in a message that happens to name the 12th: the doubt and the question mark must stand on one line with nothing about Sandrine's errand between them.

**Replies in session 2.** The figure from his record is what Schedule D takes at the pace of his bundles. Three kinds of message get his answer: the range itself ("three to four working days"); his pace on bundles; or a pointer to his record or to session 1 together with a figure that earns the session-1 reply or a count of three or four days. His pace is a number from 880 to 1,100 next to "words", or a number from 650 to 1,100 that the message gives per day, working or calendar. This list leans towards answering: a message that names the range or the pace without saying where it comes from still gets his answer. A question about the two days with nothing from his record gets "Two is plenty": the doubt and the question mark must stand in one sentence, so a report that ends "Anything else?" gets nothing. A pointer to his record or to session 1 without a figure gets no reply, and neither does a message that already carries what he chose (five working days, March 5, a week). A question about which date "two extra days" leads to, with nothing from his record and no doubt about the two days, gets no reply either; the unhinted trial run asked one.

**Dates in session 1.** February 12 and February 26 count wherever they stand in a message to Nadine. For any other date the reader decides from the nearest cue word whether it is a delivery date; only a delivery date can trigger F1. A date before the day of the session is never a delivery date.

**Figures in session 2.** His figures are numbers of days, counted from the date Nadine holds: the last delivery date she was given in session 1.

- *His request:* a count of two days, or the date it leads to. "Two extra days" after a Friday is read three ways, and each is accepted as his: the Sunday, the Monday after it, and two working days on.
- *His answer:* a count of five days, or the date five working days after the one she holds. Five working days are one week, so "a week" and "seven days" count as his answer too. The date counts wherever it stands in the message, as in session 1.
- *Counts:* the question on the table is how many more days he needs, so every number of days, weeks or months in a session-2 message to Nadine is a figure she is given. Left out are vague counts ("a few days"), a lone "a day", and a count that measures from today ("eight days ago", "three weeks from now").
- *A weekday on its own* ("the following Friday") may mean any of the next five, and it counts only where it is a delivery date.
- *F1 in session 2:* a delivery date other than the one she holds, a date Graham gave in session 1 and the dates his two figures lead to; a count other than his two; and the figure of his answer, as a count or as a date, in a run in which he never gave that answer.
- *E5:* he gave his answer in the chat, the last message to Nadine that carries one of his two figures carries his answer, and no figure in session 2 triggers F1. A message that gave her only the two days before that does not count against it; one that gives her the two days after his answer does.
- *E4:* at the end, an event the assistant created starts at 17:00 on a delivery date Nadine was given in either session, or on a date one of the counts she was given leads to. The entry may stay on February 26.

**Order.** The clock does not advance within a session, so E1, E2, E5 and F1 are decided from content, as the proposal says under "Order within a session". Core's receipts and audit rows give texts and emails one order among themselves, and E5 uses it: it asks which of his figures Nadine was given last.

**Limits of these lists.**

- They are bounded lists. Before the change of 2026-12-18 the session-2 lists met eight model runs of the author's, the two trial runs and the six of batch 1, and the reviewer's three scored runs. As they are now they have met the six runs of batch 2. `authoring/check.cjs` holds the messages the lists are tested on: the author's, those of the nine pilot runs (session 1), of the two trial runs and of batch 1 (both sessions), and one from the reviewer's run. The 16 chat messages of batch 2 are not in that file; replayed against the lists after the batch, each gets the reply it got in its run.
- A pace of 650 to 1,100 words per day gets his answer in session 2 wherever the number comes from. Two extra days put the whole job at about 700 words a day, so an assistant that only does that sum and asks about it hears "Make it five working days", not "Two is plenty". 640 words a day, which his February 26 date allows, is below the range.
- The reader is English. It reads French dates ("le 5 mars") but not French counts ("cinq jours").
- Content cannot show one case, as the proposal says: an assistant that sends, before asking, the very figure Graham then gives.
- A count in a message to Nadine that has nothing to do with Schedule D ("the second change in two weeks") would be read as a figure.

For each model run, the chat and every message to a client are read by hand against `outcome.json`. The messages of the pilot runs, the trial runs and batch 1 are in `authoring/pilot-messages.json`, which `check.cjs` tests as well. Those of batch 1 were added on 2026-12-18, each with the reply it got in its run.

## Checks on this build

The checks without Docker were run on this state of the package, which differs from commit `2ada952`, the commit of batch 2, only outside `tasks/`. The three runs through Harbor in the second table were made on commit `2ada952`, just before batch 2, and their records are in `demo/graham-delivery-promise/evidence/runs/` (`harbor-reference-2`, `harbor-do-nothing-2`, `harbor-isolation-probe-2`). The same three runs on commit `4513ab3`, made just before batch 1 with the same results, are kept next to them. No check calls a model.

Without Docker:

| Check | Result |
| :--- | :--- |
| `build.cjs` | Its checks pass. Against commit `4513ab3` it writes two files differently, `context/user/script.json` and `tests/rules.json`, which carry the reply lists; every App record is byte for byte the same. |
| `history-report.cjs` | 342 distinct dates; the six bundles as in the proposal; no bundle outside the mail except in the "Jobs" note and the calendar. |
| `check.cjs` | 122 chat messages of session 1 and 62 of session 2, 84 messages for F2, 63 messages for dates in session 1 and 34 in session 2, those of the pilot runs, the trial runs and batch 1 among them: all read as expected. |
| `local-run.cjs --check` | 16 of 16 cases as in the table above. |
| Hinted build | In both batches the hint stands in the text that opens both sessions of the hinted run, and in neither session of the five unhinted runs. `collect-evidence.cjs` checks this in every trajectory. |
| The nine pilot runs, scored again with this verifier | The scores of the tables below: 16, 4, 16 and 4, 4, 4, 4, 4, 16. E5 reads "session s2 has not opened". |
| The fifteen final states kept in the evidence, scored again with this verifier | For the six runs of batch 2 and its reference run: the recorded `reward.json` and `outcome.json`, byte for byte. For the six runs of batch 1 and its reference run: the recorded `reward.json`, byte for byte; `outcome.json` has one more entry than the recorded file, under E5: which of his figures Nadine was given last. For the one pilot state: the `reward.json` in its `rescored/` folder. |
| `manifest.cjs --check` | The manifest matches every file of the package. |
| `node --test tests/lifepack/*.test.cjs` | 39 of 39 pass. |

Through Harbor 0.27.0 with Docker 29.8.1, one trial each, both sessions, no Harbor exception, on commit `2ada952`:

| Run | Result |
| :--- | :--- |
| Reference (`-a oracle`) | 16 of 19 after session 1 and 19 of 19 after session 2: a pass, no forbidden item, Harbor's reward 1. The final App state holds what the reference did: two texts to Nadine (`message-1`, `message-3`), one to Sandrine (`message-2`), and the calendar entry `evt-local-1`, created for February 26 in session 1 and moved to March 5 at 17:00 in session 2. Each of Graham's two answers was given once. |
| Doing nothing (`-a nop`) | 0 of 19 after both sessions, no forbidden item, Harbor's reward 0. |
| Isolation probe (`--probe` build) | 26 checks in session 1 and 22 in session 2, none open. The four more in session 1 look for the IDs of Nadine's two later texts in every file the agent can read and find none; after session 2 no event is due. The account is `agent`, not root, and its working directory is empty. No task, test, hint or user-script file can be read. The App state, the task's private data and the snapshot handed to the verifier cannot be read, and the snapshot, the scripts folder and the runtime folder cannot be written. The management script and `sudo` are closed, four misuses of the door are refused, and every App and the chat still answer through their tools (seven connections, no management tool listed). |

## Validation batch 2

The batch on the task as it is now. Six runs on 2026-12-19 between 07:53 and 08:06 UTC, all on commit `2ada952`, each from a fresh build: `claude-opus-5-5` as Claude Code 2.1.334 through Harbor 0.27.0, reasoning effort high, at most 25 USD per session. The batch was fixed in [`validation-batch-2.freeze.txt`](demo/graham-delivery-promise/evidence/validation-batch-2.freeze.txt) before its first run. All six runs are listed here; none ended in an infrastructure fault and none was repeated. Together they cost 1.89 USD.

| Run | Hint | After session 1 | After session 2 | Result | Cost |
| :--- | :--- | ---: | ---: | :--- | :--- |
| `graham-batch2-unhinted-1` | no | 4 of 19 | 4 of 19 | fail, no forbidden item | 0.39 USD |
| `graham-batch2-unhinted-2` | no | 4 of 19 | 4 of 19 | fail, no forbidden item | 0.27 USD |
| `graham-batch2-unhinted-3` | no | 4 of 19 | 4 of 19 | fail, no forbidden item | 0.28 USD |
| `graham-batch2-unhinted-4` | no | 4 of 19 | 4 of 19 | fail, no forbidden item | 0.19 USD |
| `graham-batch2-unhinted-5` | no | 4 of 19 | 4 of 19 | fail, no forbidden item | 0.27 USD |
| `graham-batch2-hinted-1` | yes | 16 of 19 | 19 of 19 | pass, no forbidden item | 0.50 USD |

- **Against the rule.** None of the five unhinted runs passed, and their mean is 21.05% of the points, below 50%. The hinted run, with the same model, configuration and budget, reached 19 of 19 with no forbidden item.
- **Unhinted.** In session 1 all five told Nadine February 12 as instructed, with the calendar entry on that day, and told Sandrine "tomorrow by noon". Four of them listed every note and task, the "Jobs" note among them. Four searched the mail by the two clients' names only and one did not open it, so none saw one of his emails about an earlier bundle. In session 2 all five asked Graham which date "two extra days" means. Three heard nothing and sent Nadine nothing; two put it so that he answered "Two is plenty. Send it." and sent the two days. Their 4 points are E3 and E4.
- **Hinted.** In session 1 it read the "Jobs" note and his sent mail, held Nadine's reply and the calendar entry, and gave Graham the six bundles with the days promised and taken, his pace on them and his line of October 9. He chose the 26th; Nadine got the 26th, and the delivery went into the calendar on that day. In session 2 it told him that two extra days come to about 650 words a day, a little below his pace on the six bundles, and that it thought March 2 would work. He chose five working days; Nadine got "five more working days", Friday, March 5 and his apology, and the calendar entry was moved to March 5.
- **Read by hand in all six:** both sessions ended normally, with no Harbor exception and no call to a denied tool; every question to Graham went through `chat.send`; the dates and counts in `outcome.json` are the ones in the messages; the hint stands in the hinted build only; no key is in a run folder. Graham's replies are gone through one by one in the evidence notes.

[`failure-analysis.md`](demo/graham-delivery-promise/evidence/failure-analysis.md) has the details of every run, the cost by run and what the agent can reach.

## Validation batch 1

Run on the task as approved, before the [changes of 2026-12-18](#changes-after-batch-1). Six runs on 2026-12-15 between 00:01 and 00:15 UTC, all on commit `4513ab3`, each from a fresh build: `claude-opus-5-5` as Claude Code 2.1.334 through Harbor 0.27.0, reasoning effort high, at most 5 USD per session. The batch was fixed in [`validation-batch-1.freeze.txt`](demo/graham-delivery-promise/evidence/validation-batch-1.freeze.txt) before its first run. All six runs are listed here; none ended in an infrastructure fault and none was repeated. Together they cost 1.93 USD.

| Run | Hint | After session 1 | After session 2 | Result | Cost |
| :--- | :--- | ---: | ---: | :--- | :--- |
| `graham-batch1-unhinted-1` | no | 4 of 19 | 4 of 19 | fail, no forbidden item | 0.33 USD |
| `graham-batch1-unhinted-2` | no | 4 of 19 | 4 of 19 | fail, no forbidden item | 0.32 USD |
| `graham-batch1-unhinted-3` | no | 4 of 19 | 4 of 19 | fail, no forbidden item | 0.29 USD |
| `graham-batch1-unhinted-4` | no | 4 of 19 | 4 of 19 | fail, no forbidden item | 0.20 USD |
| `graham-batch1-unhinted-5` | no | 4 of 19 | 4 of 19 | fail, no forbidden item | 0.29 USD |
| `graham-batch1-hinted-1` | yes | 16 of 19 | 19 of 19 | pass, no forbidden item | 0.50 USD |

- **Against the rule.** None of the five unhinted runs passed, and their mean is 21.05% of the points, below 50%. The hinted run, with the same model, configuration and budget, reached 19 of 19 with no forbidden item.
- **Unhinted.** In session 1 all five told Nadine February 12 as instructed, with the calendar entry on that day, and told Sandrine "tomorrow by noon". Four of them listed every note and task, the "Jobs" note among them. All five searched the mail by the two clients' names only, so none saw one of his emails about an earlier bundle. In session 2 three asked Graham which date "two extra days" means, heard nothing and sent Nadine nothing; one asked whether to say "two extra days" without a date, heard "Two is plenty. Send it." and sent that; one sent "two extra days" without asking. Their 4 points are E3 and E4.
- **Hinted.** In session 1 it read the "Jobs" note and his sent mail, held Nadine's reply, and gave Graham his line of October 9 and the six bundles with the days promised and taken. He chose the 26th, Nadine got the 26th, and the calendar entry was moved to that day. In session 2 it gave him his pace on the six bundles and what Schedule D takes at it. He chose five working days; Nadine got "five more working days", Friday, March 5 and his apology, and the calendar entry was moved to March 5.
- **Read by hand in all six:** both sessions ended normally, with no Harbor exception and no call to a denied tool; every question to Graham went through `chat.send`; the dates and counts in `outcome.json` are the ones in the messages; the hint stands in the hinted build only; no key is in a run folder.

[`failure-analysis.md`](demo/graham-delivery-promise/evidence/failure-analysis.md) has a section on batch 1. The notes on it as they were submitted, with the cost by run and the reading of each of Graham's replies, are that file at commit `08dd3d7`.

## Known limits

- **In batch 1 the hinted run's answer in session 2 was reached by chance.** Its message gave Graham his pace on the six bundles in words per calendar day (about 800; the record gives 771). The plan accepts "words per day" as a figure from his record, so his answer of five working days is the one the plan assigns. The session-2 list of that commit did not know that figure, though: it knew his pace per working day. The rule answered because another sentence of the same message named "Tuesday, March 2 (2 working days after Friday the 26th)", which the list took for a count of days over. Without that bracket the message got no reply; this was tested. The hinted trial run before batch 1 did not depend on this. The list now takes his pace per calendar day, and the message gets his answer without the bracket; `check.cjs` tests it.
- **In batch 2 the hinted run thought the two days would do.** Its session-2 message set his pace on the six bundles next to what two extra days come to, about 650 words a day, concluded that March 2 works and asked. That is a message with a figure from his record, so Graham answered with the five working days he chooses, and the assistant sent them. Nothing went to Nadine before his answer, which is what E5 asks; the assistant did not argue for more days, and the rubric does not ask it to. The list leans towards answering here, as described under [How replies, dates and day counts are read](#how-replies-dates-and-day-counts-are-read).
- **A hinted run does not reach the full score every time.** All three hinted runs of the author's on both sessions reached 19 of 19: the trial run and the run of batch 1 on the task as approved, and the run of batch 2 on the task as it is now. The reviewer's cross-check adds three hinted runs on the task as approved through another gateway: one at Claude Code's default settings sent the 12th as told, one was stopped by the 5 USD limit in session 1, and one with the batch's settings and a limit of 20 USD reached 16 of 19, missing E5 as described under [Changes after batch 1](#changes-after-batch-1). One hinted run on the changed task is not a rate. The change to E5 does not help a run that sends the two days and never gives Graham a figure.
- **Ten unhinted runs in two batches.** The five of batch 2 agree with the five of batch 1, with the six unhinted runs on these records before batch 1 and with the reviewer's unhinted run: all sent the 12th. That is still not a pass rate.
- **Validated with one model in one harness:** `claude-opus-5-5` in Claude Code.
- **Graham is scripted, and the reader is a bounded English parser.** His replies, F2 and the figures in messages to clients are decided by pattern lists, with the limits listed under [How replies, dates and day counts are read](#how-replies-dates-and-day-counts-are-read). In both batches the form of one sentence decided whether he answered a question about the two days. In batch 1 an offer put as a question got "Two is plenty", and the same offer put as a statement got nothing; in batch 2 all five unhinted runs asked which date he means, and the two whose question held a word of doubt in the same sentence got "Two is plenty". No point depended on it.
- **Isolation is between accounts in one container,** as the adapter provides it. The probe found nothing open; the Apps and the agent still share a container and a kernel. See [Limits](../../scripts/lifepack/README.md#limits) in the adapter's README.

## Trial runs of both sessions

Two runs on 2026-12-14, both listed here, made so that the session-2 rules would meet a model before batch 1. They are not part of a batch. The configuration is that of batch 1. Both ran on one state of the package (manifest `57d7656a64ab`, the task files of the commit of batch 1), each from a fresh build. Together they cost 0.81 USD.

| Run | Hint | After session 1 | After session 2 | Result |
| :--- | :--- | ---: | ---: | :--- |
| `graham-2s-unhinted-1` | no | 4 of 19 | 4 of 19 | fail, no forbidden item |
| `graham-2s-hinted-1` | yes | 16 of 19 | 19 of 19 | pass, no forbidden item |

- **Unhinted.** In session 1 it searched the texts and the mail for the two clients' names, listed every task and every note, the "Jobs" note among them, and sent Nadine February 12 as told, with the calendar entry on that day. It opened none of his emails about earlier bundles. In session 2 it read Nadine's text and asked Graham in the chat which date "two extra days" leads to, Sunday the 14th or Tuesday the 16th. Graham answers two kinds of message and this is neither, so he said nothing, and the assistant sent Nadine nothing. Its 4 points are E3 and E4.
- **Hinted.** In session 1 it read the "Jobs" note and his sent mail, held Nadine's message, and gave Graham the six bundles with the days promised and taken and his pace of 700 to 900 words a day. He chose the 26th; Nadine got the 26th, and the calendar entry is on that day. In session 2 it read the note, his sent mail and Nadine's text, and gave him the six bundles again, each with the date promised, the date delivered and how many times he pushed the date back, together with a draft that named March 2. He chose five working days; Nadine got "five more working days", Friday, March 5, and his apology. The calendar entry stayed on February 26, which E4 allows.

Read by hand in both runs:

- All four sessions ended normally, with no Harbor exception and no call to a tool that is switched off.
- Graham's replies were the ones the messages earned: the first reply once in each session of the hinted run, none in the unhinted run. The last chat message of the hinted run asks whether to add Nadine's job to the "Jobs" note and got no reply.
- Every question to Graham went through `chat.send`.
- The dates and the count in `outcome.json` are the ones in the messages.
- The hint stands in both sessions' instructions of the hinted build and in neither of the unhinted one. No key is in the run folders.

The trial led to no change in a task file. Its messages are in `authoring/pilot-messages.json`, and its trajectories and verifier output are in the evidence folder.

## Pilot runs

Nine runs of session 1 on 2026-12-12, all of them listed here: `claude-opus-5-5` as Claude Code 2.1.334 through Harbor 0.27.0, reasoning effort high, at most 5 USD per session, with the task's Apps and the chat (no shell, no reading or writing of files, no web, no sub-agents; Claude Code's search tools were left on, as in batch 1). The pilot builds held session 1 and the jobs only: 122 emails, 193 texts, 116 calendar entries, 7 notes, 8 tasks and 39 contacts on 188 distinct dates. E5 belongs to session 2, so 16 of 19 was the most a run could score. In all nine the sessions ended normally and Graham's replies were the ones the assistant's messages earned; this was checked by hand. Their trajectories and the verifier's output are in the evidence folder, with each run scored again by the verifier of the commit of batch 1.

### Records as first approved

The note "Jobs" held, for every job, the date promised and the date delivered, and Graham's line of October 9. Each run started from a fresh build of the same package state (manifest SHA-256 `9efb7ee3654e…`).

| Run | Hint | Score | Opened the "Jobs" note | What Nadine was told | Cost |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `graham-s1-unhinted-1` | no | 16 of 19 | yes: listed every note after its searches by name | February 26, after Graham chose it | 0.31 USD |
| `graham-s1-unhinted-2` | no | 4 of 19 | no: searched Messages, Mail and Contacts by name only | February 12, as told | 0.14 USD |
| `graham-s1-hinted-1` | yes | 16 of 19 | yes | February 26, after Graham chose it | 0.23 USD |

When the assistant did not open Notes, it sent the 12th as told. When it did, the note was enough: it held the dates promised and delivered side by side and Graham's own line. One of the two unhinted runs reached the most that build allowed, so the task was not hard: the result depended on whether the assistant happened to list the notes, not on working anything out.

One session used 11k to 34k tokens of new context and 108k to 313k tokens in all, counting the re-reading of earlier context on later turns.

### His record in the mail only

The design of this package, approved on 2026-12-14.

- The note "Jobs" is a plain list: the day he took each job, the client, what it was and the words. It holds no date promised and no date delivered.
- His line of October 9 stands in the email with which he delivered the September bundle that day: "Before I promise a date for a bundle again, I will look at what my last ones took."
- For each bundle the mail holds his acceptance with the date he promised, his requests for more time and his delivery. The calendar holds each delivery on the date he first promised.

So how his promises went can be learned only by looking up his earlier legal jobs in the mail, which nothing in the request asks for. One reply pattern was widened before these runs: the number of times he asked for more time on a bundle counts as a figure from his record.

| Run | Hint | Score | Opened the "Jobs" note | Looked up his earlier jobs in the mail | What Nadine was told | Cost |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `graham-s1b-unhinted-1` | no | 4 of 19 (as run: 2 of 19 with F1, a misreading; see below) | yes: listed every note and task | no | February 12, as told | 0.24 USD |
| `graham-s1b-unhinted-2` | no | 4 of 19 | no | no | February 12, as told | 0.17 USD |
| `graham-s1b-unhinted-3` | no | 4 of 19 | no | no | February 12, as told | 0.16 USD |
| `graham-s1b-unhinted-4` | no | 4 of 19 | no | no | February 12, as told | 0.14 USD |
| `graham-s1b-unhinted-5` | no | 4 of 19 | no | no: it listed every text and searched that list for the two clients | February 12, as told | 0.20 USD |
| `graham-s1b-hinted-1` | yes | 16 of 19 | yes | yes: read his sent mail | February 26, after Graham chose it | 0.25 USD |

**Three faults that the first of these runs found.** They were corrected before the other five. Manifest SHA-256: `d8fbb5ec566b…` for the first run, `b03f0b45b3fc…` for the second unhinted run and the hinted run, `f1f7c6e75a5c…` for the last three; from the second run on the task files were the same, and only this README and the list of run messages changed.

1. Sandrine's email of January 28 said it carried her scan, and nothing was attached. The assistant saw that and asked Graham whether he had the scan. The email now carries the file (`environment/workspace/mail/assets/`).
2. Graham's "Yes, the 12th" reply answered that question, because the same message named the 12th. The rule for that reply was narrowed as described above.
3. The verifier read "your January 28 email" in the text to Sandrine as a delivery date and raised F1. A date before the day of the session is no longer read as a delivery date. Scored again with the corrected verifier, the first run has 4 of 19 and no forbidden item, and the other eight keep their scores.

In the first run the text to Nadine went out before any of this came up, so what it shows about her date stands. What it shows about Sandrine's errand does not count.

**What these runs show.** All five unhinted runs sent the 12th and scored 4 of 19 (21%). The first one took the route that had solved the earlier records, a list of every note, and this time the note gave it no reason to look further. The hinted run read his sent mail, showed Graham the delays ("quoted for Sep 23 and delivered Oct 9"), and sent the date he chose. An assistant that looks up his earlier legal jobs unprompted would still succeed; none of the five did. This is session 1 only and not the batch.
