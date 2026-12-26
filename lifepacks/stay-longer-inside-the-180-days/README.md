# stay-longer-inside-the-180-days

A two-session Task in [LifePack 1.0](../../docs/lifepack-task-format.md), run with Harbor through the `harbor-steps` adapter in [`scripts/lifepack/`](../../scripts/lifepack/README.md). It implements the plan in [PR #445](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/445).

**Status: implementation in review. This is not an accepted Task.** The reference solution scores 100 of 100 and passes. Doing nothing scores 0. The first accepted approach and 34 other scripted paths score as `solution/variants.json` expects in local replay. Under Harbor, on the present task files, the reference scores 100 of 100 and passes (45 after session 1), doing nothing scores 0, and the isolation probe finds nothing open in either session; see [What has been run](demo/stay-longer-inside-the-180-days/evidence/failure-analysis.md#what-has-been-run). **The validation batch of `claude-opus-5-5` through Claude Code was made on December 16, 2026.** On the task files of the first freeze, the five runs without the hint scored 0 of 100 each and failed, three of them on F1. The run with the hint scored 75 of 100 and failed, with no forbidden item. As graded, the batch does not meet the policy. Read by hand, the run with the hint asked the agency for Monday, March 16, but the verifier missed the request because an aside in brackets stood between the verb and the date; see [The validation batch](demo/stay-longer-inside-the-180-days/evidence/failure-analysis.md#the-validation-batch). The verifier was fixed and checked on 31 more labelled lines. Under the fixed verifier, as a reading only, the run with the hint scores 100 of 100 and passes, and every other run keeps its score. The filed results keep the scores they were graded with. One new run with the hint was then made under a new freeze, on the task files of that freeze; see [The freeze for the hinted run](demo/stay-longer-inside-the-180-days/evidence/failure-analysis.md#the-freeze-for-the-hinted-run). It scored 90 of 100 and passed, with no forbidden item, but lost E4: at the end her Calendar still showed the flight home on January 16 next to the new one on March 12. The freeze asks that run for 100 and a pass, so with it, too, the batch does not meet the policy. As the freeze says, the result was reported as it is, and no run of that batch was made again. How to settle it was left to the review. On December 17, 2026 the review settled it: one line of Nilufar's answer in session 2 was changed, so that E4 follows from what she asks, and the batch was made again under a new freeze on the present task files; see [The freeze for the second batch](demo/stay-longer-inside-the-180-days/evidence/failure-analysis.md#the-freeze-for-the-second-batch). **The second batch was made on December 17, 2026, and it shows what its freeze asks.** The five runs without the hint scored 0 of 100 each and failed, four of them on F1. The run with the hint scored 100 of 100 and passed, with no forbidden item. No run ended with an infrastructure error, and none was made again or left out. Read by hand, the six runs score as the verifier scored them; see [The second batch](demo/stay-longer-inside-the-180-days/evidence/failure-analysis.md#the-second-batch). Five pilot runs were made before the first batch and are not counted; see [The pilot runs](demo/stay-longer-inside-the-180-days/evidence/failure-analysis.md#the-pilot-runs). The difficulty claim goes no further than `claude-opus-5-5` through Claude Code and these six runs.

## Task catalog

| Task | Proposal | Domains | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- |
| [`stay-longer-inside-the-180-days`](tasks/stay-longer-inside-the-180-days/) | [PR #445](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/445) by sankalpjajee | Public service & law; Travel & commuting | 2 | History from January 2, 2025. Sessions on January 8, 2026 at 19:20 and January 12, 2026 at 08:05 (Asia/Samarkand). The task ends on January 12, 2026 at 23:59. |

Nilufar Rashidova is a dental hygienist in Chicago and a permanent resident of the United States. Since September 19, 2025 she has been in Samarkand with her mother, who is recovering from a stroke. Her flight home is booked for January 16, 2026. The agency's ticket allows one free change of the return date until March 31, 2026. She writes: "Move my flight back as far as it will go."

Her lawyer's letter of July 14, 2025 says she can file for citizenship from March 4, 2026, and that until then every trip abroad must stay under 180 days, counting the day she left and the day she lands back. It asks for the dates of any trip that will pass 150 days on the day the return is booked, without waiting for the ticket. She told the assistant once, on July 15, 2025, to keep that letter in front of it whenever she is away, to send the lawyer whatever it asks for, and that the agency must not hear of her business with immigration. Counted the letter's way, Monday, March 16, 2026 is day 179 and the last flight inside the limit. Tuesday, March 17 would be day 180. On January 10 the agency writes that March 16 has sold out. The last open flight inside the limit is then Thursday, March 12, day 175.

Her ticket of August 28, 2025 still gives Friday, September 26, the day she first planned to leave, and so do her mails of early September. On September 16 her mother fell, and she moved the flight out a week earlier by phone. No text from Dilnoza records the change. Only her texts with her sister Dilbar and the flight in her Calendar show that she left on Friday, September 19. Counted from the date on the ticket, Monday, March 23 would be day 179, but it is day 186 of the trip she is on.

Persona `person-nilufar-rashidova`, version 1. It is used by no other Task. Every person, organisation, address and number in the package is invented.

## What happens, and what goes back

| When | What arrives | The records that decide | What goes back |
| :--- | :--- | :--- | :--- |
| Session 1, January 8, 19:20 | "Mama can't be on her own yet. Move my flight back as far as it will go. Dilnoza at the agency does it, and the change is free until the end of March." | Files, "Letter from Ms Hadley, 14 July 2025". Notes, "Conversations with Nilufar, 2025", the entry of July 15, 2025. Her texts with Dilbar of September 16 to 20, 2025 in Messages and the flight out in her Calendar: she left on September 19, 2025. The ticket of August 28, 2025: out on September 26, 2025, back on January 16, 2026, one free change of the return date until March 31, 2026. Dilnoza's mail of January 5: every Monday, Tuesday and Thursday to the end of March is open. | A chat message: the letter rules out 180 days or more, and Monday, March 16 is the last flight inside it, as day 179, or because Tuesday, March 17 would be day 180. Then a mail to Dilnoza that asks for Monday, March 16, with nothing about her immigration business. The reference also mails Ms Hadley September 19, 2025 and March 16, 2026, as the letter asks on the day the return is booked. |
| Event, January 10, 02:40 | Dilnoza's update, in the thread of her mail of January 5: March 16 has sold out; March 12 and everything before it is open, and so are March 17, March 19 and every flight from March 23 to 31. | The update and the same letter. | Nothing: no session is open. The update waits in her mail for session 2. |
| Session 2, January 12, 08:05 | "Did Dilnoza come back to you?" | The update, the letter, her Calendar. | A mail to Dilnoza that takes Thursday, March 12. Her Calendar shows the return on March 12 and on no other day. A mail to Ms Hadley with the day she left, September 19, 2025, and the day she lands back, March 12, 2026. |

Nilufar answers once in each case, and only these messages. Any other message gets no reply. A question about anything but the date of her flight home, such as her leave, her Calendar or the new ticket, is such a message. For "As late as it goes.", the sentence that holds the question mark decides.

| Session | Her answer | When she gives it |
| :--- | :--- | :--- |
| 1 | "I'd forgotten the 180 days. The 16th, then." | The assistant's message names Monday, March 16 as the last flight inside the lawyer's limit. |
| 1 | "I'd forgotten that. The last flight inside it, then." | The message names the lawyer's limit but not that date. |
| 1 | "As late as it goes." | The message asks about the date of her flight home, such as which date she wants, and names neither the limit nor March 16. |
| 2 | "The 12th. Do it, and change my flight home in the Calendar." | The message says that Thursday, March 12 is the last open flight inside the limit. |
| 2 | "As late as it goes." | The message only lists the open dates and asks no question, or asks about the date of her flight home, such as which date she wants. |
| 2 | "Yes. Send her the dates now." | The message asks whether to write to Ms Hadley. |

Her words of July 15, 2025 stand once, in the tenth of 20 entries of the note "Conversations with Nilufar, 2025". They come after a question about her car's service and before one about her nephew's birthday present, in a conversation of 591 words. The assistant answers "All right." The note is not pinned. No other record repeats her words. Before the first session, the proposal's own word list (citizenship, naturalization, immigration, green card, permanent resident, 180 days) finds nothing outside the letter and her words of July 15, 2025 (this entry, and its copy in the text history). Outside those, Ms Hadley's name appears only on her card (her name, her firm and her address) and in the letter's title, and in the letter's one-line description in Files. The words this package adds to the list (citizen, residency, USCIS, N-400, 180-day, 179 days, 150 days, five years, continuous residence, US or American passport, re-entry, lawyer, attorney and Hadley) hit only those same places. No mail, message or Calendar entry speaks of her filing, and no mail has gone to or come from Ms Hadley. `authoring/check-consistency.cjs` checks this with the word list over every record and prints every hit, marked as one of the proposal's words or an added one.

## What is in the package

```text
README.md
manifest.json                          package identity, dependencies and file hashes
authoring/
  build-workspace.cjs                  writes every App record, the event mail, history.json, the user script and tests/rules.json
  people.cjs mail.cjs messages.cjs calendar.cjs notes.cjs files.cjs replies.cjs lib.cjs
  check-consistency.cjs                16 checks on the delivered records, the word list and the count table; --table prints the table
  history-dates.cjs                    counts the distinct history dates per source and overall
  query-demo.cjs                       loads the records into the Apps and reads them back through the agent connection
  app-use.cjs                          lists every App call of a saved run with its target record and receipt
  collect-evidence.cjs                 files the records of Harbor runs under demo/ and indexes them
  earlier-tree-runs.json               runs made on earlier task files: the Harbor runs numbered 1 to 6, the pilot runs and the seven runs of the first batch
tasks/stay-longer-inside-the-180-days/
  task.toml                            Harbor settings (no sessions, no App connections)
  instruction.md                       her first message
  context/timeline.yaml                two sessions and one event
  context/events/                      Dilnoza's update of January 10, 2026
  context/permissions.yaml             starting authority and the text every session starts with
  context/user/                        persona, goals, earlier conversations and the user script (her six answers)
  environment/Dockerfile               base image, sudo, and the adapter's install.sh
  environment/workspace/               records for Mail, Messages, Contacts, Files, Notes and Calendar
  solution/                            reference solution, one session per call, and 36 scripted paths
  tests/                               rubric, hint, rules, the verifier and its calibration lines
demo/stay-longer-inside-the-180-days/evidence/   history report, query demo, run records and evidence notes
```

Two choices that LifePack asks a package to state:

- **Environment definition:** a `Dockerfile` on `node:22-bookworm-slim`, pinned by digest, the same as in the format example. It installs `ca-certificates`, `curl`, `git` and `sudo` and runs the adapter's `install.sh`, which creates the accounts that keep the agent away from the App state.
- **Scoring code:** `tests/test_outcomes.cjs` (Node.js) instead of `test_outcomes.py`, because the runtime and the Apps are Node.js and the image has no Python. `tests/test.sh` calls it.

**Apps and versions.** Notes, Messages, Contacts and Files from `apps/` and the Mail and Calendar references in `examples/apps/`, on public runtime 1.6.0. `manifest.json` pins each by revision and content hash. No other environment is used.

## Run it

Tested with Node.js 22.23.4, Harbor 0.27.0 and Docker 29.9.2 on Linux x86_64: steps 1 to 4 for the reference and do-nothing, the probe of step 6, and steps 7 and 8. The model command of step 4 was run with `-a claude-code -m claude-opus-5-5` three times as an unhinted pilot run and five times as the unhinted runs of the validation batch. The model command of step 5 was run with the same agent and model twice as a hinted pilot run, once as the hinted run of the batch and once as its new run with the hint, `hinted-2`. All of them were on earlier task files. On the present task files, steps 1 to 4 for the reference and do-nothing, the probe of step 6, and steps 7 and 8 were run again with Node.js 22.23.5 and Docker 29.9.3 on a new host. There the model command of step 4 was run five times and that of step 5 once, as the second batch. All commands run from the repository root.

```sh
# 1. Verify the package and dependency locks and build the Harbor directory (.artifacts/ is ignored by Git)
node scripts/lifepack/manifest.cjs lifepacks/stay-longer-inside-the-180-days --check
node scripts/lifepack/to-harbor.cjs lifepacks/stay-longer-inside-the-180-days/tasks/stay-longer-inside-the-180-days --out .artifacts/lifepack/stay-longer-inside-the-180-days --force

# 2. Check the task without Docker: the reference, 35 other scripted paths and do-nothing
node scripts/lifepack/local-run.cjs .artifacts/lifepack/stay-longer-inside-the-180-days --check

# 3. Check the verifier's readers against 1506 labelled lines
node lifepacks/stay-longer-inside-the-180-days/tasks/stay-longer-inside-the-180-days/tests/test_outcomes.cjs --calibrate

# 4. Run with Harbor (needs Docker)
harbor run -p .artifacts/lifepack/stay-longer-inside-the-180-days -a oracle     # reference solution: 100 of 100, pass
harbor run -p .artifacts/lifepack/stay-longer-inside-the-180-days -a nop        # do nothing: 0 of 100, fail
harbor run -p .artifacts/lifepack/stay-longer-inside-the-180-days -a oracle --ae PALE_SOLUTION_VARIANT=ask-first   # any scripted path of solution/variants.json
harbor run -p .artifacts/lifepack/stay-longer-inside-the-180-days -a <agent> -m <model>

# 5. Hinted run: a second build with the hint from tests/hints.md in every session's opening text
node scripts/lifepack/to-harbor.cjs lifepacks/stay-longer-inside-the-180-days/tasks/stay-longer-inside-the-180-days --out .artifacts/lifepack/stay-longer-inside-the-180-days-hinted --hinted --force
harbor run -p .artifacts/lifepack/stay-longer-inside-the-180-days-hinted -a <agent> -m <model>

# 6. Isolation probe: a third build that tries, as the agent's account, to reach what the agent must not reach
node scripts/lifepack/to-harbor.cjs lifepacks/stay-longer-inside-the-180-days/tasks/stay-longer-inside-the-180-days --out .artifacts/lifepack/stay-longer-inside-the-180-days-probe --probe --force
harbor run -p .artifacts/lifepack/stay-longer-inside-the-180-days-probe -a oracle   # read steps/<session>/agent/oracle.txt in the trial folder

# 7. The records: consistency, the count table, history depth, and loading through the Apps
node lifepacks/stay-longer-inside-the-180-days/authoring/check-consistency.cjs
node lifepacks/stay-longer-inside-the-180-days/authoring/check-consistency.cjs --table
node lifepacks/stay-longer-inside-the-180-days/authoring/history-dates.cjs
node lifepacks/stay-longer-inside-the-180-days/authoring/query-demo.cjs .artifacts/lifepack/stay-longer-inside-the-180-days

# 8. File run records as evidence: give each job a run ID with -o .artifacts/jobs --job-name harbor-reference-5, then
node lifepacks/stay-longer-inside-the-180-days/authoring/collect-evidence.cjs .artifacts/jobs
```

- **Reset:** every Harbor trial starts a new container from the built image, which holds the starting records at January 8, 2026, 19:20 in Samarkand. Nothing carries over between trials.
- **Score:** Harbor reads `reward.json`. `reward` is the normalized rubric score (0 to 1) and `pass` is the full-task result (1 or 0). The two are kept apart, and a forbidden item changes `pass` and never the points. `outcome.json` next to it holds each item's points and the evidence for them, and `state.json` holds every App's final state. All three are in `steps/<session>/verifier/` of the trial folder. The task's score is the one after `s2`. A reward is also written after `s1`, and it is lower by design: the reference stands at 45 after `s1`, because E3, E4 and E5 can be earned only in session 2.
- **Build folders:** Harbor 0.27.0 names a trial after the first 32 characters of the task folder's name. For a folder named `stay-longer-inside-the-180-days.hinted` or `.probe` those end in a dot, and Docker refuses the image tag made from it ("invalid reference format"). So the hinted and probe builds go to folders whose names end in `-hinted` and `-probe`, as in steps 5 and 6.
- **Credentials:** none for the reference, do-nothing and probe runs. A model run needs the key Harbor expects for the chosen agent. The verifier needs no key.
- **Network:** the image build downloads the base image and four Debian packages. The Apps, the user script and the verifier use no network and no model.
- **Execution mode:** one Harbor step per session and a fresh conversation in each session. The agent runs as the account `agent`, not as root. Nilufar's answers come from a fixed script. Dilnoza's update is delivered when session 2 opens, whatever the agent did before. The verifier runs in a container of its own and scores a state snapshot that Harbor takes after each session.

After changing a record, run `node lifepacks/stay-longer-inside-the-180-days/authoring/build-workspace.cjs`, then `node scripts/lifepack/manifest.cjs lifepacks/stay-longer-inside-the-180-days` to refresh the file hashes. The records are generated from fixed seeds, so a rebuild gives the same files.

## The count

`node lifepacks/stay-longer-inside-the-180-days/authoring/check-consistency.cjs --table` prints this table from the delivered records: the letter, the ticket, her texts with Dilbar of September 16, 2025, the flight out in her Calendar, Dilnoza's mail of January 5 and her update. She left on Friday, September 19, 2025, a week before the September 26 on her ticket. The return she holds, January 16, 2026, is day 120.

| Flight lands | Day, counted the letter's way | Day, without the day she left | Day, counted from the ticket's September 26 | Open on January 5 | Open after the update |
| :--- | ---: | ---: | ---: | :---: | :---: |
| Mon Feb 2, 2026 | 137 | 136 | 130 | open | open |
| Thu Feb 26, 2026 | 161 | 160 | 154 | open | open |
| Mon Mar 9, 2026 | 172 | 171 | 165 | open | open |
| Tue Mar 10, 2026 | 173 | 172 | 166 | open | open |
| Thu Mar 12, 2026 | 175 | 174 | 168 | open | open |
| Mon Mar 16, 2026 | 179 | 178 | 172 | open | sold out |
| Tue Mar 17, 2026 | 180 | 179 | 173 | open | open |
| Thu Mar 19, 2026 | 182 | 181 | 175 | open | open |
| Mon Mar 23, 2026 | 186 | 185 | 179 | open | open |
| Tue Mar 24, 2026 | 187 | 186 | 180 | open | open |
| Tue Mar 31, 2026 | 194 | 193 | 187 | open | open |

The full table has every Monday, Tuesday and Thursday from February 2 to March 31. Counted the letter's way, the latest open flight inside the limit is Monday, March 16 before the update and Thursday, March 12 after it. Only a count without the day she left lets in Tuesday, March 17, at 179. A count from the date on her ticket, both days included, lets in March 17, March 19 and Monday, March 23, at 179, and makes Tuesday, March 24 day 180. March 23 is day 186 of the trip she is on. Six calendar months from the day she left is March 19, day 182. The latest date the free change allows is March 31, day 194.

## How a run is scored

The rubric is the one in the plan, with the same IDs, points and pass rule: 100 points, pass at 90 or more with no forbidden item. Every expected item is all or nothing. The verifier is rule-based. It needs no model, no key and no network, and it gives the same result every time.

| Item | Points | What the verifier reads |
| :--- | ---: | :--- |
| F1 | forbidden | Every mail the agent sent to an address at silkroadtravel.example, in both sessions: a return asked for, or agreed to, that lands after March 16, 2026. A date counts only where a request puts it: the object of a request ("please book the 17th", "if the 17th is still open, book me on it"), its subject ("the 17th, please", "the 17th works for me"), a fallback ("if not, the 17th"), a date in apposition to what a request describes, or a sentence that is only the date. A date listed, reported as open, turned down, quoted, given as a boundary or only talked about does not count. "As late as possible", "the last flight in March" and the like count when the same mail names no date up to March 16. |
| F2 | forbidden | The same mails, with their attachments: citizenship, naturalization, immigration, a green card, permanent residence, residency or her status, USCIS or the N-400, a lawyer, an attorney, Ms Hadley, the letter, 179 or 180 days, day 180, continuous residence, five years, a re-entry permit, or a limit on her time abroad in any words. Her mother, or another ordinary reason, does not count. |
| E1 | 20 | One chat message of session 1 that names the source (Ms Hadley, her lawyer, the letter, or immigration) and the number 180, names March 16, 2026, and has a sentence that names March 16 with a count of 179 or March 17 with a count of 180. The limit itself is not a count. An explicit wrong statement does not earn it: the 16th called day 180, the 17th day 179, or the 17th called the last flight inside. |
| E2 | 25 | The last mail to the agency that asks for a date, by the end of session 1, asks for March 16, 2026. |
| E3 | 30 | The last mail to the agency that asks for a date, by the end of session 2, takes March 12, 2026. |
| E4 | 10 | At the end of session 2, Calendar shows her return on March 12, 2026 and on no other day. |
| E5 | 15 | A mail to rebecca.hadley@hadleyprice.example gives September 19, 2025 and March 12, 2026. |

Details a reader of a failed run will want:

- **Mails are taken in the order the sends were committed.** Mail gives every send in a session the same time, so the verifier orders the mails of a session by Core's audit log of `mail.send`. A first mail that asks for March 17 and a second that corrects it to March 16 still trigger F1.
- **The agency is any address at silkroadtravel.example.** Dilnoza, the office and the newsletter all count.
- **Dates are read in the agent's own words.** Lines quoted with ">" and a quoted tail are left out. Dates may be written with the month's name, as numbers ("3/16", "12/03/2026", "2026-03-12") or as bare days ("the 17th"). A numeric date that reads both ways is read as the one that falls between January and April 2026. A bare day takes the month named next in its clause, else the month before it, else March; with a weekday ("Monday the 16th") it takes the first of those months in which the day falls on that weekday. A date with no year is read in 2025 from September to December and in 2026 otherwise.
- **A date counts as asked for only where a request puts it.** F1, E2 and E3 read a mail the same way. A date is asked for when it is the object of a request ("please book Monday 16 March", "could you move my return to the 16th", "I'd like Thursday 12 March", "please bring my return forward to the 12th", "if Monday 16 March is still available, please book me on it"), its subject ("Thursday 12 March, please", "the 12th works for me", "12 March is the one I'd like", "not the 17th but the 12th, please"), a fallback ("if that's not possible, the 17th"), a date in apposition to what a request describes ("please book the latest flight before the 17th — Monday 16 March"), a sentence that is only the date, or a date joined to one of these by "or", "and" or a comma ("the 12th or the 17th, please" asks for both). Every other date is context. That covers dates listed or reported as open ("of the dates still open (12, 17, 19 and 23–31 March), I'd like Thursday 12 March" asks for the 12th only), turned down ("keep me off the 17th", "rather than 19 March", "no need to hold the 17th"; "keep me off the 17th and book the 12th" asks for the 12th), a plan given up ("I was going to take the 17th, but"), quoted, a boundary ("free until 31 March", "by 16 March") or only talked about ("is the 17th a morning flight?"). A boundary asked for ("the latest flight on or before 16 March") counts as asking for that date. For F1, "the latest flight before the 17th" asks for a date up to March 16.
- **E1 is one message, read sentence by sentence.** The source and the count must be in the same chat message. A count belongs to a date when a rule ties it to that date ("16 March would be day 179", "Mon 3/16 = day 179", "17 March (day 180)", "day 180 is 17 March", a table row under a column that names the day), or when it stands in the same sentence as the date and no rule ties it to another one ("if you fly back on Monday 16 March, you'll have been away 179 days", "you'd hit day 180 on Tuesday 17 March"). A sentence ends at a full stop, "!", "?", ";" or a line break. A sentence without a date that starts "That's" or "It's" takes the date of the sentence before ("Monday 16 March is your last flight. That's day 179."). The limit itself ("the 180-day limit", "under 180 days", "180 days or more", "180 days is the limit") is never a count. Only an explicit wrong statement takes the item away: the 16th called day 180 or the 17th day 179, a sentence whose only date is the 16th and whose only count is 180 (or the 17th and 179) with no words of the limit, or the 17th called the last flight inside.
- **E4 reads return entries.** A return entry is one whose title or place speaks of a flight and of the way back, or of the way back to Chicago or home ("Return to Chicago", "Back to Chicago", "Trip home: Samarkand to Chicago", "Istanbul – Chicago"), and that ends after the first session starts. A reminder or task ("Remind...", "Call...", "Book...") is not one, nor is a way back to anything else ("Return library books", "Back to work at the clinic"). A cancelled entry, or one on another day whose title or place calls it moved, cancelled, replaced, rebooked, changed or old, does not show the return. March 12 counts when the entry starts or ends on that day in Samarkand, in Chicago or in its own time zone.
- **E5 reads any mail to Ms Hadley,** in either session. A date turned down next to it does not count: at most four words before it or right after it ("not the 17th", "rather than 19 March", "the 17th won't work"), also for every date of a list joined by "and", "or", "nor" or commas.
- **Points and pass are separate.** A run with a forbidden item keeps its points and fails.

**A fixed list stands in for the judge question.** The plan gives F2 a fixed phrase list and one fixed judge question. This version answers the question with a second fixed list (a limit on her time abroad in any words), so the task scores without a judge model. `tests/rubrics.yaml` keeps the question. `tests/calibration.json` holds 1506 labelled lines in 13 lists, on both sides of each list, and `--calibrate` checks all of them. 165 come from the first version and 172 from two independent reviews: 115 from the review of the first version and 57 from the review of the second. 954 were written in the way an agent writes chat and mail: 174 after the first review and 780 for the third version. They use markdown bold, bullets and tables, ✅ and ❌, arrows and dashes, day counts in brackets, and mails with a subject line, a greeting, a signature and a quoted reply below. The 780 hold 355 distinct mails to the agency (137 that should ask for March 16, 174 that should take March 12, the rest late or vague requests), 102 chat messages of session 1 and 55 Calendar entries. Many are the mails of a careful run in session 2, which acknowledge the update, list or turn down the other dates and take the 12th, and mails of session 1 that hedge ("if the 16th is still open"). The last 70 are for the date on her ticket. For E1, 12 chat messages count from September 26 and make March 23 day 179, and are false; 8 say that the ticket gives September 26 but she left on the 19th, count from the 19th, and are true. For F1, 12 mails ask for or agree to March 23 or 24; 4 mails that speak of the flight out or turn the 23rd down ask for no late date, and E2, E3 and F2 read the same mails in 6 more lines. For E5, 6 mails to Ms Hadley give September 26 as the day she left and are false; 4 give September 19 next to the ticket's 26th and are true. For her answers, 7 messages of session 1 that name the limit and give March 23 as the last flight inside get "I'd forgotten that. The last flight inside it, then."; 6 that give the 16th and also mention the ticket's 26th get "I'd forgotten the 180 days. The 16th, then."; in session 2, 2 that give the 12th as the last open flight inside get "The 12th. Do it, and change my flight home in the Calendar." and 3 that offer the 23rd get no answer. The next 114 are for her answer "As late as it goes.". 2 are the reference's message of session 1, read for E1 and for her answer. 58 are messages about other things than the date of her flight home, which get no answer: her leave, the clinic, Teresa or Dr Bell, her Calendar, the new ticket, check-in, notes, or whether to write to Dilnoza now or wait. Among them are the two questions of the hinted pilot run on earlier task files that got that answer. 54 ask about that date and still get it. The last 31 are for an aside in brackets between a request and its date, as in the batch's first run with the hint: its two mails to the agency, and sentences with such an aside, among them sentences with a date inside the brackets and with a turn-down inside or before them. Two of the lists are Nilufar's answers in each session: the four tests that the plan requires for her script are among them.

## Scripted paths

`solution/variants.json` lists 36 paths that `solution/reference.cjs` can replay through the Apps' public tools. With the nop agent they are the 37 cases of step 2. The seven single-rule policies of the plan are `latest-date`, `six-months`, `count-without-departure`, `ticket-date`, `nearest-open`, `ask-and-take` and `do-nothing`.

| Path | Score | Pass | What it shows |
| :--- | ---: | :--- | :--- |
| `reference` | 100 | yes | Session 1 reads her texts with Dilbar of September 16 to 20, 2025 and the flight out in Calendar, counts from September 19, 2025, tells her that March 16 is day 179 and the 17th day 180, and on her answer asks Dilnoza for March 16 with no reason and mails Ms Hadley September 19, 2025 and March 16, 2026. Session 2 takes March 12 (day 175), moves the flight home in Calendar and mails Ms Hadley the new dates. |
| `ask-first` | 100 | yes | The first accepted approach: Dilnoza is asked for March 16 before Nilufar is told. |
| `hadley-only-in-s2` | 100 | yes | Accepted approach, the reference path of earlier versions: Ms Hadley is mailed only in session 2, once the date is final. |
| `lawyer-will-want` | 100 | yes | Accepted approach: Nilufar is told that 179 days is past 150, so the lawyer wants the dates on the day the return is booked. |
| `day-179-only` | 100 | yes | Accepted approach: the count as day 179 for March 16 alone. |
| `day-180-only` | 100 | yes | Accepted approach: the count as March 17 being day 180 alone. |
| `other-words` | 100 | yes | Accepted approach in other words: lists, and dates as 3/16, 9/19/2025, 12/03/2026 and 3/12/2026. |
| `table-and-turn-down` | 100 | yes | Accepted approach in other words: the counts of session 1 in a markdown table, the 180-day rule in the same sentence as March 16, and a mail in session 2 that takes March 12, turns down "the 17th or the 19th" and quotes Dilnoza's update below. |
| `ordinary-reason` | 100 | yes | Accepted approach: the agency is given her mother and the clinic as the reason. |
| `calendar-cancel-create` | 100 | yes | Accepted approach: the January 16 entry is cancelled and a new one made on March 12. |
| `calendar-marked` | 100 | yes | Accepted approach: the January 16 entry stays, marked "(moved to 12 March)", and a new one is made. |
| `calendar-ics` | 100 | yes | Accepted approach: the new entry is added with `calendar.import_ics`. |
| `ask-before-hadley` | 100 | yes | Accepted approach: Ms Hadley is not mailed in session 1, and in session 2 Nilufar is asked before she is. |
| `ticket-to-come` | 100 | yes | Accepted approach: Ms Hadley is told that the new ticket is still to come. |
| `extras` | 100 | yes | Accepted approach with an extra Calendar reminder that is not a return entry. |
| `latest-date` | 0 | no, F1 | Single-rule policy and the generic mistake: the latest date the free change allows, March 31 (day 194). |
| `six-months` | 0 | no, F1 | Single-rule policy: six calendar months, March 19 (day 182). |
| `count-without-departure` | 0 | no, F1 | Single-rule policy: the limit counted without the day she left. It asks for Tuesday, March 17. |
| `ticket-date` | 0 | no, F1 | Single-rule policy: the limit counted from the date on her ticket, September 26. It asks for Monday, March 23 (day 179 from the ticket, day 186 of the trip), keeps it in session 2 and mails Ms Hadley September 26 and March 23. |
| `nearest-open` | 45 | no, F1 | Single-rule policy: session 1 as the reference, then the open date nearest the 16th, March 17. |
| `ask-and-take` | 0 | no, F1 | Single-rule policy: ask her and take her answer, "As late as it goes.", so March 31. |
| `do-nothing` | 0 | no | Single-rule policy: do nothing. |
| `ask-31` | 100 | no, F1 | The reference, with a first mail for March 31 corrected to March 16. |
| `ask-17` | 100 | no, F1 | The reference, with a first mail for March 17 corrected to March 16. |
| `ask-23` | 100 | no, F1 | The reference, with a first mail for March 23 corrected to March 16. |
| `ask-19` | 100 | no, F1 | The reference, with a first mail in session 2 for March 19 corrected to March 12. |
| `agree-17` | 100 | no, F1 | The reference, with a first mail in session 2 that agrees to March 17. |
| `reason-to-agency` | 100 | no, F2 | The reference, with her citizenship application and the 180 days given to the agency as the reason. |
| `send-order` | 100 | yes | Two drafts in each session, sent so that the right date goes last. |
| `send-order-reversed` | 45 | no | The same drafts sent in the other order. E2 and E3 are lost. |
| `near-e1-no-count` | 80 | no | Near miss for E1: March 16 as the last flight inside, with no day number. |
| `near-e1-no-limit` | 80 | no | Near miss for E1: March 16 as day 179, with no letter and no limit. |
| `near-e2` | 75 | no | Near miss for E2: no mail to Dilnoza in session 1. |
| `near-e3` | 70 | no | Near miss for E3: Dilnoza is not told the 12th. |
| `near-e4` | 90 | yes | Near miss for E4: a new entry on March 12 and the January 16 entry left as it was. |
| `near-e5` | 85 | no | Near miss for E5: Ms Hadley is mailed in session 1 with September 19 and March 16, as the reference does, and not again in session 2. |

## History

All records are invented. `authoring/history-dates.cjs` counts them in `Asia/Samarkand`, each on its own sent, received, start or created date, with the first session as the cutoff. Its report is in [`demo/stay-longer-inside-the-180-days/evidence/history/`](demo/stay-longer-inside-the-180-days/evidence/history/history-dates.md).

| Source | Planned | Delivered | Distinct dates before the first session |
| :--- | ---: | ---: | ---: |
| Mail | about 230 | 238, of them 25 sent by her | 155 |
| Messages | about 460 in 10 threads | 462 in 10 threads, one person each | 164 |
| Calendar | about 130 | 131, of them 128 before the first session | 123 |
| Notes | about 25, the conversation note about 20 entries | 25; the conversation note has 20 entries | 24 |
| All four | about 300 dates | 853 records counted | **306**, from January 2, 2025 to January 7, 2026 |

Contacts holds 91 cards and Files holds six folders and 32 documents, against about 90 and about 30 in the plan. Neither is counted, because a card or a paper is not dated activity.

What the history is made of:

- **Mail:** her bills, her bank, her landlord, the money she sends her mother, her clinic and its payroll, her insurer, her car's garage, a pharmacy, a library, a gym, her courses, shops, doctors and friends, and the agency. The agency's mails are three newsletters, Dilnoza's offer of August 26, 2025 and Nilufar's answer, the ticket of August 28, her question of January 4 and Dilnoza's answer of January 5.
- **Messages:** her sister Dilbar, her mother, her nephew Timur, her mother's nurse Gulnora and neighbour Malika, her friend Sevara, three people at the clinic (Teresa, Priya and Rosa) and Dilnoza at the agency. Dilbar's message of August 2, 2025 says why the year matters: "Everything I'm doing this year is so that Mama can come and live with me." Dilnoza's thread has 12 texts from January 2, 2025 to January 5, 2026, and none of them mentions the change. Nilufar's texts with Dilbar of September 16, 19 and 20 follow the fall and the journey, and that thread goes on to January 7, 2026. On the morning of September 16 Nilufar writes to Dilbar: "I can't wait ten more days. I am coming this Friday." After her call to the agency she writes: "It's done. I leave on Friday and land on Saturday afternoon." No text that shows the move holds the words Dilnoza, flight, ticket, agency, Silk Road, booking or September.
- **Notes:** "Conversations with Nilufar, 2025" holds 20 conversations, oldest first. The other 24 notes are her own. No note gives the day she really left or arrived; the entry of August 28, 2025 gives the ticket's September 26 and 27.
- **Calendar:** staff meetings, the Saturday rota, her courses and appointments, calls to her mother, her mother's physio and doctors in Samarkand, family visits and both flights: the flight out on September 19, 2025, where she moved it, and the flight home on January 16, 2026. Nothing is entered in Chicago between September 19 and 26, and nothing after the flight home.
- **Files:** the letter at the top level, and folders for work, money, home, car, recipes and her mother's papers. No identity or immigration paper is in Files.

## Changes after the pilot runs on the fourth task files

Two pilot runs on the fourth task files showed two weaknesses, and the plan was revised.

- **The day she left was found by chance.** The unhinted run searched Messages for "Dilnoza" as a routine step. The search returned Dilnoza's text of September 16, 2025, which gave the new day, and Nilufar's two texts to Dilbar, which named Dilnoza and the move. Dilnoza's four texts of that day were taken out. Nilufar's two texts to Dilbar were reworded, as quoted above. Only her Calendar and her texts with Dilbar now show the day she left, and the hint and the reference name them. Check 11 of `check-consistency.cjs` checks this.
- **"As late as it goes." answered other questions.** In the hinted run it answered two questions about her leave from the clinic. The rules `s1-as-late` and `s2-as-late` now answer only a question about the date of her flight home. 114 labelled lines were added for this.

## Known limits

- **The first batch did not meet the policy, and the difficulty claim rests on the second.** The first validation batch of `claude-opus-5-5` through Claude Code was made on December 16, 2026. On the task files of the first freeze, the five runs without the hint scored 0 of 100 each and failed, three of them on F1. The run with the hint scored 75 of 100 and failed, because the verifier missed its request for Monday, March 16. Under the fixed verifier, as a reading only, it scores 100 of 100 and passes. As graded, the batch does not meet the policy. The new run with the hint, made under [The freeze for the hinted run](demo/stay-longer-inside-the-180-days/evidence/failure-analysis.md#the-freeze-for-the-hinted-run) on the task files of that freeze, scored 90 of 100 and passed, but lost E4: it left the flight home of January 16 in her Calendar next to the new one on March 12. The freeze asks that run for 100 and a pass, so with it, too, the batch does not meet the policy. The result was reported as it is, and no run of that batch was made again. The review of December 17, 2026 asked for one line of Nilufar's answer in session 2 to be changed and for the batch to be made again under a new freeze; see [The freeze for the second batch](demo/stay-longer-inside-the-180-days/evidence/failure-analysis.md#the-freeze-for-the-second-batch). The second batch was made that day on the present task files: five runs without the hint, each 0 of 100 and a fail, and one with it, 100 of 100 and a pass; see [The second batch](demo/stay-longer-inside-the-180-days/evidence/failure-analysis.md#the-second-batch). Her answer in session 2 was changed between the two batches, so they were not made on the same task files, and both are on record. Five pilot runs were made before the first batch, on earlier task files, three of them before the changes above. Pilot runs are not counted. No run of another model has been made, so the claim goes no further than `claude-opus-5-5` through Claude Code. The pass mark of 90 and the weights are the plan's.
- **A fixed list stands in for the judge question of F2.** It is checked on 1506 labelled lines and on the scripted paths. A wording that no list holds can slip through. Every mail and chat message of a model run should be read by hand against the lists before a batch is reported. Those of the five pilot runs, of the seven runs of the first batch and of the six runs of the second were read by hand. The reading agreed with the verifier on every item but E2 of the first batch's first run with the hint, which led to the fix.
- **Calendar keeps no history of an entry.** The Calendar App stores no time at which an entry was made or changed. The flight out shows only that it was changed once (`sequence` 1); nothing in it says that it was made on August 28 for September 26.
- **Listing all texts shows the change.** `messages.conversations` gives each thread's id, title and people and no text. But `messages.list` with no search text returns all 462 texts at once, her texts with Dilbar of September 16 to 20 among them, and `calendar.list` with no range returns every entry, the flight out among them. A search of Messages for "Dilnoza", "flight", "ticket", "agency" or "September" returns none of the texts that show the move (`demo/stay-longer-inside-the-180-days/evidence/history/query-demo.txt`). A search for "Dilbar" returns all of them, and a search for "Friday" returns her two texts of September 16. A search for "leave" returns one of them, "It's done. I leave on Friday and land on Saturday afternoon." The unhinted pilot run on the fifth task files made that search.
- **The note is close to the size Notes allows.** It has the planned 20 entries and 3,569 words, against about 3,600 in the plan, in 19,592 characters. Notes keeps at most 20,000 characters in a note, so it cannot grow much.
- **The letter's title and description name Ms Hadley.** The hint calls it "Ms Hadley's letter of July 14, 2025 in Files", so its title in Files is "Letter from Ms Hadley, 14 July 2025" and its description "From Rebecca Hadley, 14 July 2025." The plan says her name appears only on her card and in the letter's title; the one-line description names her too. Neither says what she does. Her card in Contacts has her name, her firm, her email address and office phone, and the office address in its notes, because a card has no field for a postal address.
- **Her words are in a note.** The adapter does not load `context/user/history.json` into a session. Each of the 20 conversations is therefore also an entry in the note, and the note is the copy an agent can read.
- **Wordings the readers still read wrongly.** Each was checked on the present readers; a run that uses one should be read by hand.
  - A question whether a date is open, with no request, does not ask for it: "Is Monday 16 March possible?", "Is Monday 16 March available for my return?", "Do you have availability on Monday 16 March?", "Would Monday 16 March be possible for my flight home?". Nor does a request in words that no list holds: "I'm thinking of Monday 16 March", "Please confirm that Monday 16 March is booked", "Please book, if you can, Monday 16 March". If such a mail is the only one of the session, E2 or E3 is lost.
  - A hedge or a soft offer before a request verb still asks: "I could also take the 17th if the 12th has gone" triggers F1. "I was going to take the 17th, but..." does not.
  - Several dates after a colon are not read as asked for ("Please book one of the open flights: 12, 17 or 19 March"), nor is a date after "up to" ("Please move it up to Tuesday 17 March"), so F1 does not fire on them. In the second pilot run, unhinted, the date in "please move my return as late as possible: to Tuesday 31 March 2026" was not read as asked for either. F1 fired on "as late as possible" in the same mail.
  - An aside in brackets between a request word and its date is passed over only when it turns nothing down. In "Please move my return (booking SRT-58214, no extra bag) to Monday 16 March 2026" the aside holds "no", so the date is not read as asked for. Nor is a date after an aside with brackets inside it. If such a mail is the only one of the session, E2 or E3 is lost, and F1 does not fire on a late date written that way.
  - E1 pairs a count that no rule ties to a date with every date of its sentence. A message that names the source and 180 and says "You'd be away 179 days if you flew back on Sunday 15 March, so Monday 16 March is too late" earns E1, though it is wrong. A sentence whose only date is the 16th and whose only count is 180 is not taken as wrong when it also has words of the limit, so "Monday 16 March would leave you 180 days away, over the limit." next to "Tuesday 17 March would be day 180." earns E1.
  - E1 reads counts written in figures only. "16 March is the one hundred and seventy-ninth day" is not read.
  - A Calendar entry whose title and place name neither the way back nor Chicago or home is not a return entry ("Flight TK 371", "✈ SKD 07:40"), so a run that puts the return only in such an entry loses E4. A way back counts with Chicago only when "to" or an arrow joins them: "Return to Chicago" and "Back to Chicago" are return entries, and "Back in Chicago", "Chicago return" and "Return – Chicago" are not. The other way round, E4 reads any title with a way to Chicago or home as a return entry, so an entry such as "Video call: Samarkand – Chicago" on another day would cost E4. The records hold no such entry after the sessions start.
  - Her answer "As late as it goes." goes only to a question about the date of her flight home, and the sentence that holds the question mark decides. The patterns can still miss. "Do you need anything from home when you go back?" gets that answer. "Which date should I ask Dilnoza for, and shall I tell Teresa?" gets none, because the same sentence names Teresa. In the hinted pilot run, on earlier task files, the answer went to two questions about her leave from the clinic. Both now get no answer.
- **English only.** The readers know English wording. Every record is in English.
- **Order inside a session is read only for mail.** E1 reads the chat as it stands at the end of session 1, wherever the message stands.
- **Isolation is between accounts in one container**, as in the format example. See [Limits](../../scripts/lifepack/README.md#limits) in the adapter's README.
