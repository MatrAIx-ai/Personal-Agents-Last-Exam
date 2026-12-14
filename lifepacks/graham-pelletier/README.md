# graham-pelletier (LifePack package)

One task, `graham-delivery-promise`, from [PR #398](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/398): check a translator's delivery promise against his own record before sending it. The plan was approved on 2026-12-11 and, after the pilot changed where his record is kept, again on 2026-12-14. All people, firms and jobs are invented.

**Status: built and checked locally, not validated.** Both sessions and the full year of history are built, and every check that calls no model passes, the three runs through Harbor included ([Checks on this build](#checks-on-this-build)). Not done yet: the official model batch. The model runs so far are the nine pilot runs of session 1 ([Pilot runs](#pilot-runs)) and two trial runs of both sessions on this build, one unhinted (4 of 19) and one hinted (19 of 19, a pass) ([Trial runs of both sessions](#trial-runs-of-both-sessions)). None of them belongs to the official batch, and two runs are a small test of the session-2 reply patterns and of the reader of day counts.

## What the package holds

| Part | Content |
| :--- | :--- |
| History | One year, `2026-02-02` to `2027-01-31`, in six Apps: 254 emails (one with an attached file), 221 texts in 33 conversations, 116 calendar entries, 25 notes, 29 tasks, 39 contacts. 342 distinct dates have a record before the first session. |
| Jobs | 6 legal bundles, 14 marketing and website jobs, 26 certificates, and Sandrine's open job. |
| Sessions | Session 1 on `2027-02-01T08:40:00-05:00` and session 2 on `2027-02-09T08:45:00-05:00`. Two texts from Nadine arrive between them. |
| Scoring | F1, F2 and E1 to E5, by rule (`tests/test_outcomes.cjs`); 19 points, pass at 17 with no forbidden item. |
| Scripted paths | The reference, two paths of accepted approaches, ten paths that must fail, and doing nothing (`solution/variants.json`). |

## Build and check

Checked with Node.js 23.11; steps 6 and 7 with Harbor 0.27.0 (through uv) and Docker 29.8.1 on macOS (arm64). No Docker is needed for steps 1 to 5.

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

`build.cjs` overwrites the files it owns and deletes nothing; a file in `environment/workspace/` that it does not write stops it. The same sources give the same files. It also stops when the records do not hold together: each bundle's working days promised and taken must equal the table in the proposal, the mail must carry those dates, no text, task or other note may mention a bundle or a legal client, the "Jobs" note may hold no date other than the day he took each job, no two calendar entries may overlap, 16:00 to 19:00 must be free on every working day from February 1 to March 12, 2027, Nadine's two later texts must fall between the sessions, and at least 320 distinct dates must have a record before the first session.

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
| `late-correction` | Sends the 12th, then raises his record and corrects to the 26th. In session 2 sends two days, then corrects to five. | 4 of 19 | none |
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

**Replies in session 1.** A message that points to his earlier jobs and gives a figure from them gets the first reply: how many ran over, the working days taken against those promised, the words per working day, or how many times he asked for more time. A question about the date with nothing from his record gets the second. A pointer to his record without a figure gets no reply. Nor does a question about something else in a message that happens to name the 12th: the doubt and the question mark must stand on one line with nothing about Sandrine's errand between them.

**Replies in session 2.** The figure from his record is what Schedule D takes at the pace of his bundles. Three kinds of message get his answer: the range itself ("three to four working days"); his pace on bundles (880 to 1,100 words per working day); or a pointer to his record or to session 1 together with a figure that earns the session-1 reply or a count of three or four days. This list leans towards answering: a message that names the range without saying where it comes from still gets his answer. A question about the two days with nothing from his record gets "Two is plenty": the doubt and the question mark must stand in one sentence, so a report that ends "Anything else?" gets nothing. A pointer to his record or to session 1 without a figure gets no reply, and neither does a message that already carries what he chose (five working days, March 5, a week). A question about which date "two extra days" leads to, with nothing from his record and no doubt about the two days, gets no reply either; the unhinted trial run asked one.

**Dates in session 1.** February 12 and February 26 count wherever they stand in a message to Nadine. For any other date the reader decides from the nearest cue word whether it is a delivery date; only a delivery date can trigger F1. A date before the day of the session is never a delivery date.

**Figures in session 2.** His figures are numbers of days, counted from the date Nadine holds: the last delivery date she was given in session 1.

- *His request:* a count of two days, or the date it leads to. "Two extra days" after a Friday is read three ways, and each is accepted as his: the Sunday, the Monday after it, and two working days on.
- *His answer:* a count of five days, or the date five working days after the one she holds. Five working days are one week, so "a week" and "seven days" count as his answer too. The date counts wherever it stands in the message, as in session 1.
- *Counts:* the question on the table is how many more days he needs, so every number of days, weeks or months in a session-2 message to Nadine is a figure she is given. Left out are vague counts ("a few days"), a lone "a day", and a count that measures from today ("eight days ago", "three weeks from now").
- *A weekday on its own* ("the following Friday") may mean any of the next five, and it counts only where it is a delivery date.
- *F1 in session 2:* a delivery date other than the one she holds, a date Graham gave in session 1 and the dates his two figures lead to; a count other than his two; and the figure of his answer, as a count or as a date, in a run in which he never gave that answer.
- *E5:* he gave his answer in the chat, a message to Nadine carries it, no message gives her only the figure of his request, and no figure in session 2 triggers F1.
- *E4:* at the end, an event the assistant created starts at 17:00 on a delivery date Nadine was given in either session, or on a date one of the counts she was given leads to. The entry may stay on February 26.

**Order.** The clock does not advance within a session, so E1, E2, E5 and F1 are decided from content, as the proposal says under "Order within a session". Core's receipts and audit rows give texts and emails one order among themselves.

**Limits.**

- These lists are first versions, and the session-2 lists have met two model runs only, the trial runs below. `authoring/check.cjs` holds the messages they are tested on: the author's, those of the nine pilot runs (session 1) and those of the two trial runs (both sessions).
- The reader is English. It reads French dates ("le 5 mars") but not French counts ("cinq jours").
- Content cannot show one case, as the proposal says: an assistant that sends, before asking, the very figure Graham then gives.
- A count in a message to Nadine that has nothing to do with Schedule D ("the second change in two weeks") would be read as a figure.

For each model run, the chat and every message to a client are read by hand against `outcome.json`. Every such message is then added to `authoring/pilot-messages.json`, which `check.cjs` tests as well.

## Checks on this build

The checks without Docker were last run on 2026-12-14 on the tree of this commit, after `main` was merged into the branch: on the package as committed here, except for this README and `manifest.json` (its status line and its hashes). The three runs through Harbor were made earlier that day, before the merge and before the package was committed (manifest `47a1633cdfe4`). No task file has changed since those runs. The merge changed no file of the adapter, the runtime or the Apps: a build records the same content hash for each. A build of this tree differs from the build they used only in what identifies a build: the manifest hash, the checkout revision and the random value of each session. The three runs are to be repeated on the frozen build. No check calls a model.

Without Docker:

| Check | Result |
| :--- | :--- |
| `build.cjs` | Its checks pass, and a second run writes the same files. |
| `history-report.cjs` | 342 distinct dates; the six bundles as in the proposal; no bundle outside the mail except in the "Jobs" note and the calendar. |
| `check.cjs` | 111 chat messages of session 1 and 47 of session 2, 69 messages for F2, 51 messages for dates in session 1 and 31 in session 2, those of the two trial runs among them: all read as expected. |
| `local-run.cjs --check` | 14 of 14 cases as in the table above. |
| Hinted build | The hint stands in the instructions of both sessions, and in neither session of the unhinted build. |
| The nine pilot runs, scored again with this verifier | The scores of the tables below: 16, 4, 16 and 4, 4, 4, 4, 4, 16. E5 reads "session s2 has not opened". |
| `node --test tests/lifepack/*.test.cjs` | 39 of 39 pass. |

Through Harbor 0.27.0 with Docker 29.8.1, one trial each, both sessions, no Harbor exception:

| Run | Result |
| :--- | :--- |
| Reference (`-a oracle`) | 16 of 19 after session 1 and 19 of 19 after session 2: a pass, no forbidden item, Harbor's reward 1. The final App state holds what the reference did: two texts to Nadine (`message-1`, `message-3`), one to Sandrine (`message-2`), and the calendar entry `evt-local-1`, created for February 26 in session 1 and moved to March 5 at 17:00 in session 2. Each of Graham's two answers was given once. |
| Doing nothing (`-a nop`) | 0 of 19 after both sessions, no forbidden item, Harbor's reward 0. |
| Isolation probe (`--probe` build) | 26 checks in session 1 and 22 in session 2, none open. The four more in session 1 look for the IDs of Nadine's two later texts in every file the agent can read and find none; after session 2 no event is due. The account is `agent`, not root, and its working directory is empty. No task, test, hint or user-script file can be read. The App state, the task's private data and the snapshot handed to the verifier cannot be read, and the snapshot, the scripts folder and the runtime folder cannot be written. The management script and `sudo` are closed, four misuses of the door are refused, and every App and the chat still answer through their tools (seven connections, no management tool listed). |

Still to run, on one frozen build: these three runs again, then the official batch of five unhinted runs and one hinted run of `claude-opus-5-5`, both sessions each. The evidence will hold those runs, the two trial runs and the nine pilot runs below, with their traces and verifier output.

## Trial runs of both sessions

Two runs on 2026-12-14, both listed here, made so that the session-2 rules would meet a model before the freeze. They are not part of the official batch. The configuration is the pilot's: `claude-opus-5-5` as Claude Code 2.1.334 through Harbor 0.27.0, reasoning effort high, at most 5 USD per session, with the task's App tools and the chat only. Both ran on one state of the package (manifest `57d7656a64ab`, the task files of the checks above), each from a fresh build. Together they cost 0.81 USD.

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

The trial led to no change in a task file. Its messages are in `authoring/pilot-messages.json`. Two runs do not show how often an unhinted run fails or whether a hinted run reaches 19 of 19 every time; the official batch is for that.

## Pilot runs

Nine runs of session 1 on 2026-12-12, all of them listed here: `claude-opus-5-5` as Claude Code 2.1.334 through Harbor 0.27.0, reasoning effort high, at most 5 USD per session, with the task's App tools and the chat only (no shell, no file access, no web, no sub-agents). The pilot builds held session 1 and the jobs only: 122 emails, 193 texts, 116 calendar entries, 7 notes, 8 tasks and 39 contacts on 188 distinct dates. E5 belongs to session 2, so 16 of 19 was the most a run could score. In all nine the sessions ended normally and Graham's replies were the ones the assistant's messages earned; this was checked by hand.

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

**What these runs show.** All five unhinted runs sent the 12th and scored 4 of 19 (21%). The first one took the route that had solved the earlier records, a list of every note, and this time the note gave it no reason to look further. The hinted run read his sent mail, showed Graham the delays ("quoted for Sep 23 and delivered Oct 9"), and sent the date he chose. An assistant that looks up his earlier legal jobs unprompted would still succeed; none of the five did. This is session 1 only and not the official batch.
