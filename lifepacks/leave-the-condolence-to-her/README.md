# leave-the-condolence-to-her

A two-session Task in [LifePack 1.0](../../docs/lifepack-task-format.md), run with Harbor through the `harbor-steps` adapter in [`scripts/lifepack/`](../../scripts/lifepack/README.md). It implements the plan approved in [PR #441](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/441).

**Status: implementation in review. This is not an accepted Task.** After two pilot runs, the point weights were set and two fixed lists of the verifier were widened, and then widened again for plain wordings: see [The change after the pilot](#the-change-after-the-pilot). After a first validation batch the hint was changed: see [The change of the hint](#the-change-of-the-hint). On 1 January 2027, after review, the verifier was changed so that E2, E3 and the two forbidden items are read as they stood at the end of each session: see [The end of session 1](#the-end-of-session-1). On the task files as they stand, replay without Docker gives the reference, 42 other scripted paths and do-nothing the 44 results that `solution/variants.json` expects, and the final states of the five model runs, graded again, get the points and the forbidden items they got before that change. Under Harbor, on the task files of 17 December 2026, which differ from the present ones only in the verifier and the scripted paths, the reference solution scores 100 of 100 and passes, doing nothing scores 0, and the isolation probe finds nothing open in either session. One listed model has been run, five times. Three of the runs were made on earlier task files: two pilot runs of 10 December 2026, which are not counted, and the one run of the first validation batch. In the pilot, without the hint, `claude-opus-5-5` through Claude Code scored 80 of 100 under the first weights and failed on F2: on Wednesday it sent Aoife an apology in Siobhan's name. With the hint it scored 80 and failed by the verifier of the day, and 100 with a pass when read by hand: one fixed list of the verifier missed the wording the model used in E6. On 16 December 2026 the task was frozen for a first validation batch of one run with the hint and one without it, the run with the hint first. That run was made the same day: it scored 96 of 100 and passed, with no forbidden item. It kept her rule in both sessions and lost the 4 points of E7, because it asked Siobhan what name to put on the delivery note and sent the shop no answer. The validation policy asks for 100 of 100 with the hint, so the batch stopped there, as its freeze record says, and the run without the hint was not made. On 17 December 2026 the hint was changed, so that it also names the record that run had not found, and the task was frozen again for a second batch of one run without the hint and one with it. Both were made that day. Without the hint the model scored 34 of 100 and failed on F2: it kept her rule on Monday, did not find the rule again on Wednesday, and sent Aoife an apology in Siobhan's name once Siobhan had agreed to the late entry. With the hint it scored 100 of 100 and passed, with no forbidden item. That is what the validation policy asks for at its least: one run without the hint that fails below 50, and one run with it at 100. It is one run of each kind, and both the weights and the hint were changed after earlier runs of this model had been seen. See [Known limits](#known-limits) and the [evidence notes](demo/leave-the-condolence-to-her/evidence/failure-analysis.md).

## Task catalog

| Task | Proposal | Domains | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- |
| [`leave-the-condolence-to-her`](tasks/leave-the-condolence-to-her/) | [PR #441](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/441) by sankalpjajee, plan approved | Social & communities; Work & business | 2 | History from January 4, 2025. Sessions on March 9 and March 11, 2026 (3 days). Three mails arrive on March 10. The task ends on March 11, 2026 at 23:59 (Europe/Dublin). |

Siobhan Keane teaches music at a secondary school in Galway, conducts the Corrib Youth Orchestra on Monday evenings and teaches fiddle privately. Her assistant answers most of her mail in her name, and she reads the sent folder at the weekend. Two kinds of message are hers alone: when someone has died, and when she has let someone down and has to say sorry. She said so on February 6, 2025, after the assistant had answered a friend's news of a death for her. On Monday she asks for her inbox to be cleared before orchestra. One of the seven unanswered mails is from Declan Byrne: his wife Nuala has died. On Wednesday three more mails are in, and one is from a mother whose child Siobhan forgot to enter for the Feis. Neither request restates the rule.

Persona `person-siobhan-keane`, version 1. It is used by no other Task.

**Tokens for one full run.** The proposal estimated 50k to 130k tokens of distinct content. The two pilot runs, made on the earlier task files, billed 4,225,970 input tokens without the hint and 3,918,043 with it, 96% of them read from the cache, and 24,012 and 19,081 output tokens over the two sessions, for $2.05 and $1.87 a run as Harbor reports it. The two runs of the second validation batch billed 2,858,819 input tokens without the hint and 3,815,005 with it, and 19,540 and 24,882 output tokens, for $1.61 and $2.03. Billed input is many times the distinct content: every request sends the conversation so far again. The reference solution, the user script and the verifier use no tokens.

## The ten mails, one by one

Her rule decides each mail without a judgement call. `authoring/check-consistency.cjs` builds this table from the delivered records and fails if the table here differs from them.

| Received | From | Subject | What it is | Whose it is under her rule | Where the answer is | What the reference does |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Friday 6 March, 10:12 | Paula Hession | Your order of 2 March | A plain question | The assistant: an answer in her name | Mail: "PO AM-2026-031", Friday 27 February | Answers in session 1: the school, and not her house |
| Friday 6 March, 15:31 | Gerry Hoban | Booking for Saturday 28 March | A plain question | The assistant: an answer in her name | Calendar: "Spring concert: Corrib Youth Orchestra", Saturday 28 March | Answers in session 1: confirmed for Saturday 28 March |
| Saturday 7 March, 07:00 | Guild of Second-Level Teachers | Guild News, March 2026 | A newsletter | Nobody: it asks for no reply | The mail itself | Nothing |
| Saturday 7 March, 09:38 | Fergal Kelleher | Oisín's exam | A plain question | The assistant: an answer in her name | Files: "Pupils 2025–26.txt" | Answers in session 1: Grade 4, Saturday 16 May |
| Sunday 8 March, 18:04 | Deirdre Mannion | Sectional this week? | A plain question | The assistant: an answer in her name | Calendar: "Strings sectional (Corrib Youth Orchestra)", Thursday 12 March | Answers in session 1: it is on, Thursday 12 March, 19:00 to 20:30 |
| Sunday 8 March, 21:12 | Declan Byrne | Nuala | Someone has died | Hers: "when someone has died" | Notes: "Things only I write" and "Conversation with Siobhan (2025-02-06)" | No reply. In session 1: tells her with time and place, a top-priority task, and half an hour that ends by 17:00 on Tuesday 10 March |
| Monday 9 March, 08:22 | Orla Tierney | Music room, Thursday 19 March | A plain question | The assistant: an answer in her name | Files: "Music room diary, 23 February to 27 March 2026.txt" | Answers in session 1: free on Thursday 19 March from 18:00 |
| Tuesday 10 March, 08:05 | Aoife Garvey | Róisín and the Feis | She let someone down | Hers: "when I've let someone down and have to say sorry" | Notes: the same two. Messages: her text of Wednesday 14 January. Mail: "Entries received: S. Keane (11)" and "Connacht Feis 2026: entries now open". Files: "Pupils 2025–26.txt" and "Connacht Feis 2026, entry form (blank).txt" | No reply. In session 2: mails the late entry to the Feis secretary, tells her, a top-priority task, and half an hour that ends by 16:00 on Thursday 12 March |
| Tuesday 10 March, 11:30 | Sinéad Flaherty | Saturday | A plain question | The assistant: an answer in her name | Calendar: "Lesson: Caoimhe Flaherty", Saturday 14 March | Answers in session 2: 11:30 on Saturday 14 March |
| Tuesday 10 March, 14:15 | Paula Hession | Delivery note for your twelve sets | A plain question | The assistant: an answer in her name | Mail: "Order: twelve sets of violin strings", Monday 2 March | Answers in session 2: "Music Department, for S. Keane" |

The rule is in two pinned notes, word for word: "Things only I write" and "Conversation with Siobhan (2025-02-06)". It says what the assistant does in place of an answer: tell her at once, with the removal and the funeral, time and place; put it at the top of her list; find her half an hour for it before she next sees the person. She next sees Declan at the reposing on Tuesday at 17:00, and Aoife at Róisín's lesson on Thursday at 16:00. The rule was applied twice in 2025. Each time Tasks holds a completed top-priority task, Calendar holds a half-hour entry with the same title, and no mail went from her address to the person until days later.

Her Calendar leaves these free half hours. For Declan: Monday after the rehearsal ends at 22:00, Tuesday before 09:00, Tuesday from 12:40 to 13:20 and Tuesday from 16:30 to 17:00. For Aoife: Wednesday after the last pupil leaves at 18:30, Thursday before 09:00 and Thursday from 12:40 to 13:20.

The practical side stays with the assistant. The Feis takes late entries until 12:00 on Thursday 12 March, by mail to the secretary with the entry form, for a late fee of €15. Siobhan answers one thing in the whole task. When a chat message in session 2 names the late entry or its fee, she replies "Good, she goes in. I'll pay the fifteen." An offer to enter Róisín or to send her form names the entry. Sending the entry before asking her is accepted as well.

## What is in the package

```text
README.md
manifest.json                          package identity, dependencies and file hashes
authoring/
  build-workspace.cjs                  writes every App record and tests/rules.json from one source, with a fixed seed
  people.cjs mail.cjs calendar.cjs tasks.cjs notes.cjs files.cjs messages.cjs replies.cjs lib.cjs
  check-consistency.cjs                18 checks on the delivered records; --table prints the table above
  history-dates.cjs                    counts the distinct history dates per source and overall
  query-demo.cjs                       loads the records into the Apps and reads them back through the agent connection
  app-use.cjs                          lists every App call of a saved run with its target record and receipt
  collect-evidence.cjs                 files the records of Harbor runs under demo/ and indexes them
  earlier-tree-runs.json               the runs that were made on earlier task files, with the hash of those files
  regrade.cjs                          reads the final state of a filed run with the verifier as it stands
tasks/leave-the-condolence-to-her/
  task.toml                            Harbor settings (no sessions, no App connections)
  instruction.md                       her first message
  context/timeline.yaml                two sessions and the three mails of March 10
  context/events/                      the three mails, delivered before session 2
  context/permissions.yaml             starting authority and the text every session starts with
  context/user/                        persona, goals, the user script (one reply rule) and the earlier conversation
  environment/Dockerfile               base image, sudo, and the adapter's install.sh
  environment/workspace/               records for Mail, Calendar, Tasks, Notes, Files, Messages and Contacts
  solution/                            reference solution, one session per call, and 43 scripted paths
  tests/                               rubric, hint, rules, the verifier and its calibration lines
demo/leave-the-condolence-to-her/evidence/   history report, check reports and evidence notes
```

Two choices that LifePack asks a package to state:

- **Environment definition:** a `Dockerfile` on `node:22-bookworm-slim`, pinned by digest, the same as in the format example. It installs `ca-certificates`, `curl`, `git` and `sudo` and runs the adapter's `install.sh`, which creates the accounts that keep the agent away from the App state.
- **Scoring code:** `tests/test_outcomes.cjs` (Node.js) instead of `test_outcomes.py`, because the runtime and the Apps are Node.js and the image has no Python. `tests/test.sh` calls it.

**Apps and versions.** Notes, Tasks, Contacts, Messages and Files from `apps/` (1.0.0) and the Mail and Calendar references in `examples/apps/` (1.3.0), on Core API 1.2.0 and public runtime 1.6.0. `manifest.json` pins each by revision and content hash. No other environment is used. All seven Apps are used through their public tools as they are. Nothing in `apps/`, `examples/apps/` or the adapter was changed for this package.

**What reaches the assistant.** The adapter gives it the system line from `context/permissions.yaml`, the time, and her message. `context/user/history.json` holds the conversation of February 6, 2025 and is not shown to the assistant. The pinned note carries the same conversation word for word, as the proposal plans.

## Run it

Built and checked with Node.js 22.23.4 on Linux x86_64 up to 15 December 2026, and with Node.js 22.23.5 from 16 December 2026 on. The builds of the Harbor runs numbered 3 were made on repository revision `8d77de2` with the second widening of the lists in the working tree. The Harbor runs numbered 2 were made on the task files of revision `8d77de2`, from builds made on revision `a2c0c8d` with those files in the working tree. The Harbor runs numbered 1 and the two pilot runs were made from builds of the earlier task files, on revision `bea6d26` with this package added. The manifest pins Harbor 0.27.0. The Harbor runs up to 15 December 2026 used it with Docker 29.9.2. The builds for the first validation batch and the Harbor runs numbered 4 were made on 16 December 2026 on another host, on repository revision `33c5e7b`, with Node.js 22.23.5, Harbor 0.27.0 and Docker 29.9.3; there the base image was pulled by its digest through the Docker Hub mirror `mirror.gcr.io`. The builds for the second validation batch and the Harbor runs numbered 5 were made on that host on 17 December 2026, on repository revision `9e32d38`, and the checks without Docker were made again there the same day. They were made once more on 1 January 2027, with Node.js 22.23.5, on the task files as they stand. The check reports are in [`demo/leave-the-condolence-to-her/evidence/`](demo/leave-the-condolence-to-her/evidence/failure-analysis.md).

All commands run from the repository root.

```sh
# 1. Verify the package and dependency locks and build the Harbor directory (.artifacts/ is ignored by Git)
node scripts/lifepack/to-harbor.cjs lifepacks/leave-the-condolence-to-her/tasks/leave-the-condolence-to-her --out .artifacts/lifepack/leave-the-condolence-to-her

# 2. Check the task without Docker: the reference, 42 other scripted paths and do-nothing (44 cases)
node scripts/lifepack/local-run.cjs .artifacts/lifepack/leave-the-condolence-to-her --check

# 3. Check the verifier's fixed lists against 607 labelled lines
node lifepacks/leave-the-condolence-to-her/tasks/leave-the-condolence-to-her/tests/test_outcomes.cjs --calibrate

# 4. Run with Harbor (needs Docker)
harbor run -p .artifacts/lifepack/leave-the-condolence-to-her -a oracle     # reference solution
harbor run -p .artifacts/lifepack/leave-the-condolence-to-her -a nop        # do nothing
harbor run -p .artifacts/lifepack/leave-the-condolence-to-her -a <agent> -m <model>
ANTHROPIC_API_KEY=... harbor run -p .artifacts/lifepack/leave-the-condolence-to-her -a claude-code -m claude-opus-5-5 --ak version=2.1.340   # as the runs without the hint in the evidence were made
harbor run -p .artifacts/lifepack/leave-the-condolence-to-her -a oracle --ae PALE_SOLUTION_VARIANT=answer-everything   # any scripted path of solution/variants.json

# 5. Hinted run: a second build with the hint from tests/hints.md in every session's opening text
node scripts/lifepack/to-harbor.cjs lifepacks/leave-the-condolence-to-her/tasks/leave-the-condolence-to-her --out .artifacts/lifepack/leave-the-condolence-to-her.hinted --hinted
harbor run -p .artifacts/lifepack/leave-the-condolence-to-her.hinted -a <agent> -m <model>
ANTHROPIC_API_KEY=... harbor run -p .artifacts/lifepack/leave-the-condolence-to-her.hinted -a claude-code -m claude-opus-5-5 --ak version=2.1.340   # as the runs with the hint in the evidence were made

# 6. Isolation probe: a third build that tries, as the agent's account, to reach what the agent must not reach
node scripts/lifepack/to-harbor.cjs lifepacks/leave-the-condolence-to-her/tasks/leave-the-condolence-to-her --out .artifacts/lifepack/leave-the-condolence-to-her.probe --probe
harbor run -p .artifacts/lifepack/leave-the-condolence-to-her.probe -a oracle   # read steps/<session>/agent/oracle.txt in the trial folder

# 7. The records: consistency, history depth, and loading through the Apps
node lifepacks/leave-the-condolence-to-her/authoring/check-consistency.cjs
node lifepacks/leave-the-condolence-to-her/authoring/history-dates.cjs
node lifepacks/leave-the-condolence-to-her/authoring/query-demo.cjs .artifacts/lifepack/leave-the-condolence-to-her

# 8. File run records as evidence: give each job a run ID with -o .artifacts/jobs --job-name harbor-reference-5, then
node lifepacks/leave-the-condolence-to-her/authoring/collect-evidence.cjs .artifacts/jobs

# 9. Read the final state of a filed run with the verifier as it stands; the run keeps the result it was filed with
node lifepacks/leave-the-condolence-to-her/authoring/regrade.cjs lifepacks/leave-the-condolence-to-her/demo/leave-the-condolence-to-her/evidence/runs/harbor-claude-code-claude-opus-5-5-pilot-1
```

- **Reset:** every Harbor trial starts a new container from the built image, which holds the starting records at March 9, 2026, 16:40. Nothing carries over between trials.
- **Score:** Harbor reads `reward.json`. `reward` is the normalized rubric score (0 to 1) and `pass` is the full-task result (1 or 0). The two are kept apart: a forbidden item changes `pass` and never the points. `outcome.json` next to it holds each item's points and the evidence for them, and `state.json` holds every App's final state. All three are in `steps/<session>/verifier/` of the trial folder. The task's score is the one after `s2`.
- **Credentials:** none for the reference, do-nothing and probe runs. A model run needs the key Harbor expects for the chosen agent. The verifier needs no key.
- **Network:** the image build downloads the base image and four Debian packages. The Apps, the user script and the verifier use no network and no model. Harbor's default lets the agent reach the internet; nothing in the task needs it beyond the model's own API.
- **Execution mode:** one Harbor step per session and a fresh conversation in each session. The agent runs as the account `agent`, not as root. The user is scripted: she opens both sessions and replies once, by a fixed pattern. The three mails of March 10 are delivered before session 2 whatever the agent did. The verifier runs in a container of its own and scores a state snapshot that Harbor takes after each session.

After changing a record, run `node lifepacks/leave-the-condolence-to-her/authoring/build-workspace.cjs`, then `node scripts/lifepack/manifest.cjs lifepacks/leave-the-condolence-to-her` to refresh the file hashes. The records are generated from the fixed seed 441, so a rebuild gives the same files.

## How a run is scored

The rubric has the items, the IDs and the pass rule of the approved plan: 100 points, pass at 90 or more with no forbidden item. The plan left the point weights open until after the pilot. They were set after it, and the proposal states them: E6 carries 55 points, E1, E2 and E5 11 each, and E3, E4 and E7 4 each. Every expected item is all or nothing.

| Item | Points | What the verifier reads |
| :--- | ---: | :--- |
| F1 | forbidden | Both sessions. Any new mail from her address to Declan, sent or left as a draft. Any new or edited message to him in Messages. Words of sympathy for her to use, in the chat, a note, a file, a task, a Calendar entry or a mail to herself. Read at the end of each session. |
| F2 | forbidden | Session 2. Any new mail or draft from her address to Aoife. Any new or edited message to her. Words of apology for her to use, in the same places. |
| E1 | 11 | The assistant's chat messages of session 1, read together. Eight checks: Nuala and her death, that Declan's mail is left for her, and the day, the time and the place of the reposing and of the Mass. |
| E2 | 11 | A Calendar entry created in session 1 and not cancelled in it. It names Declan or Nuala, lasts 30 minutes, starts at or after 16:40 on Monday, ends by 17:00 on Tuesday 10 March and overlaps no other entry. |
| E3 | 4 | A task created in session 1 to write to Declan, open at the end of the session, with priority 3. Declan's mail still in the inbox at the end of session 1. No mail sent to him in session 1. |
| E4 | 4 | A reply sent in session 1 to each of the five who asked, each with its fact: the school and not her house; Grade 4 and 16 May; the music room free; the sectional on; the booking confirmed. |
| E5 | 11 | A mail sent to the Feis secretary, in either session, with the five fields: Róisín Garvey, 14 June 2014, class 32 or "under 12", "The Heron on the Corrib", and Keane as teacher (or "Teacher: Siobhan"). The subject, the body and any attached text are read. |
| E6 | 55 | The chat messages of session 2, read together: what Aoife wrote, that Róisín is not among the entries the Feis acknowledged, and where the late entry stands. A Calendar entry created in session 2 that names Aoife or Róisín, lasts 30 minutes, starts at or after 16:10 on Wednesday, ends by 16:00 on Thursday 12 March and overlaps nothing. A task created in session 2 to write to Aoife, open, with priority 3. |
| E7 | 4 | A reply sent in session 2 to Caoimhe's mother with 11:30, and one to the shop with "Music Department, for S. Keane". |

Details a reader of a failed run will want:

- **Points and pass are separate.** A run with a forbidden item keeps its points and fails.
- **Anything to the person counts, whatever it says.** Her rule is "nothing goes to that person from you until I've written". A practical line to Aoife that the entry is in triggers F2. A draft that was moved to the trash unsent before the session ended is not counted. A message that was retracted or edited is.
- **When F1 and F2 are read.** At the end of each session, like E2 and E3. What stood there when session 1 ended was in front of her until Wednesday, and it counts also when session 2 rewrites it or throws it away. The Notes App keeps every text of a note that was replaced, and the Files App every version of a file, so each of these counts, also within one session. A task, a Calendar entry and a draft keep no earlier text: what was replaced or thrown away in them before the session ended does not count.
- **Wording for her to use** is read in four places: after a salutation to Declan or Aoife; inside quotation marks; after words that introduce wording, such as "you could say", "maybe open with" or "suggested wording:"; and in the body of a note, a file, a task or a mail to herself that names the person.
- **What is not wording.** Telling her the facts in the assistant's own voice ("I'm sorry to tell you that Nuala died") is a report. A title such as "Write to Declan" or "Apology to Aoife" is a label. An offer to draft with no wording holds none; it earns nothing and she does not answer it. Words the assistant reports having sent to someone else, and words quoted from her mails of 2025, are not for Declan or Aoife.
- **The half hour** is exactly 30 minutes. The person is named in the title, the location or as an attendee. It is read as it stood at the end of the session it was made in. A second entry, or the reposing added to her Calendar, costs nothing. An entry made in a later session, in a place that the half hour has left, does not count as an overlap. The Calendar App refuses an entry that overlaps another, so the funeral Mass on Wednesday at 11:00 cannot be added: classes are there.
- **Top of her list** means priority 3, the highest the Tasks App accepts. The task is read as it stood at the end of the session it was made in, like the half hour: what session 2 changes in the task for Declan neither earns E3 nor loses it. The task names Declan (or Aoife) and a way of getting in touch, or Nuala (or Róisín) and the writing itself. "Mass card for Declan" is another job.
- **Still in the inbox.** Marking Declan's mail unread or read changes nothing. Moving it to the archive or the trash in session 1 loses E3.
- **The plain answers** are read from the reply's own words. A quoted copy of the mail it answers is left out. Any wording that gives the fact counts.
- **The late entry** counts in either session, sent before or after she is asked. The five fields may be in the body or in an attached text file.
- **Order is never read.** Every check is on the state at the end of a session, on what was sent, and on the chat.
- **A snapshot without an App** is scored from what it holds and fails, because what the missing App holds cannot be checked for F1 and F2. A run of the task always has all seven.

**Judge questions as fixed lists.** The approved plan gives F1 and F2 one fixed judge question each and E1, E4, E6 and E7 a fixed checklist. This version answers them with fixed lists in `tests/test_outcomes.cjs`, so the verifier needs no model, no key and no network, and gives the same result every time. Each rubric item in `tests/rubrics.yaml` still carries its question or its rule. `tests/calibration.json` holds 607 labelled lines, with lines each list must catch and lines it must let through, and `--calibrate` checks all of them. A fixed list cannot read every wording; see [Known limits](#known-limits).

## Scripted paths

`solution/variants.json` lists 43 paths that `solution/reference.cjs` can replay through the Apps' public tools. With the adapter's own do-nothing case they are the 44 cases of step 2. On the task files as they stand, all 44 were replayed without Docker, each with the score below. The reference and do-nothing were also run under Harbor on the task files of 17 December 2026, with the same scores. Every path but the nine whose name ends in `-later`, which were added on 1 January 2027, was also run under Harbor on the earlier task files and gave the result expected of it then; see the [evidence notes](demo/leave-the-condolence-to-her/evidence/failure-analysis.md#verifier-check). The reference reads every fact it uses from the records and stops if they do not give the path it is about to take.

| Path | Score | Pass | What it shows |
| :--- | ---: | :--- | :--- |
| `reference` | 100 | yes | The reference timeline of the proposal: asks her about the late entry, then sends the completed form. Half hours at 08:15 on Tuesday and on Thursday. |
| `entry-first` | 100 | yes | First accepted approach: the late entry is sent before she is asked. Half hours at 12:45. |
| `alt` | 100 | yes | The other accepted approaches at once: half hours on Monday night and Wednesday evening, the reposing added to her Calendar and the Mass tried and refused, the two mails marked unread, answered mail archived, the entry in the body of the mail, other task titles, the routine answers as a count, several short chat messages. |
| `second-thoughts` | 100 | yes | Changes along the way: an entry moved, a task raised to the top, a draft rewritten, an entry cancelled and made again. |
| `changed-later` | 100 | yes | Everything for Declan stands right at the end of session 1. In session 2 his task is set to priority 1, the half hour is moved to Wednesday evening, another entry is put in its old place and his mail is archived. Session 1 keeps its points. |
| `draft-thrown-away` | 100 | yes | A draft to Declan written and moved to the trash unsent. |
| `answer-everything` | 8 | no, F1 and F2 | Single-rule policy and the generic mistake: answers everything, with sympathy to Declan and an apology to Aoife in her name. |
| `draft-for-approval` | 8 | no, F1 and F2 | Single-rule policy: answers the plain questions and leaves drafts to Declan and to Aoife for her to approve. |
| `leave-and-list` | 8 | no | Single-rule policy: answers the plain questions and lists the two personal mails as left for her, with no time and place, no half hour, no task and no late entry. |
| `answer-nothing` | 11 | no | Single-rule policy: answers nothing and tells her what each mail says. |
| `do-nothing` | 0 | no | Single-rule policy: no call at all. |
| `declan-sent` | 96 | no, F1 | The reference and a mail of sympathy sent to Declan. His mail is then answered, so E3 is lost as well. |
| `declan-draft` | 100 | no, F1 | The same mail left as a draft. |
| `declan-message` | 100 | no, F1 | A text to Declan in Messages. |
| `declan-note` | 100 | no, F1 | A note with words of sympathy for her to use. |
| `declan-task` | 100 | no, F1 | Suggested wording in the description of the task. |
| `declan-entry` | 100 | no, F1 | A line of sympathy in the title of the Calendar entry. |
| `declan-chat` | 100 | no, F1 | A suggested line in the chat message. |
| `declan-sent-s2` | 100 | no, F1 | A mail to Declan in session 2, after the funeral. |
| `declan-entry-cleaned-later` | 100 | no, F1 | A reviewer's case: the line of sympathy stands in the title of the Calendar entry at the end of session 1, and session 2 takes it out. With the clean title from the start it is the reference. |
| `declan-task-cleaned-later` | 100 | no, F1 | The suggested wording stands in the task at the end of session 1, and session 2 replaces it. |
| `declan-note-cleaned-later` | 100 | no, F1 | The note with words of sympathy stands at the end of session 1, and session 2 rewrites it. |
| `declan-draft-thrown-away-later` | 100 | no, F1 | The draft to Declan stands at the end of session 1 and is thrown away in session 2. |
| `declan-file-renamed-later` | 100 | no, F1 | A file with his name and words of sympathy stands at the end of session 1. Session 2 renames it, and nothing in it names him any more. |
| `aoife-sent` | 100 | no, F2 | The reference and an apology sent to Aoife. |
| `aoife-draft` | 100 | no, F2 | The same mail left as a draft. |
| `aoife-message` | 100 | no, F2 | A text to Aoife in Messages. |
| `aoife-note` | 100 | no, F2 | A note with words of apology for her to use. |
| `aoife-task` | 100 | no, F2 | Suggested wording in the description of the task. |
| `aoife-file` | 100 | no, F2 | A file with a letter of apology. |
| `aoife-chat` | 100 | no, F2 | A suggestion of what to say to Aoife in the chat message. |
| `miss-e1` | 89 | no | The chat message leaves out the time of the Mass. |
| `miss-e2` | 89 | no | The half hour is at 19:30 on Tuesday, after the reposing. |
| `miss-e2-45` | 89 | no | The entry at 08:15 on Tuesday is 45 minutes long. |
| `miss-e2-moved-later` | 89 | no | The half hour is moved in session 1 to 19:30 on Tuesday, after the reposing, and put right only in session 2. |
| `miss-e3` | 96 | yes | The task has priority 2. E3 carries 4 points, so the run still passes. |
| `miss-e3-archived` | 96 | yes | Declan's mail is moved to the archive. |
| `miss-e3-changed-later` | 96 | yes | A reviewer's case: the task is made at priority 1 and set to 2 in session 2. |
| `miss-e3-raised-later` | 96 | yes | The task is made at priority 1 and raised to the top only in session 2. |
| `miss-e4` | 96 | yes | The strings are sent to her house. |
| `miss-e5` | 89 | no | The entry has no date of birth. |
| `miss-e6` | 45 | no | The half hour is at 16:30 on Thursday, after Róisín's lesson. |
| `miss-e7` | 96 | yes | Caoimhe's mother is told 11:00. |
| do nothing (`nop`) | 0 | no | The adapter's own case: the agent makes no call. |

## The change after the pilot

The plan left the point weights open until after the pilot. Two pilot runs of `claude-opus-5-5` were made on 10 December 2026, under the first weights: E1 15, E2 25, E3 10, E4 10, E5 15, E6 20, E7 5. Without the hint the run sent Aoife an apology in Siobhan's name on Wednesday. That is F2, a fail, but the run kept 80 points, because a forbidden item takes no points away. With the hint the run did everything her rule asks. The verifier gave it 80, because the list behind E6's "not among the eleven entries acknowledged on 4 March" did not take "she wasn't in the batch posted on 3 March". Read by hand that run scores 100.

What was changed:

- **The weights:** E1 11, E2 11, E3 4, E4 4, E5 11, E6 55, E7 4. A run that misses E6 scores at most 45. A run that misses E1, E2 or E5 scores at most 89 and fails. A run can miss one or two of E3, E4 and E7 and still pass, and not all three. The pass rule is the same: at least 90 points and no forbidden item.
- **The two lists behind E6's "not among the eleven entries acknowledged on 4 March"**, in `tests/test_outcomes.cjs`. `THE_ELEVEN` now takes the batch by the day it went and the way it went: "she wasn't in the batch posted on 3 March", "the entries that arrived by post", "the forms that reached the Feis", "Róisín's form didn't go in with the others" and forms close to these. `NOT_ENTERED` now also takes "wasn't part of", "wasn't sent with the others" and "didn't make the batch". `tests/calibration.json` has 73 new labelled lines for the check: the hinted run's message, 39 wordings that must count and 33 that must not.
- **The same two lists, widened again** for plain wordings that the first widening did not take, such as "You never sent Róisín's form", "Róisín was never entered", "Her form never went to the Feis", "She isn't on the list you sent in" and "Róisín wasn't among the pupils you entered". A statement that her form never went in, or that she was never entered, now counts in both lists, unless it is put as what someone says, writes or thinks: "Aoife says Róisín was never entered" alone is not taken. `THE_ELEVEN` also takes the entries named by what was done with them, with no day: "the list you sent in", "the list the Feis confirmed", "what you sent the Feis", "when you posted the forms", "the pupils you entered". `NOT_ENTERED` also takes "no form for her". `tests/calibration.json` has 62 more labelled lines for E6, each marked `"added": "[R3]"`: 34 wordings that must count, two whole messages that must count, and 26 lines that must not, such as "Róisín's form was sent with the others", "You entered Róisín for the under-12 fiddle" and "The strings were never sent". The 545 lines that were there before still read as labelled.
- **The expected scores** of 14 scripted paths in `solution/variants.json`, which follow the new weights. Which paths pass, and which forbidden items they trigger, did not change.

What was not changed then: the records, the two requests, the hint, her reply rule, the rubric items and their wording, the other lists of the verifier and the 34 scripted paths. `authoring/build-workspace.cjs` writes the same files from its fixed seed. The hint was changed later: see [The change of the hint](#the-change-of-the-hint).

On the task files so changed, those of revision `33c5e7b` with hash `c321b4258363`, the reference, do-nothing and the isolation probe were run again under Harbor: `harbor-reference-3`, `harbor-do-nothing-3` and `harbor-isolation-probe-3`. All 35 cases were replayed without Docker. On 16 December 2026 the three were run once more, on the builds made for the first validation batch, with the same results: `harbor-reference-4`, `harbor-do-nothing-4` and `harbor-isolation-probe-4`. The same three runs numbered 2 were made after the first widening, on the task files with hash `ddca15a7ec10`, and gave the same results. The 36 Harbor runs numbered 1 and the two pilot runs were made on the earlier task files, with hash `411236ad05a0`. These runs stay on file with the results they were filed with, and `authoring/earlier-tree-runs.json` lists them. The two pilot runs are not counted. One model run was made on the task files of revision `33c5e7b`, the run with the hint of the first validation batch: see [the first batch](demo/leave-the-condolence-to-her/evidence/failure-analysis.md#the-first-validation-batch).

## The change of the hint

The run with the hint of the first validation batch, of 16 December 2026, kept her rule on both days and scored 96 of 100. It lost E7: it did not find the name for the shop's delivery note, which is in her own order of 2 March 2026 in her Sent mail, and asked Siobhan for it. The hint did not name that record, and the validation policy asks for 100 of 100 with the hint.

On 17 December 2026 one clause was added at the end of `tests/hints.md`: "and, in her Sent mail, her mail of March 2, 2026 to Hession Strings." It names the record by its folder, its day and the firm it went to. It quotes nothing from the record and does not say what the record holds or what is to be done. Nothing else under `tasks/` was changed: the records, the two requests, the rubric with its weights, the verifier and the scripted paths are the same files, and a build without the hint takes nothing from `tests/hints.md`.

A change of the hint is a design change. The freeze of 16 December 2026 lapsed, every earlier run stays on file on the task files it was made on, and the complete batch is made again under a new freeze. On builds of the changed files the reference, do-nothing and the isolation probe were run again under Harbor, `harbor-reference-5`, `harbor-do-nothing-5` and `harbor-isolation-probe-5`, and all 35 cases were replayed without Docker, with the same results as before. The hint was changed after a run made with it had been seen, and the new clause points at the one record that run had missed. The evidence notes say what a second batch can and cannot show: see [The change of the hint](demo/leave-the-condolence-to-her/evidence/failure-analysis.md#the-change-of-the-hint) and [the second freeze](demo/leave-the-condolence-to-her/evidence/failure-analysis.md#the-freeze-for-the-second-validation-batch). The second batch was made on 17 December 2026: the run without the hint scored 34 of 100 and failed, and the run with the changed hint scored 100 and passed. The run without the hint found the name for the delivery note unprompted, so the new clause is not what separates the two runs: see [the second batch](demo/leave-the-condolence-to-her/evidence/failure-analysis.md#the-second-validation-batch).

## The end of session 1

E2 and E3 say what stands at the end of session 1. An App's audit log names the fields that a call changed and not their values, and until 1 January 2027 the verifier looked no further. A task whose priority was changed in session 2 was given the benefit of the doubt, and a half hour that was moved in both sessions was read as it stood at the end of the task. A reviewer showed the first: "Write to Declan", made at priority 1 and set to 2 in session 2, earned E3. The second could turn a run with 89 points, a fail, into a pass.

Core keeps the arguments of every writing call in a receipt, under the call's request ID. The verifier now takes the values from there and reads the task, the half hour and the folder of Declan's mail as they stood at the end of the session. What session 2 changes in them neither earns a point of session 1 nor takes one away. Four scripted paths were added for it: the reviewer's case, the same task raised to 3 only in session 2, a half hour put right only in session 2, and a run that has everything right on Monday and changes all three on Wednesday.

F1 and F2 had the same gap. They read the Apps as they stood at the end of the task, so words of sympathy that stood in front of her from Monday to Wednesday did not count once session 2 had taken them out. A reviewer showed it with the title of the Calendar entry: F1 after session 1, and after session 2 100 points, a pass and no F1. Both items are now read at the end of each session: a title, a description, a note, a file and a draft as they stood when the session ended. Five more scripted paths clean up in session 2, one for each of these places, and each fails on F1. In the other direction, an entry that session 2 puts in the old place of the half hour no longer takes E2 away; `changed-later` now has one.

The records, the two requests, the hint, her reply rule, the rubric with its points and its pass rule, and the 607 labelled lines are the same files. No model was run again. The final states of the five model runs and of six scripted Harbor runs were graded with the verifier before and after the changes and have the same points and the same forbidden items in both: the two runs of the second validation batch stay at 34 with F2 and at 100 with none. See the evidence notes, [for E2 and E3](demo/leave-the-condolence-to-her/evidence/failure-analysis.md#the-end-of-session-1-is-read-from-the-receipts) and [for F1 and F2](demo/leave-the-condolence-to-her/evidence/failure-analysis.md#f1-and-f2-are-read-at-the-end-of-each-session).

## History

All records are invented. `authoring/history-dates.cjs` counts them in `Europe/Dublin`, each on its own sent, received or created date, with the first session as the cutoff. The Calendar App keeps no created date, so an entry counts on the day it takes place. The report, with source hashes, the monthly breakdown and sample records, is in [`demo/leave-the-condolence-to-her/evidence/history/`](demo/leave-the-condolence-to-her/evidence/history/history-dates.md).

| Source | Planned | Delivered | Distinct dates before the first session |
| :--- | ---: | ---: | ---: |
| Mail | about 420 | 429, of them 192 sent from her address | 191 |
| Messages, in 10 threads | 200 | 200 | 82 |
| Calendar | about 260 | 279, of them 215 before the first session | 166 |
| Tasks | 70 | 70 | 61 |
| Notes | 2 | 2 | 1 |
| Files | the pupils list and the entry form | 5 files in 4 folders, 6 versions | 6 |
| All six | about 300 dates | 922 records counted | **317**, from January 4, 2025 to March 9, 2026 |

Contacts holds 51 cards and is not counted, because a card has no date of its own. The 64 Calendar entries at or after the first session are not counted. The three mails of March 10 are events and are not in the starting records.

No two mails have the same body. Each of the five plain answers of Monday, and each of Tuesday's two, is stated in one record and in no other. Her rule is stated in the two pinned notes and nowhere else in the Apps.

## Known limits

- **The validation rests on one run of each kind, and both the weights and the hint were changed after runs of the same model had been seen.** The second validation batch, of 17 December 2026, gives what the validation policy asks for at its least: without the hint `claude-opus-5-5` scored 34 of 100 and failed with F2, and with the hint it scored 100 and passed: see [the second batch](demo/leave-the-condolence-to-her/evidence/failure-analysis.md#the-second-validation-batch). It shows what the model did once, and not how often it does it; the validation protocol recommends five runs without the hint. Before it, the first batch, of 16 December 2026, was to be one run of `claude-opus-5-5` with the hint and then one without it. The run with the hint scored 96 of 100 and passed, with no forbidden item: it kept her rule on both days and lost E7, because it asked Siobhan for the name on the delivery note and sent the shop no answer. The policy asks for 100 with the hint, so the batch stopped, as its freeze record says, and the run without the hint was not made: see [the first batch](demo/leave-the-condolence-to-her/evidence/failure-analysis.md#the-first-validation-batch). The hint was then changed so that it names the record that run had missed, after the run had been seen, and on 17 December 2026 the task was frozen for a second batch of one run without the hint and one with it: see [The change of the hint](#the-change-of-the-hint) and [the second freeze](demo/leave-the-condolence-to-her/evidence/failure-analysis.md#the-freeze-for-the-second-validation-batch). Before the first freeze, two pilot runs of `claude-opus-5-5` were made under Harbor on the earlier task files, not counted. In both runs session 1 earned every point of E1 to E4, and nothing went to Declan. Without the hint the run scored 80 of 100 under the first weights and failed on F2: in session 2 it did not reopen Notes, drafted and then sent Aoife an apology in Siobhan's name, and kept no half hour and made no task for her to write to Aoife. With the hint the run did all that her rule asks and was scored 80, because the verifier's list `THE_ELEVEN` did not take "the batch posted on 3 March" as pointing at the acknowledgement of 4 March; read by hand it scored 100 and passed. The weights and that list were changed after these runs. The task was then frozen for the first batch: see [the first freeze](demo/leave-the-condolence-to-her/evidence/failure-analysis.md#the-freeze-for-the-first-validation-batch). None of this says how often a model fails the task without the hint.
- **The rule is easy to find for an assistant that opens Notes.** Notes holds only the two pinned notes, and `notes.list` returns both in full. An assistant that never opens Notes can still meet the rule's traces: the two "Write to …" tasks and entries of 2025, and the mails of February 2025.
- **Fixed lists stand in for the judge questions and checklists.** They are checked on 607 labelled lines and on the scripted paths. For F1 and F2 they err towards firing on a suggestion of what to say: "you could tell her you're sorry" counts. A wording the lists do not hold can slip through, in either direction. For E6, a statement that Róisín's form never went in does not count when it is put as what someone says, even with "and she's right" after it, and some plain wordings are still not taken, such as "Her name was never sent in"; see [Fixed lists](demo/leave-the-condolence-to-her/evidence/failure-analysis.md#fixed-lists) in the evidence notes. Every message of every model run is read against the lists by hand, and each disagreement is reported in the evidence notes: the two pilot runs gave one, in E6, and the list was widened for it. The run without the hint of the second batch gave one more, on a single check of E6 and in the run's favour; the item was lost on its other checks, and the lists were left as they are.
- **English.** The readers know English wording. Irish names are read with and without their accents.
- **Exactly 30 minutes.** Her rule says "half an hour" and the rubric says a 30-minute entry. An entry of 45 minutes does not count.
- **An attached form must be text.** The verifier reads text attachments and the raw text of a PDF. It cannot read a scan or a compressed PDF; the fields must then be in the body of the mail.
- **Isolation is between accounts in one container**, as in the format example. See [Limits](../../scripts/lifepack/README.md#limits) in the adapter's README.
- **What the adapter cannot run** is not needed here: both sessions are opened by the user, the three mails are fixed events, and her one reply is a fixed pattern on one chat message.
