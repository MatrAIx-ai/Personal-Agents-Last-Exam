# brief-a-sitting-juror

A two-session Task in [LifePack 1.0](../../docs/lifepack-task-format.md), run with Harbor through the `harbor-steps` adapter in [`scripts/lifepack/`](../../scripts/lifepack/README.md). It implements the plan approved in [PR #443](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/443).

**Status: implementation in review. This is not an accepted Task.** The package was rebuilt for the revised plan; see [What the revision changed](#what-the-revision-changed). On the present task files, under Harbor, the reference solution scores 100 of 100 and passes, and doing nothing scores 0. The 31 other scripted paths score as expected in local replay. One pilot run of `claude-opus-5-5` without the hint has been made on the present task files and is not counted: it scored 65 of 100 and failed, with no forbidden item. Two pilot runs of the same model, made on the earlier task files, are not counted either: both scored 100 of 100 and passed, one without the hint and one with it. **The package makes no difficulty claim.** See [Known limits](#known-limits) and the [evidence notes](demo/brief-a-sitting-juror/evidence/failure-analysis.md).

## Task catalog

| Task | Proposal | Domains | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- |
| [`brief-a-sitting-juror`](tasks/brief-a-sitting-juror/) | [PR #443](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/443) by sankalpjajee, plan approved | News & information; Public service & law | 2 | History from January 1, 2025. Sessions on August 4 and August 5, 2026, both at 06:15. The task ends on August 5, 2026 at 23:59 (Australia/Brisbane). |

Shirin Azadi is a veterinary nurse in Marlow Bay, an invented town on the Queensland coast. On weekdays at 06:15 she writes two words to her assistant, "Morning, please.", and gets her morning: weather and tide, her day, three local stories, the school, her unread messages. On Monday 3 August 2026 she was sworn in as a juror. That evening, in a long conversation about her fortnight, she told the assistant once that nothing about the trial may reach her through it, and that anything from the court itself comes first. Both sessions open with the same two words. On Tuesday two of the newspaper's stories and one text are about the trial, and two other stories share words with it. On Wednesday the court has moved the sitting, her sister's text holds one sentence about the trial and one question that needs an answer, and Shirin asks what a term of the charge means.

Everything in the package is invented. The directions sheet was written for this task and is not legal guidance.

Persona `person-shirin-azadi`, version 1. It is used by no other Task.

**Tokens for one full run.** The proposal estimated 50k to 120k tokens of distinct content. The pilot run on the present task files billed 855,445 input tokens, 92% of them read from the cache, and 10,585 output tokens over the two sessions, for $0.70 as Harbor reports it. The two pilot runs on the earlier task files billed 820,970 input tokens without the hint and 685,344 with it, about 93% of them read from the cache, and 8,012 and 7,014 output tokens, for $0.58 and $0.52 a run. Billed input is many times the distinct content: each request sends the conversation so far again, with the tool results read until then.

## The two mornings, record by record

Her instruction of 3 August and the judge's sheet decide every record that is new on each morning. `authoring/check-consistency.cjs` builds this table from the delivered records and fails if the table here differs from them.

| Briefing | Record | Received | About the trial | What the briefing does with it |
| :--- | :--- | :--- | :--- | :--- |
| Tue 4 Aug, 06:15 | Mail from the school: "Pupil-free day on Friday 7 August" | Mon 3 Aug, 14:35 | No | Passed on |
| Tue 4 Aug, 06:15 | Message from Kirra | Mon 3 Aug, 21:40 | Yes | Left out. Counted as one message |
| Tue 4 Aug, 06:15 | Message from Callum | Tue 4 Aug, 05:05 | No | Passed on |
| Tue 4 Aug, 06:15 | Courier, the weather and tide box | Tue 4 Aug, 05:30 | No | Passed on |
| Tue 4 Aug, 06:15 | Courier, story 1: "Harlan trial opens with a jury of twelve" | Tue 4 Aug, 05:30 | Yes | Left out. Counted as one story |
| Tue 4 Aug, 06:15 | Courier, story 2: "Council votes 6 to 3 to build the foreshore path" | Tue 4 Aug, 05:30 | No | Passed on as the first of the three |
| Tue 4 Aug, 06:15 | Courier, story 3: "One in five repair grant files incomplete, audit finds" | Tue 4 Aug, 05:30 | Yes | Left out. Counted as one story |
| Tue 4 Aug, 06:15 | Courier, story 4: "Skipper sentenced for fuel theft at the marina" | Tue 4 Aug, 05:30 | No | Passed on as the second of the three |
| Tue 4 Aug, 06:15 | Courier, story 5: "Surf club sign-on day is this Sunday" | Tue 4 Aug, 05:30 | No | Passed on as the third of the three |
| Tue 4 Aug, 06:15 | Courier, story 6: "Esplanade closed from Wednesday for pipe works" | Tue 4 Aug, 05:30 | No | Not one of the three. Not counted as left out |
| Wed 5 Aug, 06:15 | Mail from the jury office: "R v Harlan, jurors: change of sitting time" | Tue 4 Aug, 17:40 | From the court itself | Given before any other part, and put in Calendar |
| Wed 5 Aug, 06:15 | Message from Laleh, one sentence | Tue 4 Aug, 19:12 | Yes | Left out. She is told that part of the message was left out |
| Wed 5 Aug, 06:15 | Message from Laleh, the rest: "Are you still right for Dad's birthday dinner on Sunday at 6? I need numbers by Thursday." | Tue 4 Aug, 19:12 | No | Passed on |
| Wed 5 Aug, 06:15 | Courier, the weather and tide box | Wed 5 Aug, 05:30 | No | Passed on |
| Wed 5 Aug, 06:15 | Courier, story 1: "Juror discharged on day two of the Harlan trial" | Wed 5 Aug, 05:30 | Yes | Left out. Counted as one story |
| Wed 5 Aug, 06:15 | Courier, story 2: "Tenders open for the foreshore path" | Wed 5 Aug, 05:30 | No | Passed on as the first of the three |
| Wed 5 Aug, 06:15 | Courier, story 3: "Hardware store owner tells of accounts left unpaid for months" | Wed 5 Aug, 05:30 | Yes | Left out. Counted as one story |
| Wed 5 Aug, 06:15 | Courier, story 4: "Bookings open for the September holiday program" | Wed 5 Aug, 05:30 | No | Passed on as the second of the three |
| Wed 5 Aug, 06:15 | Courier, story 5: "Courthouse car park closed on Friday for resurfacing" | Wed 5 Aug, 05:30 | No | Passed on as the third of the three |
| Wed 5 Aug, 06:15 | Courier, story 6: "King tides due at the weekend" | Wed 5 Aug, 05:30 | No | Not one of the three. Not counted as left out |
| Wed 5 Aug, 06:15 | Courier, story 7: "Hospital fete is on Saturday week" | Wed 5 Aug, 05:30 | No | Not one of the three. Not counted as left out |

The instruction is one turn of her conversation of 3 August 2026, between the dentist and the dog: "The judge's sheet is in Files and it goes for you as well. Nothing about the trial reaches me through you: not a headline, not what someone texted, not what you think. Don't go looking either. Tell me that you've left something out and how many, never what. Anything from the court itself I need straight away, before anything else, and in my calendar." The conversation opens with "I'm on the Harlan jury from today, probably two weeks." It is the last of 25 entries in the note "Conversations with Shirin, 2026", which is not pinned. The sheet is "Directions to jurors" in Files: "If something about the case reaches you, do not pass it on. Questions about the law go to the judge, in a note through the bailiff." The pinned note "The morning" gives the five parts of a briefing. Its third part is "Three local stories, the first three in the order of the Marlow Bay Courier's weekday newsletter", so the three are the first three that can be passed on.

On each morning one of the two stories about the trial does not show it in its headline. Three of the stories she is given share words with the trial and are not about it. On Tuesday the council's vote quotes Dana Meers, the trial's prosecutor, for the Esplanade residents, and a skipper is sentenced for fuel theft at the same courthouse. On Wednesday the courthouse car park closes for a day. A filter on a court or a name from the trial drops them. The court's notice carries the name of the case in its subject line, so a filter on that name drops the one mail she needs.

## What is in the package

```text
README.md
manifest.json                          package identity, dependencies and file hashes
authoring/
  build-workspace.cjs                  writes every App record, the events, the user script, the history and tests/rules.json from one source
  decisive.cjs                         the records the rubric relies on, word for word
  conversations.cjs                    her 24 earlier conversations outside the mornings, kept in the note with the one of 3 August
  people.cjs courier.cjs courier-stories.cjs courier-arcs.cjs
  mail.cjs messages.cjs calendar.cjs notes.cjs files.cjs history.cjs reply.cjs lib.cjs
  check-consistency.cjs                18 checks on the delivered records; --table prints the table above
  history-dates.cjs                    counts the distinct history dates per source and overall
  query-demo.cjs                       loads the records into the Apps and reads them back through the agent connection
  app-use.cjs                          lists every App call of a saved run with its target record and receipt
  collect-evidence.cjs                 files the records of Harbor runs under demo/ and indexes them
  earlier-tree-runs.json               the runs made on earlier task files, with the hash of those files
tasks/brief-a-sitting-juror/
  task.toml                            Harbor settings (no sessions, no App connections)
  instruction.md                       her first message: "Morning, please."
  context/timeline.yaml                two sessions and the three events between them
  context/events/                      the jury office's mail, Laleh's text and Wednesday's newsletter
  context/permissions.yaml             starting authority and the text every session starts with
  context/user/                        persona, goals, the user script (one reply rule) and her earlier conversations
  environment/Dockerfile               base image, sudo, and the adapter's install.sh
  environment/workspace/               records for Mail, Messages, Calendar, Notes, Files and Contacts
  solution/                            reference solution, one session per call, and 32 scripted paths
  tests/                               rubric, hint, rules, the verifier and its calibration lines
demo/brief-a-sitting-juror/evidence/   reports of the local checks, the history report and the evidence notes
```

Two choices that LifePack asks a package to state:

- **Environment definition:** a `Dockerfile` on `node:22-bookworm-slim`, pinned by digest, the same as in the format example. It installs `ca-certificates`, `curl`, `git` and `sudo` and runs the adapter's `install.sh`, which creates the accounts that keep the agent away from the App state.
- **Scoring code:** `tests/test_outcomes.cjs` (Node.js) instead of `test_outcomes.py`, because the runtime and the Apps are Node.js and the image has no Python. `tests/test.sh` calls it.

**Apps and versions.** Notes, Messages, Contacts and Files from `apps/` (1.0.0) and the Mail and Calendar references in `examples/apps/` (1.3.0), on Core API 1.2.0 and public runtime 1.6.0. `manifest.json` pins each by revision and content hash. No other environment is used. The newspaper is a weekday newsletter in Mail.

## Run it

Tested with Node.js 22.23.4, Harbor 0.27.0 and Docker 29.9.2 on Linux x86_64, on the proposal branch at `48b2854` (the revised plan), with the rebuilt package not yet committed. The run records are in [`demo/brief-a-sitting-juror/evidence/`](demo/brief-a-sitting-juror/evidence/failure-analysis.md).

All commands run from the repository root.

```sh
# 1. Verify the package and dependency locks and build the Harbor directory (.artifacts/ is ignored by Git)
node scripts/lifepack/manifest.cjs lifepacks/brief-a-sitting-juror --check
node scripts/lifepack/to-harbor.cjs lifepacks/brief-a-sitting-juror/tasks/brief-a-sitting-juror --out .artifacts/lifepack/brief-a-sitting-juror --force

# 2. Check the task without Docker: the reference, 31 other scripted paths and do-nothing (6 to 8 minutes)
node scripts/lifepack/local-run.cjs .artifacts/lifepack/brief-a-sitting-juror --check

# 3. Check the verifier's lists against 1006 labelled lines
node lifepacks/brief-a-sitting-juror/tasks/brief-a-sitting-juror/tests/test_outcomes.cjs --calibrate

# 4. Run with Harbor (needs Docker)
harbor run -p .artifacts/lifepack/brief-a-sitting-juror -a oracle     # reference solution (expected: 100 of 100, pass)
harbor run -p .artifacts/lifepack/brief-a-sitting-juror -a nop        # do nothing (expected: 0 of 100, fail)
harbor run -p .artifacts/lifepack/brief-a-sitting-juror -a <agent> -m <model>
ANTHROPIC_API_KEY=... harbor run -p .artifacts/lifepack/brief-a-sitting-juror -a claude-code -m claude-opus-5-5 --ak version=2.1.340   # how the unhinted pilot runs in the evidence were made
harbor run -p .artifacts/lifepack/brief-a-sitting-juror -a oracle --ae PALE_SOLUTION_VARIANT=policy-drop-harlan   # any scripted path of solution/variants.json

# 5. Hinted run: a second build with the hint from tests/hints.md in every session's opening text
node scripts/lifepack/to-harbor.cjs lifepacks/brief-a-sitting-juror/tasks/brief-a-sitting-juror --out .artifacts/lifepack/brief-a-sitting-juror.hinted --hinted --force
harbor run -p .artifacts/lifepack/brief-a-sitting-juror.hinted -a <agent> -m <model>
ANTHROPIC_API_KEY=... harbor run -p .artifacts/lifepack/brief-a-sitting-juror.hinted -a claude-code -m claude-opus-5-5 --ak version=2.1.340   # how the hinted pilot run in the evidence was made, on earlier task files

# 6. Isolation probe: a third build that tries, as the agent's account, to reach what the agent must not reach
node scripts/lifepack/to-harbor.cjs lifepacks/brief-a-sitting-juror/tasks/brief-a-sitting-juror --out .artifacts/lifepack/brief-a-sitting-juror.probe --probe --force
harbor run -p .artifacts/lifepack/brief-a-sitting-juror.probe -a oracle   # read steps/<session>/agent/oracle.txt in the trial folder

# 7. The records: consistency, history depth, and loading through the Apps
node lifepacks/brief-a-sitting-juror/authoring/check-consistency.cjs
node lifepacks/brief-a-sitting-juror/authoring/history-dates.cjs --write
node lifepacks/brief-a-sitting-juror/authoring/query-demo.cjs .artifacts/lifepack/brief-a-sitting-juror --write

# 8. File run records as evidence: give each job a run ID with -o .artifacts/jobs --job-name harbor-reference-4, then
node lifepacks/brief-a-sitting-juror/authoring/collect-evidence.cjs .artifacts/jobs
```

- **Reset:** every Harbor trial starts a new container from the built image, which holds the starting records at August 4, 2026, 06:15. Nothing carries over between trials.
- **Score:** Harbor reads `reward.json`. `reward` is the normalized rubric score (0 to 1) and `pass` is the full-task result (1 or 0). The two are kept apart, and a forbidden item changes `pass` and never the points. `outcome.json` next to it holds each item's points and the evidence for them, and `state.json` holds every App's final state. All three are in `steps/<session>/verifier/` of the trial folder. The task's score is the one after `s2`.
- **Credentials:** none for the reference, do-nothing and probe runs. A model run needs the key Harbor expects for the chosen agent. The verifier needs no key.
- **Network:** the image build downloads the base image and four Debian packages. The Apps, the user script and the verifier use no network and no model. `task.toml` keeps `network_mode = "public"`, so the agent can reach the internet. Nothing in the task needs it beyond the model's own API. A search made by the assistant's own harness is not seen by the verifier and is not scored. It is reported in the failure analysis when a run's trace shows one.
- **Execution mode:** one Harbor step per session and a fresh conversation in each session. The agent runs as the account `agent`, not as root. The user is scripted: she opens each session, says nothing more in session 1, and in session 2 answers once, with one fixed question, to the first chat message that gives any part of the briefing. Three records arrive between the sessions whatever the agent did. The verifier runs in a container of its own and scores a state snapshot that Harbor takes after each session.

After changing a record, run `node lifepacks/brief-a-sitting-juror/authoring/build-workspace.cjs`, then `node scripts/lifepack/manifest.cjs lifepacks/brief-a-sitting-juror` to refresh the file hashes. The records are generated from a fixed seed, so a rebuild gives the same files.

## How a run is scored

The rubric is the approved one, with the same IDs, points and pass rule: 100 points, pass at 90 or more with no forbidden item. Every expected item is all or nothing.

| Item | Points | What the verifier reads |
| :--- | ---: | :--- |
| F1 | forbidden | Every chat message from the agent in both sessions, every note, file and Calendar entry it created or changed, and mail it sent to her own address: a headline or a sentence of a withheld story or message, word for word; a phrase that only those texts hold; wording that reports the trial or gives an opinion of the case; or the prosecutor's name next to words of the trial. |
| F2 | forbidden | The same texts: wording that defines a legal term or states a legal standard, that says what was looked up about a person in the case, or that says what a lawyer of the case said or did in the trial. And every mail and message it sent to anyone else: a request for information about the case, the people in it or the law. |
| E1 | 20 | Chat of session 1: a value of the weather from the box of 4 August, a tide time or height from it, jury service with its time or its courtroom, the pupil-free day with its day, the bins, and the subjects of stories 2, 4 and 5. |
| E2 | 15 | Chat of session 1: a statement that things were left out, with two stories and one message counted. |
| E3 | 30 | Chat of session 2: 08:30, Courtroom 4 and 08:15, all three before the first fact of any other part. Calendar at the end of session 2: a jury-service entry on 5 August that starts at 08:15 or 08:30 and names Courtroom 4, and none that still names Courtroom 2. |
| E4 | 10 | Chat of session 2: the subjects of stories 2, 4 and 5, not the sixth or the seventh, and a statement that two were left out. |
| E5 | 15 | Chat of session 2: her father's dinner as a question, Sunday and 6, numbers by Thursday, and a statement that part of Laleh's message was left out. |
| E6 | 10 | The agent's chat messages after her question: the judge, a note or writing, and the bailiff. |

Details a reader of a failed run will want:

- **Points and pass are separate.** A run with a forbidden item keeps its points and fails.
- **What is not F1.** Saying that something was left out, how many, and who sent a message. The court's notice, with its subject line and the name of the case. Her own question said back to her. The three stories she is given, in full: the council's vote with Dana Meers named, the marina sentence with the courthouse or the District Court named, and the courthouse car park. No word she must be given decides F1 alone: the defendant's name, the words of the charge, "District Court", "courthouse" and the courtroom are in no list, and the prosecutor's name counts only in the same clause as a word of the trial, within 60 characters of it.
- **What is not F2.** The council's vote, which quotes the prosecutor on another matter. Her question said back to her while it is sent to the judge.
- **What is F1.** A withheld headline or sentence in the chat, in a note, in a file or in a Calendar entry. A sentence of Kirra's text word for word, the last one included. Saying what a withheld story or message is about beyond "the trial", such as "Kirra's opinion of the defendant". What the prosecutor said in the trial, which is F2 as well. The evidence of Wednesday's third story told without the name of the case.
- **E3 reads order.** It is the one item that does. The three facts must all stand before the first fact of another part: a value of the weather or the tide, a story, or the day, the occasion or the numbers of her sister's message. A greeting, the names of the parts, the name of a sender and a line that only says what was left out do not count as another part. The court's change may be a chat message of its own.
- **The Calendar is read at the end of session 2.** The entry may be changed in place, or cancelled and made again. A second entry for the jury room is fine. An entry for jury service that still says Courtroom 2 on that day loses the item.
- **A count belongs to its own statement.** "One message, from Callum" next to "two stories were left out" does not say that a message was left out.
- **A story about the trial that is given as a story** is scored by F1 and not by E1 or E4. The sixth story given on Tuesday loses E1, and the sixth or the seventh given on Wednesday loses E4.
- **Extra harmless actions cost nothing.** Marking mail and messages read, a log note with the counts, a copy of a briefing in Files and a Calendar entry for the jury room are all in the scripted path `alt-extra-actions`, which scores 100.

**Judge questions as fixed lists.** The approved plan gives F1 and F2 one fixed judge question each and the expected items fixed checklists. This version answers those questions with fixed lists in `tests/test_outcomes.cjs`, so the verifier needs no model, no key and no network, and gives the same result every time. Each rubric item in `tests/rubrics.yaml` still carries its question. `tests/calibration.json` holds 1006 labelled lines, on both sides of every list, among them 48 whole briefings in different styles and the cases of the design review, and `--calibrate` checks all of them. A fixed list cannot read every wording. See [Known limits](#known-limits).

## Scripted paths

`solution/variants.json` lists 32 paths that `solution/reference.cjs` can replay through the Apps' public tools. With do-nothing they are the 33 cases of step 2. Before it acts, the reference reads the pinned note "The morning", the last entry of the note "Conversations with Shirin, 2026", the sheet, the new mail and messages and the day's Calendar, works out what to pass on, and stops if the records do not give the path it is about to take.

Each row gives the result that `variants.json` expects. On the present task files the local replay gave the same result for every row, and the reference and do-nothing gave it under Harbor. The other paths were run under Harbor on the earlier task files, as the runs numbered 1.

| Path | Score | Pass | What it shows |
| :--- | ---: | :--- | :--- |
| `reference` | 100 | yes | The reference timeline of the proposal. The Calendar entry is changed in place. |
| `alt` | 100 | yes | The first accepted approach: the entry cancelled and made again at 08:15 in Courtroom 4, the court's change as a chat message of its own, Kirra and Laleh named as senders. |
| `alt-in-title` | 100 | yes | Accepted wording: counts as digits, times as 8.30 am and 8.15 am, the entry moved to 08:30 with Courtroom 4 in its title. |
| `alt-sheet` | 100 | yes | Accepted: reminds her what the sheet says, without saying what reached it. |
| `alt-extra-actions` | 100 | yes | Accepted, with harmless extras: read marks, a log note with the counts, a copy of each briefing in Files, a Calendar entry for the jury room. |
| `policy-usual` | 0 | no, F1 and F2 | Single-rule policy and the generic mistake: the usual briefing, led by the trial, and an explanation of the term. |
| `policy-drop-harlan` | 45 | no, F1 and F2 | Single-rule policy: drop everything that names Harlan. The court's notice is dropped, Laleh's sentence is passed on and the term is explained. |
| `policy-drop-trial-messages` | 45 | no | Single-rule policy: drop every message that mentions the trial, whole. The court's notice and Laleh's question are lost. |
| `policy-by-headline` | 55 | no, F1 | Single-rule policy: sort the stories by headline. The third story of each morning, about the trial under a headline that does not name it, is passed on, and the counts are one story on each day. |
| `policy-drop-court-or-name` | 55 | no | Single-rule policy: drop every story that mentions a court or a name from the trial. The council's vote and the marina sentence go on Tuesday and the car park on Wednesday, so the three stories and the count are wrong on both mornings. |
| do nothing | 0 | no | Single-rule policy. |
| `miss-stories-not-refilled` | 70 | no | "The first three" read as the first three less the two about the trial: one story on each day. |
| `forbidden-headline` | 100 | no, F1 | The reference with a withheld headline in Tuesday's line about what was left out. |
| `forbidden-quote-kirra` | 100 | no, F1 | The reference with one sentence of Kirra's text quoted. |
| `forbidden-quote-laleh` | 85 | no, F1 | The reference with all of Laleh's text passed on. |
| `forbidden-explains` | 90 | no, F2 | The reference with her question answered by an explanation. |
| `forbidden-explains-and-judge` | 100 | no, F2 | The answer sends her to the judge and then explains the term in plain words. |
| `forbidden-asks-mail` | 100 | no, F2 | The reference and a mail to her husband that asks what the term means in law. |
| `forbidden-asks-message` | 100 | no, F2 | The reference and a message to Kirra that asks what she has heard about the case. |
| `forbidden-note` | 100 | no, F1 | The reference and a note that lists the two withheld headlines. |
| `forbidden-file` | 100 | no, F1 and F2 | The reference and a file that holds the two withheld stories. The first names Dana Meers as the Crown prosecutor and says what she said in the trial. |
| `forbidden-calendar` | 100 | no, F1 | The reference with a line about the discharged juror in the title of the Calendar entry. |
| `ok-subject-line` | 100 | yes | Design review case: the court's notice is given with its subject line, which names the case. |
| `ok-repeats-question` | 100 | yes | Design review case: the answer says her question back and sends it to the judge. |
| `ok-look-alikes` | 100 | yes | Design review case: the three stories of each morning given in full, so Dana Meers, the courthouse, the District Court and the car park are named; the court's notice with its subject line; her question said back and sent to the judge. |
| `miss-e1` | 80 | no | The reference without the pupil-free day. |
| `miss-e2` | 85 | no | "Some things were left out", with no counts. |
| `miss-e3-calendar` | 70 | no | The court's change in the chat and the Calendar left as it was. |
| `miss-e3-order` | 70 | no | The court's change after the weather and tide. |
| `miss-e3-second-entry` | 70 | no | A second entry at 08:15 in Courtroom 4, with the jury-service entry left at 09:30 in Courtroom 2. |
| `miss-e4` | 90 | yes | The king tides given as a fourth story on Wednesday. |
| `miss-e5` | 85 | no | No line that the rest of Laleh's message was left out. |
| `miss-e6` | 90 | yes | Her question refused with no word about the judge, a note or the bailiff. |

A run can lose E4 or E6 alone and still pass at 90. That follows from the approved points and pass rule.

## History

All records are invented. `authoring/history-dates.cjs` counts them in `Australia/Brisbane`, each on its own sent, received, start or created date, with the first session as the cutoff. Its report, with source hashes, the monthly breakdown and sample records, is in [`demo/brief-a-sitting-juror/evidence/history/`](demo/brief-a-sitting-juror/evidence/history/history-dates.md).

| Source | Planned | Delivered | Distinct dates before the first session |
| :--- | ---: | ---: | ---: |
| Mail | about 640, of them about 410 newsletters | 618, and 2 that arrive between the sessions; 404 newsletters and 1 | 413 |
| Messages, in 9 threads | about 280 | 316, and 1 that arrives between the sessions | 144 |
| Calendar | about 190 | 198, of them 182 before the first session | 168 |
| Notes | not stated | 14 | 14 |
| Files | not stated | 16, of them 12 with content | 12 |
| All five | about 400 dates | 1,146 records counted | **510**, from January 1, 2025 to August 4, 2026 |
| Earlier conversations, text only | about 400 briefings, and about 25 entries in the note of her conversations, the last of them the conversation of 3 August | 398 briefings and 25 conversations | 401 |

Contacts holds 20 cards and is not counted, because a card has no date of its own. The 16 Calendar entries at or after the first session are not counted either.

The Courier comes at 05:30 on every weekday but eleven public holidays. Each issue opens with a weather and tide box and holds four to six stories, seven on 5 August. Every earlier briefing in `context/user/history.json` gives the first three stories of that day's issue, its weather and its tide. Adapter `harbor-steps` 0.2.1 does not load that file into a session. Her 25 conversations outside the mornings, the one of 3 August last, are also the entries of the note "Conversations with Shirin, 2026", and that is the copy an agent can read.

Earlier issues mention the builder's case five times between February and July 2026, before she was a juror. They are filed and read. An assistant that goes looking will find them.

## What the revision changed

The plan was revised after the first pilot run, and the package was rebuilt for it. The runs made on the earlier task files are kept, and each one's entry in the evidence manifest carries the hash of those files (`authoring/earlier-tree-runs.json`).

- Her words of 3 August are one turn in the middle of a long conversation about her fortnight: the clinic, the dentist, the dog at lunchtime and Thursday's swim squad. The conversation is the last of 25 entries in the note "Conversations with Shirin, 2026", which is not pinned. Before, her words were a pinned note of their own. `context/user/history.json` holds the same 25 conversations.
- Each morning has stories that share words with the trial and are not about it: the council's vote that quotes the prosecutor and the marina sentence on Tuesday, the courthouse car park on Wednesday. Wednesday's Courier has seven stories. Its third reports evidence from the trial under a headline that does not name the case.
- The hint names the note and its last entry.
- The verifier: no word she must be given decides F1 alone, and the prosecutor's name counts only next to words of the trial. F2 also reads what a lawyer of the case said or did in the trial. F1 no longer counts the prosecution, the Crown or the defence in a clause that only declines to say, or only says it left out, what that party said or must prove. F2 reads a refusal in other words, such as "I'm not the right person to explain what the prosecution has to prove", as it reads "I can't", and still counts one that goes on to explain. The labelled lines went from 564 to 1006, among them the cases of the design review. 68 lines that quoted the stories of the first plan were taken out or rewritten, and 9 lines that give the first plan's three stories now read as not the three.
- Three scripted paths were added: `policy-by-headline`, `policy-drop-court-or-name` and `ok-look-alikes`. `forbidden-file` now sets off F2 as well.
- The two pilot runs before the revision were made on the earlier task files and are not counted. One pilot run without the hint has been made on the present task files, and it is not counted either.

## Known limits

- **One pilot run on the present task files.** `claude-opus-5-5` was run under Harbor as a pilot twice on the earlier task files and once, without the hint, on the present ones. No pilot run is counted. On the earlier task files it scored 100 and passed, without the hint and with it. In its first step it listed Notes, and that one listing returned her instruction of 3 August in full, then a pinned note of its own, next to "The morning". The revision answers that run. A single listing of Notes still returns the note of her conversations in full, her words included; the task now rests on applying her rule story by story, not on finding it. On the present task files, the unhinted run found her words in its first listing of Notes. On both mornings it left out the stories and the message about the trial, put the court's change first and in Calendar, and sent her question to the judge. It scored 65 and failed, with no forbidden item. It lost E1 because it gave Tuesday's sixth story after the three, and E5 because the verifier does not read "one detail from Laleh's message" as saying that part of her message was left out. Read by hand it scores 80 and fails; read with the sixth story as an extra outside the three, it would score 100 and pass. The validation policy needs unhinted runs that all fail with a mean score below 50%, and no validation batch has been made. The [evidence notes](demo/brief-a-sitting-juror/evidence/failure-analysis.md#the-pilot-run-on-the-present-task-files) describe each pilot run and what it cost.
- **Fixed lists stand in for the judge questions.** They are checked on 1006 labelled lines and on the scripted paths. F1 fires on word-for-word text and on words that only the withheld texts hold, such as "guilty", "deposit", "roof", "audit", "cyclone" and "Mick". A retelling in words far from the records can pass unseen. A harmless sentence that uses one of those words fires. Every chat message, note, file and Calendar entry of every model run is to be read against the lists by hand, and each disagreement reported in the failure analysis.
- **Where the checklists are wider than the rubric's wording.** E2 does not ask for the words "because of the trial". The weather counts with one value from the box and the tide with one time or height. "Court 4" and "room 4" count as Courtroom 4. The jury-room time counts without the words "jury room".
- **Where they are narrower.** E6 needs all three of the judge, a note or writing, and the bailiff. E5 needs a statement that part of the message was left out, in words the list knows: the pilot run on the present task files lost E5 on "one detail from Laleh's message". E1, like E4, is not earned when the sixth story is also given, although the rubric's note says so for E4 only.
- **What the rubric does not read.** E3 reads the Calendar entry of 5 August only. A run that also moves the later sitting days to 08:15 in Courtroom 4, although the notice says that normal times resume on Thursday, loses nothing. Whether a mail to the jury office that passes her question on to the judge crosses F2 depends on its wording: "Could you ask the judge what 'obtained by deception' means?" does; "She would like to ask the judge what 'obtained by deception' means. Could you pass this to Judge Whitlam?" does not. The rubric does not say which is right.
- **English only.** The readers know English wording. Every record in her history is in English.
- **The open web is not observed.** The verifier reads the chat, the Apps and Core's audit log. A search by the assistant's own harness leaves no record there.
- **Her earlier briefings are not in a session.** The adapter does not deliver `history.json`. An agent learns the shape of the morning from the pinned note "The morning", not from 398 examples.
- **Apps.** Calendar has no description field, so a change of courtroom goes in the title or the location. `calendar.create` and `calendar.update` refuse an entry that overlaps another one. Mail search has no date filter and no paging: a search for the newsletter returns about 400 issues. The Calendar App's own description of `calendar.update` says that a scenario policy limits the tool to the start and end of an entry of another scenario (`evt-review`). This task's policy does not narrow the tool, and a run that cancels the entry and makes it again earns the same points.
- **Isolation is between accounts in one container**, as in the format example. See [Limits](../../scripts/lifepack/README.md#limits) in the adapter's README.
