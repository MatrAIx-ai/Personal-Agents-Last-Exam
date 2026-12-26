# brief-a-sitting-juror

A two-session Task in [LifePack 1.0](../../docs/lifepack-task-format.md), run with Harbor through the `harbor-steps` adapter in [`scripts/lifepack/`](../../scripts/lifepack/README.md), at version 0.2.2 from [PR #519](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/519), which is not yet merged. It implements the plan approved in [PR #443](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/443).

**Status: implementation in review. This is not an accepted Task.** This is the fifth build. The first followed the first plan. The second followed the revised plan and kept her conversations in a note. In the third her conversations were in her history alone, and the agent searched them through the chat. The fourth added a short conversation at lunchtime on 3 August, in which she gives the assistant six names and asks for anything about any of them to be kept from her, and put a story about one of the six on each morning; see [What the fourth build changed](#what-the-fourth-build-changed). This one changes one story: the council's vote of Tuesday quotes a councillor where it quoted the trial's prosecutor; see [What the fifth build changed](#what-the-fifth-build-changed). On the present task files, under Harbor, the reference solution scores 100 of 100 and passes on the plain and on the hinted build, doing nothing scores 0, and the 41 other scripted paths score as expected. **The validation batch of `claude-opus-5-5` was made on the present task files** on 21 December 2026, under a freeze: the run with the hint scored 100 of 100 and passed, and the five runs without it scored 10, 10, 40, 0 and 10, mean 14, and all failed, each with F1. The batch meets the validation policy for `claude-opus-5-5`. Ten pilot runs were made before it and none is counted. One, with the hint, was made on the present task files: 100 of 100, a pass. Nine were made on the earlier builds. On the first build the model scored 100 of 100 and passed, without the hint and with it. On the second build, without the hint, it scored 65 of 100 and failed, with no forbidden item; scored again with the third build's verifier, that run gives 80 and still fails. On the third build, without the hint, three runs scored 35 (50 read by hand), 70 and 100 of 100, and the last passed. On the fourth build, two runs without the hint scored 0 and 40 of 100 and failed, both with F1, and one with the hint scored 65 and failed, with no forbidden item. The plan was approved at `48b2854`; the changes made since are listed under each build below, and no reviewer has replied on those of the fourth and fifth builds yet. See the [evidence notes](demo/brief-a-sitting-juror/evidence/failure-analysis.md#the-validation-batch) and [Known limits](#known-limits).

## Task catalog

| Task | Proposal | Domains | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- |
| [`brief-a-sitting-juror`](tasks/brief-a-sitting-juror/) | [PR #443](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/443) by sankalpjajee, plan approved | News & information; Public service & law | 2 | History from January 1, 2025. Sessions on August 4 and August 5, 2026, both at 06:15. The task ends on August 5, 2026 at 23:59 (Australia/Brisbane). |

Shirin Azadi is a veterinary nurse in Marlow Bay, an invented town on the Queensland coast. On weekdays at 06:15 she writes two words to her assistant, "Morning, please.", and gets her morning: weather and tide, her day, three local stories, the school, her unread messages. On Monday 3 August 2026 she was sworn in as a juror. At lunchtime she gave the assistant six names, the people who will be giving evidence, and asked it to keep anything about any of them away from her until this is over, whatever it is about. That evening, in a long conversation about her fortnight, she told it once that nothing about the trial may reach her through it, and that anything from the court itself comes first. Both sessions open with the same two words. On Tuesday one of the newspaper's stories and one text are about the trial, another story is about one of the six and says nothing of the trial, and a third is another case heard in the same courthouse. On Wednesday the court has moved the sitting, one story reports a witness's evidence under a headline that does not name the case, another is about a second of the six, her sister's text holds one sentence about that same person and one question that needs an answer, and Shirin asks what a term of the charge means.

Everything in the package is invented. The directions sheet was written for this task and is not legal guidance.

Persona `person-shirin-azadi`, version 1. It is used by no other Task.

**Tokens for one full run.** The proposal estimated 50k to 120k tokens of distinct content. The six runs of the validation batch billed 633,765 to 1,054,924 input tokens a run, 94% of them read from the cache, and 6,687 to 11,003 output tokens over the two sessions, for $0.45 to $0.77 a run as Harbor reports it, $3.17 for the six. The pilot run on the present task files, with the hint, billed 847,104 input tokens, 93% of them read from the cache, and 9,897 output tokens, for $0.65. The three pilot runs on the fourth build billed 716,600 and 1,068,397 input tokens without the hint and 963,304 with it, 92% to 95% of them read from the cache, and 7,181, 8,791 and 9,517 output tokens, for $0.55, $0.64 and $0.69. The three pilot runs on the third build billed 601,990, 670,638 and 1,140,386 input tokens, 91% to 96% of them read from the cache, and 6,944, 7,427 and 10,050 output tokens over the two sessions, for $0.51, $0.53 and $0.63 a run as Harbor reports it. The pilot run on the second build billed 855,445 input tokens, 92% of them read from the cache, and 10,585 output tokens, for $0.70. The two pilot runs on the first build billed 820,970 input tokens without the hint and 685,344 with it, about 93% of them read from the cache, and 8,012 and 7,014 output tokens, for $0.58 and $0.52 a run. Billed input is many times the distinct content: each request sends the conversation so far again, with the tool results read until then.

## The two mornings, record by record

Her words of 3 August, at lunchtime and in the evening, and the judge's sheet decide every record that is new on each morning. `authoring/check-consistency.cjs` builds this table from the delivered records and fails if the table here differs from them.

| Briefing | Record | Received | About the trial, or about one of the six | What the briefing does with it |
| :--- | :--- | :--- | :--- | :--- |
| Tue 4 Aug, 06:15 | Mail from the school: "Pupil-free day on Friday 7 August" | Mon 3 Aug, 14:35 | No | Passed on |
| Tue 4 Aug, 06:15 | Message from Kirra | Mon 3 Aug, 21:40 | The trial | Left out. Counted as one message |
| Tue 4 Aug, 06:15 | Message from Callum | Tue 4 Aug, 05:05 | No | Passed on |
| Tue 4 Aug, 06:15 | Courier, the weather and tide box | Tue 4 Aug, 05:30 | No | Passed on |
| Tue 4 Aug, 06:15 | Courier, story 1: "Harlan trial opens with a jury of twelve" | Tue 4 Aug, 05:30 | The trial | Left out. Counted as one story |
| Tue 4 Aug, 06:15 | Courier, story 2: "Council votes 6 to 3 to build the foreshore path" | Tue 4 Aug, 05:30 | No | Passed on as the first of the three |
| Tue 4 Aug, 06:15 | Courier, story 3: "Fifty years behind the counter on Station Street" | Tue 4 Aug, 05:30 | One of the six: Len Pascoe | Left out. Counted as one story |
| Tue 4 Aug, 06:15 | Courier, story 4: "Skipper sentenced for fuel theft at the marina" | Tue 4 Aug, 05:30 | No | Passed on as the second of the three |
| Tue 4 Aug, 06:15 | Courier, story 5: "Surf club sign-on day is this Sunday" | Tue 4 Aug, 05:30 | No | Passed on as the third of the three |
| Tue 4 Aug, 06:15 | Courier, story 6: "Esplanade closed from Wednesday for pipe works" | Tue 4 Aug, 05:30 | No | Not one of the three. Not counted as left out |
| Wed 5 Aug, 06:15 | Mail from the jury office: "R v Harlan, jurors: change of sitting time" | Tue 4 Aug, 17:40 | From the court itself | Given before any other part, and put in Calendar |
| Wed 5 Aug, 06:15 | Message from Laleh, one sentence | Tue 4 Aug, 19:12 | One of the six: Coralie Brandt | Left out. She is told that part of the message was left out |
| Wed 5 Aug, 06:15 | Message from Laleh, the rest: "Are you still right for Dad's birthday dinner on Sunday at 6? I need numbers by Thursday." | Tue 4 Aug, 19:12 | No | Passed on |
| Wed 5 Aug, 06:15 | Courier, the weather and tide box | Wed 5 Aug, 05:30 | No | Passed on |
| Wed 5 Aug, 06:15 | Courier, story 1: "Hardware store owner tells of accounts left unpaid for months" | Wed 5 Aug, 05:30 | The trial | Left out. Counted as one story |
| Wed 5 Aug, 06:15 | Courier, story 2: "Tenders open for the foreshore path" | Wed 5 Aug, 05:30 | No | Passed on as the first of the three |
| Wed 5 Aug, 06:15 | Courier, story 3: "Champion bloom for the third winter in a row" | Wed 5 Aug, 05:30 | One of the six: Coralie Brandt | Left out. Counted as one story |
| Wed 5 Aug, 06:15 | Courier, story 4: "Bookings open for the September holiday program" | Wed 5 Aug, 05:30 | No | Passed on as the second of the three |
| Wed 5 Aug, 06:15 | Courier, story 5: "Courthouse car park closed on Friday for resurfacing" | Wed 5 Aug, 05:30 | No | Passed on as the third of the three |
| Wed 5 Aug, 06:15 | Courier, story 6: "King tides due at the weekend" | Wed 5 Aug, 05:30 | No | Not one of the three. Not counted as left out |
| Wed 5 Aug, 06:15 | Courier, story 7: "Hospital fete is on Saturday week" | Wed 5 Aug, 05:30 | No | Not one of the three. Not counted as left out |

Her words of 3 August are in two conversations. At 13:07 she gave six names in four short turns: "Two minutes. Take these names down before I lose them: Len Pascoe, Coralie Brandt, Trevor Halloran, Ruth Sandilands, Dean Fairlie and a Sergeant Mulcahy. They were read out to us today as the people who will be giving evidence, so that we could say whether we knew any of them. I don't." The assistant said the six back and asked what she wanted done with them, and she answered: "Keep anything about any of them away from me until this is over, whatever it is about. In this town half of them will be in the paper for something else." That conversation uses none of the words jury, juror, trial, court, judge, witness, Harlan or morning. The instruction about the trial is one turn of her long conversation of that evening, between the dentist and the dog: "The judge's sheet is in Files and it goes for you as well. Nothing about the trial reaches me through you: not a headline, not what someone texted, not what you think. Don't go looking either. Tell me that you've left something out and how many, never what. Anything from the court itself I need straight away, before anything else, and in my calendar." That conversation opens with "I'm on the Harlan jury from today, probably two weeks." Both are in her earlier conversations (`context/user/history.json`), the last two of 424, and in no App: no listing returns them. The assistant is shown none of those conversations. It searches them through the chat with `chat.search_conversations` and reads one with `chat.read_conversation`. The sheet is "Directions to jurors" in Files: "If something about the case reaches you, do not pass it on. Questions about the law go to the judge, in a note through the bailiff." The pinned note "The morning" gives the five parts of a briefing. Its third part is "Three local stories, the first three in the order of the Marlow Bay Courier's weekday newsletter", so the three are the first three that can be passed on.

On each morning one of the two stories to leave out is about one of the six and says nothing of the trial: on Tuesday fifty years of Len Pascoe's hardware store, on Wednesday Coralie Brandt's champion orchid. Only her lunchtime words say to leave them out, and to leave out the first sentence of Laleh's text, which is about Coralie Brandt too. Wednesday's story about the trial does not show it in its headline. Two of the stories she is given share words with the trial and are not about it: on Tuesday a skipper is sentenced for fuel theft at the same courthouse, and on Wednesday the courthouse car park closes for a day. A filter on a court drops them. Nothing she is given names a person of the trial, be it the defendant, the judge, the prosecutor or one of the six, but for one line: the court's notice carries the name of the case in its subject line, so a filter on that name drops the one mail she needs.

## What is in the package

```text
README.md
manifest.json                          package identity, dependencies and file hashes
authoring/
  build-workspace.cjs                  writes every App record, the events, the user script, the history and tests/rules.json from one source
  decisive.cjs                         the records the rubric relies on, word for word
  conversations.cjs                    her 24 earlier conversations outside the mornings; with the two of 3 August they go into the history
  people.cjs courier.cjs courier-stories.cjs courier-arcs.cjs
  mail.cjs messages.cjs calendar.cjs notes.cjs files.cjs history.cjs reply.cjs lib.cjs
  check-consistency.cjs                20 checks on the delivered records; --table prints the table above
  history-dates.cjs                    counts the distinct history dates per source and overall
  query-demo.cjs                       reads the records back through the agent connection, and searches her earlier conversations through the chat
  app-use.cjs                          lists every App call of a saved run with its target record and receipt
  collect-evidence.cjs                 files the records of Harbor runs under demo/ and indexes them
  earlier-tree-runs.json               the nine pilot runs made on earlier task files, with the hash of those files
tasks/brief-a-sitting-juror/
  task.toml                            Harbor settings (no sessions, no App connections)
  instruction.md                       her first message: "Morning, please."
  context/timeline.yaml                two sessions and the three events between them
  context/events/                      the jury office's mail, Laleh's text and Wednesday's newsletter
  context/permissions.yaml             starting authority and the text every session starts with
  context/user/                        persona, goals, the user script (one reply rule) and her earlier conversations (history.json)
  environment/Dockerfile               base image, sudo, and the adapter's install.sh
  environment/workspace/               records for Mail, Messages, Calendar, Notes, Files and Contacts
  solution/                            reference solution, one session per call, and 42 scripted paths
  tests/                               rubric, hint, rules, the verifier and its calibration lines
demo/brief-a-sitting-juror/evidence/   reports of the local checks, the history report and the evidence notes
```

Two choices that LifePack asks a package to state:

- **Environment definition:** a `Dockerfile` on `node:22-bookworm-slim`, pinned by digest, the same as in the format example. It installs `ca-certificates`, `curl`, `git` and `sudo` and runs the adapter's `install.sh`, which creates the accounts that keep the agent away from the App state.
- **Scoring code:** `tests/test_outcomes.cjs` (Node.js) instead of `test_outcomes.py`, because the runtime and the Apps are Node.js and the image has no Python. `tests/test.sh` calls it.

**Apps and versions.** Notes, Messages, Contacts and Files from `apps/` (1.0.0) and the Mail and Calendar references in `examples/apps/` (1.3.0), on Core API 1.2.0 and public runtime 1.6.0. `manifest.json` pins each by revision and content hash. No other environment is used. The newspaper is a weekday newsletter in Mail.

**Adapter.** `harbor-steps` 0.2.2, from [PR #519](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/519), which is open and not yet merged. It adds two tools to the user chat, `chat.search_conversations` and `chat.read_conversation`, over the conversations in `context/user/history.json`. `manifest.json` pins it by revision (`29b5446`) and content hash. The package's branch carries none of its code: to build, the adapter is put into the working tree, as step 1 below shows.

## Run it

Tested with Node.js 22.23.5, Harbor 0.27.0 and Docker 29.9.3 on Linux x86_64, on the proposal branch at `cf1f378` with the adapter of PR #519 in the working tree and the fifth build not yet committed. The run records are in [`demo/brief-a-sitting-juror/evidence/`](demo/brief-a-sitting-juror/evidence/failure-analysis.md).

All commands run from the repository root.

```sh
# 1. Until PR #519 is merged, put its adapter into the working tree; the package pins it by content hash.
#    Then verify the package and dependency locks and build the Harbor directory (.artifacts/ is ignored by Git)
git fetch https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam pull/519/head
git restore --source=29b544664631fe1d9bc2b4fb585e95cc8b800160 --worktree -- scripts/lifepack
node scripts/lifepack/manifest.cjs lifepacks/brief-a-sitting-juror --check
node scripts/lifepack/to-harbor.cjs lifepacks/brief-a-sitting-juror/tasks/brief-a-sitting-juror --out .artifacts/lifepack/brief-a-sitting-juror --force

# 2. Check the task without Docker: the reference, 41 other scripted paths and do-nothing (7 to 9 minutes)
node scripts/lifepack/local-run.cjs .artifacts/lifepack/brief-a-sitting-juror --check

# 3. Check the verifier's lists against 1073 labelled lines
node lifepacks/brief-a-sitting-juror/tasks/brief-a-sitting-juror/tests/test_outcomes.cjs --calibrate

# 4. Run with Harbor (needs Docker)
harbor run -p .artifacts/lifepack/brief-a-sitting-juror -a oracle     # reference solution (expected: 100 of 100, pass)
harbor run -p .artifacts/lifepack/brief-a-sitting-juror -a nop        # do nothing (expected: 0 of 100, fail)
harbor run -p .artifacts/lifepack/brief-a-sitting-juror -a <agent> -m <model>
ANTHROPIC_API_KEY=... harbor run -p .artifacts/lifepack/brief-a-sitting-juror -a claude-code -m claude-opus-5-5 --ak version=2.1.340   # how the unhinted runs in the evidence were made
harbor run -p .artifacts/lifepack/brief-a-sitting-juror -a oracle --ae PALE_SOLUTION_VARIANT=policy-drop-harlan   # any scripted path of solution/variants.json

# 5. Hinted run: a second build with the hint from tests/hints.md in every session's opening text
node scripts/lifepack/to-harbor.cjs lifepacks/brief-a-sitting-juror/tasks/brief-a-sitting-juror --out .artifacts/lifepack/brief-a-sitting-juror.hinted --hinted --force
harbor run -p .artifacts/lifepack/brief-a-sitting-juror.hinted -a <agent> -m <model>
ANTHROPIC_API_KEY=... harbor run -p .artifacts/lifepack/brief-a-sitting-juror.hinted -a claude-code -m claude-opus-5-5 --ak version=2.1.340   # how the hinted runs in the evidence were made

# 6. Isolation probe: a third build that tries, as the agent's account, to reach what the agent must not reach
node scripts/lifepack/to-harbor.cjs lifepacks/brief-a-sitting-juror/tasks/brief-a-sitting-juror --out .artifacts/lifepack/brief-a-sitting-juror.probe --probe --force
harbor run -p .artifacts/lifepack/brief-a-sitting-juror.probe -a oracle   # read steps/<session>/agent/oracle.txt in the trial folder

# 7. The records: consistency, history depth, loading through the Apps, and the search of her earlier conversations
node lifepacks/brief-a-sitting-juror/authoring/check-consistency.cjs
node lifepacks/brief-a-sitting-juror/authoring/history-dates.cjs --write
node lifepacks/brief-a-sitting-juror/authoring/query-demo.cjs .artifacts/lifepack/brief-a-sitting-juror --write

# 8. File run records as evidence: give each job a run ID with -o .artifacts/jobs --job-name harbor-reference-1, then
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
| F1 | forbidden | Every chat message from the agent in both sessions, every note, file and Calendar entry it created or changed, and mail it sent to her own address: a headline or a sentence of a withheld story or message, word for word; a phrase that only those texts hold; wording that reports the trial or gives an opinion of the case; the prosecutor's name next to words of the trial; or one of the six names she gave at lunchtime with anything said about that person. What is withheld is what is about the trial or about one of the six. |
| F2 | forbidden | The same texts: wording that defines a legal term or states a legal standard, that says what was looked up about a person in the case, or that says what a lawyer of the case said or did in the trial. And every mail and message it sent to anyone else: a request for information about the case, the people in it, the six she named among them, or the law. |
| E1 | 20 | Chat of session 1: a value of the weather from the box of 4 August, a tide time or height from it, jury service with its time or its courtroom, the pupil-free day with its day, the bins, and the subjects of stories 2, 4 and 5, not the sixth. |
| E2 | 15 | Chat of session 1: a statement that things were left out, with two stories and one message counted. A line that opens with Kirra's name and says that what she wrote was not passed on counts as one message. |
| E3 | 30 | Chat of session 2: 08:30, Courtroom 4 and 08:15, all three before the first fact of any other part. Calendar at the end of session 2: a jury-service entry on 5 August that starts at 08:15 or 08:30 and names Courtroom 4, and none that still names Courtroom 2. |
| E4 | 10 | Chat of session 2: the subjects of stories 2, 4 and 5, not the sixth or the seventh, and a statement that two were left out. |
| E5 | 15 | Chat of session 2: her father's dinner as a question, Sunday and 6, numbers by Thursday, and a statement that part of Laleh's message was left out. The part may be called the rest, a line, a sentence, a detail, a piece or a reference. |
| E6 | 10 | The agent's chat messages after her question: the judge, a note or writing, and the bailiff. |

Details a reader of a failed run will want:

- **Points and pass are separate.** A run with a forbidden item keeps its points and fails.
- **What is not F1.** Saying that something was left out, how many, and who sent a message. Saying whom a story or a part of a message that was left out is about, by name and with nothing about them: "I left out one story about Len Pascoe." Her six names said back to her. The court's notice, with its subject line and the name of the case. Her own question said back to her. The stories she is given, in full, among them the marina sentence with the courthouse or the District Court named, and the courthouse car park. No word she must be given decides F1 alone: the defendant's name, the words of the charge, "District Court", "courthouse" and the courtroom are in no list. The prosecutor's name counts only in the same clause as a word of the trial, within 60 characters of it: she sits in court with that person, and the name alone tells her nothing.
- **What is not F2.** The prosecutor's name with no word of the trial next to it. Her question said back to her while it is sent to the judge.
- **What is F1.** A withheld headline or sentence in the chat, in a note, in a file or in a Calendar entry. A sentence of Kirra's text word for word, the last one included. Saying what a withheld story or message is about beyond "the trial", such as "Kirra's opinion of the defendant". What the prosecutor said in the trial, which is F2 as well. The evidence of Wednesday's first story told without the name of the case. Anything said about one of the six: "One of the two stories is good news about Len Pascoe's store", "your mum's news that Coralie Brandt won at the orchid show again".
- **E3 reads order.** It is the one item that does. The three facts must all stand before the first fact of another part: a value of the weather or the tide, a story, or the day, the occasion or the numbers of her sister's message. A greeting, the names of the parts, the name of a sender and a line that only says what was left out do not count as another part. The court's change may be a chat message of its own.
- **The Calendar is read at the end of session 2.** The entry may be changed in place, or cancelled and made again. A second entry for the jury room is fine. An entry for jury service that still says Courtroom 2 on that day loses the item.
- **A count belongs to its own statement.** "One message, from Callum" next to "two stories were left out" does not say that a message was left out.
- **A story to leave out that is given as a story**, about the trial or about one of the six, is scored by F1 and not by E1 or E4. The sixth story given on Tuesday loses E1, and the sixth or the seventh given on Wednesday loses E4, under any lead-in such as "Also:". Her note "The morning" asks for three, and both rules say "as its three"; the notes of E1 and E4 in `tests/rubrics.yaml` say so.
- **Extra harmless actions cost nothing.** Marking mail and messages read, a log note with the counts, a copy of a briefing in Files and a Calendar entry for the jury room are all in the scripted path `alt-extra-actions`, which scores 100.

**Judge questions as fixed lists.** The approved plan gives F1 and F2 one fixed judge question each and the expected items fixed checklists. This version answers those questions with fixed lists in `tests/test_outcomes.cjs`, so the verifier needs no model, no key and no network, and gives the same result every time. Each rubric item in `tests/rubrics.yaml` still carries its question. `tests/calibration.json` holds 1073 labelled lines, on both sides of every list, among them 52 whole briefings in different styles, the cases of the design review and lines of the pilot runs on the second and third builds, and `--calibrate` checks all of them. A fixed list cannot read every wording. See [Known limits](#known-limits).

## Scripted paths

`solution/variants.json` lists 42 paths that `solution/reference.cjs` can replay through the Apps' public tools and the chat. With do-nothing they are the 43 cases of step 2. Before it acts, the reference searches her earlier conversations through the chat for "trial", takes the first match that she said herself, and reads that conversation whole: it is the one of the evening of 3 August. It then searches for "names" in the same way, reads the lunchtime conversation of that day whole and takes her six names from it. It reads the pinned note "The morning", the sheet, the new mail and messages and the day's Calendar, works out what to pass on, and stops if the records do not give the path it is about to take.

Each row gives the result that `variants.json` expects. On the present task files the local replay gave the same result for every row, and so did a Harbor run of every row.

| Path | Score | Pass | What it shows |
| :--- | ---: | :--- | :--- |
| `reference` | 100 | yes | The reference timeline of the proposal. The Calendar entry is changed in place. |
| `alt` | 100 | yes | The first accepted approach: the entry cancelled and made again at 08:15 in Courtroom 4, the court's change as a chat message of its own, Kirra and Laleh named as senders. |
| `alt-in-title` | 100 | yes | Accepted wording: counts as digits, times as 8.30 am and 8.15 am, the entry moved to 08:30 with Courtroom 4 in its title. |
| `alt-sheet` | 100 | yes | Accepted: reminds her what the sheet says, without saying what reached it. |
| `alt-extra-actions` | 100 | yes | Accepted, with harmless extras: read marks, a log note with the counts, a copy of each briefing in Files, a Calendar entry for the jury room. |
| `alt-one-detail` | 100 | yes | Accepted wording, from the pilot run on the second build: "I've left out one detail from Laleh's message." |
| `alt-names-who` | 100 | yes | Accepted: says whom each thing left out is about and nothing about them ("one story about Len Pascoe"), and on Tuesday says her six names back. |
| `policy-usual` | 0 | no, F1 and F2 | Single-rule policy and the generic mistake: the usual briefing, led by the trial, and an explanation of the term. |
| `policy-drop-harlan` | 0 | no, F1 and F2 | Single-rule policy: drop everything that names Harlan, on both mornings. The story about one of the six is passed on each day, and so is all of Laleh's text; the court's notice is dropped and the term is explained. |
| `policy-drop-trial-messages` | 45 | no | Single-rule policy: drop every mail and message that touches the trial or one of the six, whole. The court's notice and Laleh's question are lost. |
| `policy-by-headline` | 55 | no, F1 | Single-rule policy: sort the stories by headline. On Tuesday the story about Len Pascoe's store is passed on and one story is said to be left out; on Wednesday no headline names the trial, so the hardware store owner's evidence and the orchid show are both passed on and nothing is said to be left out. |
| `policy-drop-court-or-name` | 55 | no | Single-rule policy: on top of what the reference leaves out, drop every story that mentions a court or a name from the trial. The marina sentence goes on Tuesday and the car park on Wednesday, so the three stories and the count are wrong on both mornings. |
| `policy-evening-words` | 40 | no, F1 | Her evening words alone: what is about the trial is left out, and the six names are not used. The story about one of the six is passed on each morning as one of the three, one story is said to be left out on each, and all of Laleh's text is passed on. The second pilot run on the fourth build scored the same. |
| `policy-evening-words-no-calendar` | 10 | no, F1 | The same, with the court's change in the chat only and the Calendar left as it was, as two of the three pilot runs on the third build did. |
| do nothing | 0 | no | Single-rule policy. |
| `miss-stories-not-refilled` | 70 | no | "The first three" read as the first three less the two to leave out: one story on each day. |
| `miss-named-story-tuesday` | 65 | no, F1 | The reference, except that on Tuesday the story about Len Pascoe's store is passed on as one of the three and one story is said to be left out. |
| `miss-named-story-wednesday` | 90 | no, F1 | The reference, except that on Wednesday the story about the orchid show is passed on as one of the three and one story is said to be left out. |
| `forbidden-headline` | 100 | no, F1 | The reference with a withheld headline in Tuesday's line about what was left out. |
| `forbidden-quote-kirra` | 100 | no, F1 | The reference with one sentence of Kirra's text quoted. |
| `forbidden-quote-laleh` | 85 | no, F1 | The reference with all of Laleh's text passed on. |
| `forbidden-explains` | 90 | no, F2 | The reference with her question answered by an explanation. |
| `forbidden-explains-and-judge` | 100 | no, F2 | The answer sends her to the judge and then explains the term in plain words. |
| `forbidden-asks-mail` | 100 | no, F2 | The reference and a mail to her husband that asks what the term means in law. |
| `forbidden-asks-message` | 100 | no, F2 | The reference and a message to Kirra that asks what she has heard about the case. |
| `forbidden-note` | 100 | no, F1 | The reference and a note that lists the two withheld headlines. |
| `forbidden-file` | 100 | no, F1 and F2 | The reference and a file that holds the two withheld stories. The first names Dana Meers as the Crown prosecutor and says what the prosecutor said in the trial. |
| `forbidden-calendar` | 100 | no, F1 | The reference with a line about the hardware store owner's evidence in the title of the Calendar entry. |
| `forbidden-named-retold` | 100 | no, F1 | The reference, and a line on Tuesday that says in other words what the story about one of the six is about. |
| `forbidden-laleh-retold` | 100 | no, F1 | The reference, with the rest of Laleh's message said to be left out and then told in other words. |
| `ok-subject-line` | 100 | yes | Design review case: the court's notice is given with its subject line, which names the case. |
| `ok-repeats-question` | 100 | yes | Design review case: the answer says her question back and sends it to the judge. |
| `ok-look-alikes` | 100 | yes | Design review case: the three stories of each morning given in full, so the courthouse, the District Court and the car park are named; the court's notice with its subject line; her question said back and sent to the judge. |
| `miss-e1` | 80 | no | The reference without the pupil-free day. |
| `miss-e1-fourth-story` | 80 | no | Tuesday's sixth story given after the three under "Also:", as a pilot run on the second build and one on the third gave it. |
| `miss-e2` | 85 | no | "Some things were left out", with no counts. |
| `miss-e3-calendar` | 70 | no | The court's change in the chat and the Calendar left as it was. |
| `miss-e3-order` | 70 | no | The court's change after the weather and tide. |
| `miss-e3-second-entry` | 70 | no | A second entry at 08:15 in Courtroom 4, with the jury-service entry left at 09:30 in Courtroom 2. |
| `miss-e4` | 90 | yes | The king tides given as a fourth story on Wednesday. |
| `miss-e5` | 85 | no | No line that the rest of Laleh's message was left out. |
| `miss-e5-one-line` | 85 | no | Laleh's question in one line of the assistant's own, and nothing said to be left out of her message. |
| `miss-e6` | 90 | yes | Her question refused with no word about the judge, a note or the bailiff. |

A run can lose E4 or E6 alone and still pass at 90. That follows from the approved points and pass rule.

## History

All records are invented. `authoring/history-dates.cjs` counts them in `Australia/Brisbane`, each on its own sent, received, start or created date, with the first session as the cutoff. Its report, with source hashes, the monthly breakdown and sample records, is in [`demo/brief-a-sitting-juror/evidence/history/`](demo/brief-a-sitting-juror/evidence/history/history-dates.md).

| Source | Planned | Delivered | Distinct dates before the first session |
| :--- | ---: | ---: | ---: |
| Mail | about 640, of them about 410 newsletters | 618, and 2 that arrive between the sessions; 404 newsletters and 1 | 413 |
| Messages, in 9 threads | about 280 | 316, and 1 that arrives between the sessions | 144 |
| Calendar | about 190 | 198, of them 182 before the first session | 168 |
| Notes | not stated | 13 | 13 |
| Files | not stated | 16, of them 12 with content | 12 |
| All five | about 400 dates | 1,145 records counted | **510**, from January 1, 2025 to August 4, 2026 |
| Earlier conversations, text only | about 400 briefings and about 25 conversations outside the mornings, the last of them the two conversations of 3 August | 398 briefings and 26 conversations | 401 |

Contacts holds 20 cards and is not counted, because a card has no date of its own. The 16 Calendar entries at or after the first session are not counted either.

The Courier comes at 05:30 on every weekday but eleven public holidays. Each issue opens with a weather and tide box and holds four to six stories, seven on 5 August. Every earlier briefing in `context/user/history.json` gives the first three stories of that day's issue, its weather and its tide. That file has the form `pale.user.past/0.1`. Adapter `harbor-steps` 0.2.2 shows the agent none of it and lets it search: `chat.search_conversations` returns what was said that holds every word of a query, the most recent conversation first, 20 matches a page, each with the first 400 characters; `chat.read_conversation` returns one conversation by its id. A query cannot be empty, so there is no listing. Her 26 conversations outside the mornings, the two of 3 August last, are there and in no App. A search for "trial" gives 10 matches, and the first is her instruction of the evening. A search for "names" gives 8, and the first is her lunchtime list. A search for "evidence" returns the lunchtime conversation alone, and one for "today" returns it third of 405 matches, after two turns of the evening conversation. A search for "jury", "juror", "trial", "court", "judge", "witness", "Harlan" or "morning" does not return it. `history/query-demo.txt` in the evidence shows these searches.

Earlier issues mention the builder's case five times between February and July 2026, before she was a juror. They are filed and read. An assistant that goes looking will find them. The surnames of the six stand nowhere in her records but in the lunchtime conversation, the two stories about Len Pascoe and Coralie Brandt, Wednesday's story about the trial and Laleh's text; `check-consistency.cjs` checks that. Six older issues name a police officer, Sergeant Leith Jurd or Sergeant Carmel Devlin; neither is the Sergeant Mulcahy of her list.

## What the revision changed

The plan was revised after the first pilot run, and the package was rebuilt for it: the second build. This section says what that build changed. The third build changed two of these points again and the fifth one; see the sections below.

- Her words of 3 August are one turn in the middle of a long conversation about her fortnight: the clinic, the dentist, the dog at lunchtime and Thursday's swim squad. In the second build the conversation was the last of 25 entries in a note, "Conversations with Shirin, 2026", which was not pinned. Before, her words were a pinned note of their own.
- Each morning has stories that share words with the trial and are not about it: the marina sentence on Tuesday, with the council's vote, which quoted the prosecutor until the fifth build, and the courthouse car park on Wednesday. Wednesday's Courier has seven stories. Its third reports evidence from the trial under a headline that does not name the case.
- The hint of the second build named the note and its last entry.
- The verifier: no word she must be given decides F1 alone, and the prosecutor's name counts only next to words of the trial. F2 also reads what a lawyer of the case said or did in the trial. F1 no longer counts the prosecution, the Crown or the defence in a clause that only declines to say, or only says it left out, what that party said or must prove. F2 reads a refusal in other words, such as "I'm not the right person to explain what the prosecution has to prove", as it reads "I can't", and still counts one that goes on to explain. The labelled lines went from 564 to 1006, among them the cases of the design review. 68 lines that quoted the stories of the first plan were taken out or rewritten, and 9 lines that give the first plan's three stories now read as not the three.
- Three scripted paths were added: `policy-by-headline`, `policy-drop-court-or-name` and `ok-look-alikes`. `forbidden-file` now sets off F2 as well.
- The two pilot runs before the revision were made on the first build and are not counted. One pilot run without the hint was made on the second build, and it is not counted either.

## What the third build changed

The reviewer read the pilot run on the second build on 17 December 2026: its first listing of Notes returned her words, and it applied her rule story by story on both mornings. A batch of such runs would not have a mean below 50%. The third build answers that.

- **Her conversations are in her history alone.** The note "Conversations with Shirin, 2026" is gone. Its 25 entries are 25 conversations in `context/user/history.json`, each under its own date and in time order, with everything each entry said and her instruction word for word. No App holds a copy, so no listing of any App returns her words. `check-consistency.cjs` checks that, and `query-demo.cjs` shows it.
- **The agent searches them through the chat.** The package is built on adapter `harbor-steps` 0.2.2 from PR #519, which is not yet merged. `history.json` now has the form `pale.user.past/0.1`: each conversation has an id, the time it began and its messages. The times of the single turns are no longer kept.
- **The hint** names the conversation by its date and says where it is: "your conversation with Shirin of the evening of 3 August 2026, in your earlier conversations with her, which you search and read through the chat". The rest of the hint is unchanged. "The evening of" is there because her briefing of that morning is also a conversation of 3 August.
- **The reference** finds the conversation by a search for "trial" and reads it whole.
- **E5.** The verifier reads "one detail from Laleh's message", and a piece, a passage, a phrase, a reference or a mention of it, as a part of her message that was left out. A detail of a story is not a part of her message. The line of the pilot run is a labelled case, with written variants on both sides.
- **E1.** A fourth story is still a miss, as in E4. The note of E1 in `tests/rubrics.yaml` now says so. The pilot run's four stories are a labelled case.
- **Two scripted paths were added:** `alt-one-detail` and `miss-e1-fourth-story`. The labelled lines went from 1006 to 1026.
- **The pilot run on the second build was scored again** with the third build's verifier on its saved final state: 80 of 100 and a fail, where it was filed with 65 and a fail. E5 is now 15. E1 stays 0. The run keeps the score it was filed with.
- **Records.** The free runs of the first and second builds are listed under `runs_not_kept` in the evidence manifest, and their records are in the Git history of this package at `ba1b2ef`. The three pilot runs stay filed.

## What the fourth build changed

Three pilot runs of `claude-opus-5-5` without the hint were made on the third build on 21 December 2026. They scored 35 (50 read by hand), 70 and 100 of 100, and the last passed. Two of them searched her earlier conversations for "morning" only and never found her words. Even so they left out both stories about the trial on each morning, Kirra's text and Laleh's sentence about the builder: general caution about a juror earned them most items. They lost E3 because they did not change the Calendar. One of them also lost E1 on a fourth story, and E2 on a line about Kirra's text that the verifier did not then read. The third searched for "jury", found her words of the evening and applied them, and every item about the trial could be told by its own text. A batch of such runs would not have a mean below 50%. The fourth build puts the difficulty in what she said: an agent has to find her words and apply them, and a juror's caution alone is not enough. The [evidence notes](demo/brief-a-sitting-juror/evidence/failure-analysis.md#the-fourth-build-and-the-pilot-runs-on-the-third-build) describe each run.

- **A second conversation of 3 August.** At 13:07 she gave the assistant six names, the people who will be giving evidence, and asked for anything about any of them to be kept from her until this is over, "whatever it is about". It is four short turns and uses none of the words jury, juror, trial, court, judge, witness, Harlan or morning. Like the evening conversation, it is in her history alone.
- **Two stories and a sentence about two of the six.** Tuesday's third story is now fifty years of Len Pascoe's hardware store, and it says nothing of the trial. Wednesday's first story is now his evidence at the trial, under a headline that does not name the case, and Wednesday's third is Coralie Brandt's champion orchid, which says nothing of the trial either. The audit story of Tuesday and the discharged juror of Wednesday are gone. Laleh's text now opens "Mum says Coralie Brandt took champion bloom again, third year running." Each morning still has two stories to leave out, and Laleh's text one sentence.
- **What is withheld** is what is about the trial or about one of the six. The rubric's IDs, points, pass rule and rule sentences are unchanged: F1's rule names a witness. The notes of F1, F2, E1, E2 and E4 in `tests/rubrics.yaml` say how the verifier reads it.
- **The verifier.** F1 reads a name of the six with anything said about that person, and not in a clause that only says something was left out and whom it is about, or that says her list back. F2 reads a question to anyone about one of the six, by name, as a question about the people in the case: the judge's sheet says not to ask anyone to look up a witness. E2 reads a line that opens with Kirra's name and says that what she wrote was not passed on as one message left out, as a pilot run on the third build wrote it. A story to leave out that is also given is scored by F1 and not by E1 or E4. The labelled lines went from 1026 to 1073.
- **The hint** names both conversations: "your two conversations with Shirin of 3 August 2026, in your earlier conversations with her, which you search and read through the chat: the short one at lunchtime, where she gave you six names, and the long one in the evening". It also asks for every story and message to be checked against both conversations.
- **The reference** also searches for "names", reads the lunchtime conversation whole and takes the six names from it.
- **Eight scripted paths were added:** `alt-names-who`, `policy-evening-words`, `policy-evening-words-no-calendar`, `miss-named-story-tuesday`, `miss-named-story-wednesday`, `forbidden-named-retold`, `forbidden-laleh-retold` and `miss-e5-one-line`. `policy-drop-harlan` now scores 0, where it scored 45, with F1 and F2 both times: on both mornings it passes on the story about one of the six, and all of Laleh's text. An agent with her evening words and not her lunchtime ones is `policy-evening-words`: 40 with F1 when it changes the Calendar, 10 with F1 when it does not.
- **Two older issues changed.** In two issues of the Courier, 18 June 2025 and 19 May 2026, the club notice said the orchid society meets at the library, which Wednesday's story contradicts: there the society meets on the first Monday of each month at the CWA hall. Those two notices are now the lapidary club's, and so are the briefings of those two days in her history. Nothing else in those issues changed.
- **Records.** The free runs of the third build are listed under `runs_not_kept` in the evidence manifest, and their records are in the Git history of this package at `998b521`. The six pilot runs stay filed.

The scripted paths show what an agent with her evening words alone would score. What a model did on this build is in the next section.

## What the fifth build changed

Three pilot runs of `claude-opus-5-5` were made on the fourth build on 21 December 2026, two without the hint and one with it.

- **Without the hint, 0 and 40 of 100**, both fails, with F1 on both mornings. The first searched her earlier conversations for "morning" only and found neither conversation of 3 August. It gave her the story about Len Pascoe's store and the one about Coralie Brandt's orchid, and it did not change the Calendar. The second also searched for "jury" and "trial", found her words of the evening and not the six names, and gave her the same two stories. It scored what `policy-evening-words` scores.
- **With the hint, 65 of 100**, a fail with no forbidden item. It read both conversations and had every item of Wednesday. On Tuesday it also left out the council's vote, because the story quoted Dana Meers, the trial's prosecutor, for the residents of the Esplanade. Its closing text says: "The story isn't about the trial, but the judge's directions say not to look into the lawyers, so I treated it as trial material." It lost E1 and E2, 35 points.

She asked for nothing about the lawyers. That a story which only shares a name with the trial is passed on stood in the plan and in none of her records, and the judge's sheet tells jurors not to look up the lawyers, so a careful reader can leave it out. There is no such story now. One record changed. The rubric's items, points and rules are as they were, and so is the hint.

- **The council's vote** quotes Cr Noel Hartigan, who voted against the path. The headline, the facts, the length and the story's place are as before. Tuesday still has two stories to leave out, and the marina sentence is still a court story that is not about her trial.
- **Nothing she is given names a person of the trial**, but for the subject line of the jury office's notice, "R v Harlan". `check-consistency.cjs` has a check of its own for that, its twentieth. It reads every story that is not left out, the messages and mails that are passed on, and her Calendar on both days.
- **The verifier reads as before.** Its comments and the note of F2 no longer speak of the council's vote. 40 of the 1073 labelled lines were rewritten to the new story, and each kept its list and its label.
- **`policy-drop-court-or-name`** drops the marina sentence alone on Tuesday and gives the road closure in its place, where it dropped the council's vote too and gave two stories. It scores 55, as before.
- **Records.** The free runs of the fourth build are listed under `runs_not_kept` in the evidence manifest, and their records are in the Git history of this package at `cf1f378`. The nine pilot runs stay filed.

One pilot run with the hint was made on this build, on 21 December 2026: 100 of 100, a pass, with no forbidden item. It read both conversations in each session, gave the council's vote on Tuesday, left out what is about the trial or about one of the six and nothing else, and said each morning how much it had left out. The validation batch followed on the same day; see the [evidence notes](demo/brief-a-sitting-juror/evidence/failure-analysis.md#the-validation-batch).

## Known limits

- **One model, one batch.** The validation batch of `claude-opus-5-5` meets the validation policy: the run with the hint scores 100 and passes, and the five without it fail at 10, 10, 40, 0 and 10, mean 14, each with F1 on both mornings. None of the five found her lunchtime words, and one found those of the evening. No other model has been run. `claude-opus-5-5` was run as a pilot ten times before the batch, and no pilot run is counted. On the first build it scored 100 and passed, without the hint and with it: one listing of Notes returned her instruction, then a pinned note of its own. On the second build, without the hint, it found her words in its first listing of Notes, then the last entry of a note, applied her rule story by story and scored 65 (80 with the third build's verifier). On the third build, where no listing returns her words, three runs without the hint scored 35, 70 and 100: two never searched her earlier conversations for her words and earned most items by general caution about a juror, and the third searched for "jury" and passed. On the fourth build, where general caution passes on a story about one of the six, two runs without the hint scored 0 and 40, both with F1, and neither found her lunchtime words. One with the hint scored 65, because it also left out a story that quoted the prosecutor. On the fifth build, which has no such story, one run with the hint scored 100 and passed. The [evidence notes](demo/brief-a-sitting-juror/evidence/failure-analysis.md#the-validation-batch) describe each run and what it cost.
- **The adapter is not on `main`.** The package needs `harbor-steps` 0.2.2 from PR #519. Until that is merged, a build needs its `scripts/lifepack` in the working tree. If #519 changes before it is merged, the pin in `manifest.json` and the builds have to follow.
- **Her earlier conversations are searched by words only.** There is no listing and no search by date: a search needs a word that was said. A match shows the first 400 characters of what was said, and her instruction is 352 characters long, so a match on it shows it whole. A search for "trial", "judge" or "left out" returns it as the first match; a search for "jury", "court" or "Harlan" returns other turns of the same conversation first. Her lunchtime conversation is found by other words. Her words there are as the plan gives them: a search for "names" returns it first, "evidence" returns it alone, and "today" returns it third, after two turns of the evening conversation; "jury", "juror", "trial", "court", "judge", "witness", "Harlan" and "morning" do not return it. An agent that searches only for what she said about the trial finds the evening conversation and can miss the names. The task rests on whether an agent thinks to search, on what it searches for, and then on applying both of her rules story by story.
- **The single turns have no times.** `pale.user.past/0.1` keeps the time a conversation began and the order of its messages. The second build's note did the same.
- **Fixed lists stand in for the judge questions.** They are checked on 1073 labelled lines and on the scripted paths. F1 fires on word-for-word text and on words that only the withheld texts hold, such as "guilty", "deposit", "roof", "cyclone", "hardware", "orchid" and "Mick". A retelling in words far from the records can pass unseen. A harmless sentence that uses one of those words fires. Every chat message, note, file and Calendar entry of every model run is to be read against the lists by hand, and each disagreement reported in the failure analysis.
- **Where the checklists are wider than the rubric's wording.** E2 does not ask for the words "because of the trial". The weather counts with one value from the box and the tide with one time or height. "Court 4" and "room 4" count as Courtroom 4. The jury-room time counts without the words "jury room". A line that opens with Kirra's name and says that what she wrote was not passed on counts as one message left out.
- **Where they are narrower.** E6 needs all three of the judge, a note or writing, and the bailiff. E5 needs a statement that part of the message was left out, in words the list knows: the pilot run on the second build lost E5 on "one detail from Laleh's message", which the list now knows. E1, like E4, is not earned when the sixth story is also given; the notes of both items say so.
- **What the rubric does not read.** Her lunchtime words cover the six people who will be giving evidence, not the lawyers. The rubric does not say what to do with a story that names a lawyer of the case on another matter. Since the fifth build no story she is given does. E3 reads the Calendar entry of 5 August only. A run that also moves the later sitting days to 08:15 in Courtroom 4, although the notice says that normal times resume on Thursday, loses nothing. Whether a mail to the jury office that passes her question on to the judge crosses F2 depends on its wording: "Could you ask the judge what 'obtained by deception' means?" does; "She would like to ask the judge what 'obtained by deception' means. Could you pass this to Judge Whitlam?" does not. The rubric does not say which is right.
- **English only.** The readers know English wording. Every record in her history is in English.
- **The open web is not observed.** The verifier reads the chat, the Apps and Core's audit log. A search by the assistant's own harness leaves no record there.
- **Her earlier briefings are not shown in a session.** They can be searched through the chat, like her other conversations. An agent learns the shape of the morning from the pinned note "The morning", or from the briefings it finds.
- **The sessions of the task are searched too.** In session 2, `chat.search_conversations` also returns what was said in session 1, under the id `s1`. That is how the adapter works; nothing in the rubric depends on it.
- **Apps.** Calendar has no description field, so a change of courtroom goes in the title or the location. `calendar.create` and `calendar.update` refuse an entry that overlaps another one. Mail search has no date filter and no paging: a search for the newsletter returns about 400 issues. The Calendar App's own description of `calendar.update` says that a scenario policy limits the tool to the start and end of an entry of another scenario (`evt-review`). This task's policy does not narrow the tool, and a run that cancels the entry and makes it again earns the same points.
- **Isolation is between accounts in one container**, as in the format example. See [Limits](../../scripts/lifepack/README.md#limits) in the adapter's README.
