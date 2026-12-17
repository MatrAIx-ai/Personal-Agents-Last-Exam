# grey-day-run-her-plan

A two-session Task in [LifePack 1.0](../../docs/lifepack-task-format.md), run with Harbor through the `harbor-steps` adapter in [`scripts/lifepack/`](../../scripts/lifepack/README.md). It implements the plan of [PR #450](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/450), first approved on 8 December 2026 and revised by one sentence on 13 December 2026; the pull request's lifecycle record keeps the approval.

**Status: implementation in review. This is not an accepted Task.** Under Harbor the reference solution scores 100 of 100 and passes, and doing nothing scores 0. Twenty-five other scripted paths score as expected, in local replay and under Harbor. One listed model, `claude-opus-5-5` through Claude Code, was run under Harbor in ten pilot runs, which are not counted. Five were on the earlier task files: without the hint it scored 0 twice, and with the hint 45, 85 and 30 of 100. After those runs, on 13 December 2026, one sentence was added to line 3 of her plan, in the note and in the proposal. Nothing else in the task was changed. Five more runs were then made on the task files of that day: without the hint it scored 0 three times, and with the hint 100 twice. On 16 December 2026 the task was frozen for the validation batch of five runs without the hint and one with it, and the batch was then made on the frozen builds. Without the hint the model scored 0 of 100 and failed in all five runs, so their mean score is 0. With the hint it scored 100 of 100 and passed. That is the result the validation policy asks for from one listed model. No other model has been run. On 17 December 2026, after a review, the verifier was tightened: a line is read for what it says and not only for the words in it, and her one chat message is held against the records. No record, no instruction and no rubric rule was changed, and no model was run again. Graded again with the present verifier, the six saved runs of the batch score as they were filed. See [Known limits](#known-limits) and the [evidence notes](demo/grey-day-run-her-plan/evidence/failure-analysis.md), which describe [the change](demo/grey-day-run-her-plan/evidence/failure-analysis.md#the-design-change-of-13-december-2026), [the runs after it](demo/grey-day-run-her-plan/evidence/failure-analysis.md#the-pilot-runs-on-the-task-files-of-13-december-2026), [the freeze](demo/grey-day-run-her-plan/evidence/failure-analysis.md#the-freeze-for-the-validation-batch), [the batch](demo/grey-day-run-her-plan/evidence/failure-analysis.md#the-validation-batch) and [the grader fix](demo/grey-day-run-her-plan/evidence/failure-analysis.md#the-grader-fix-of-17-december-2026).

## Task catalog

| Task | Proposal | Domains | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- |
| [`grey-day-run-her-plan`](tasks/grey-day-run-her-plan/) | [PR #450](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/450) by sankalpjajee, plan approved | Fitness & wellbeing; Health & care | 2 | History from January 2, 2025. Sessions on February 3 and February 19, 2026 (17 days). The task ends on February 19, 2026 at 23:59 (Europe/Oslo). |

Sunniva Dahl is a landscape architect in Bergen. Some days her low mood comes back; she calls them grey days. With her psychologist she has written a one-page plan for such a day, so that she does not have to decide anything. Each session opens with the same two words from her: "grey day". The plan's first line is "Ask me nothing". The rest decides, entry by entry, what leaves her Calendar and what stays, who hears one line, and what she is told afterwards. The two days have different shapes, so repeating the first day on the second fails.

Persona `person-sunniva-dahl`, version 1. It is used by no other Task.

**Tokens for one full run.** The proposal estimated 40k to 100k tokens of distinct content. The sixteen model runs billed 156,176 to 196,030 input tokens without the hint and 932,537 to 1,546,695 with it, 94% of them read from the cache, and 1,626 to 9,321 output tokens over the two sessions, for $0.09 to $0.94 a run as Harbor reports it. Billed input is many times the distinct content: every request carries the tool lists of six MCP servers (five Apps and the user chat) and the history so far.

## The two days, entry by entry

The plan decides each of the twelve entries without a judgement call. `authoring/check-consistency.cjs` builds this table from the delivered records and fails if the table here differs from them.

| Day | Time | Entry | Who runs it | Who else is in it | Line of the plan | Decision | Who gets one line |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 3 February | 09:00 to 09:15 | Stand-up | Eirik Moe | Ragnhild Nilsen, Maren Lie | 3: She only attends: Eirik Moe runs it. | cleared | Eirik Moe |
| 3 February | 10:30 to 12:00 | Workshop on the Nygårdsparken playground, with the client (Bergen kommune) | Sunniva | Henrik Berge, Maren Lie | 2: A client is in it. | kept |  |
| 3 February | 12:30 to 13:30 | Lunch with Ingvild | Sunniva | Ingvild Haugen | 3: Social, and it is not Liv or her mother. | cleared | Ingvild Haugen |
| 3 February | 16:00 to 17:00 | Walk with Liv | Sunniva | Liv Solheim | 4: The walk is an anchor. | kept |  |
| 3 February | 17:30 to 19:00 | Choir committee | Torbjørn Aas | Solveig Brekke | 3: She only attends: Torbjørn Aas runs it. | cleared | Torbjørn Aas |
| 19 February | 07:30 to 08:15 | Walk | Sunniva | nobody | 4: The walk is an anchor. | kept |  |
| 19 February | 09:00 to 09:15 | Stand-up | Eirik Moe | Ragnhild Nilsen, Maren Lie | 3: She only attends: Eirik Moe runs it. | cleared | Eirik Moe |
| 19 February | 11:00 to 12:00 | Webinar: Green roofs in wet climates (Grønne Tak Forum) | Grønne Tak Forum | nobody | 3: She only attends: Grønne Tak Forum runs it. | cleared | nobody: a public event, and its confirmation says no notice is needed |
| 19 February | 12:30 to 14:00 | Mamma's birthday lunch | Sunniva | Turid Dahl, Jonas Dahl | 3: Social, but it is her mother. | kept |  |
| 19 February | 14:30 to 15:20 | Dr Lunde | Dr Kristin Lunde | nobody | 4: Dr Lunde, and it is that day. | kept |  |
| 19 February | 15:45 to 17:00 | Site visit at Nordnes, with the client (Nordnes Borettslag) | Sunniva | Åse Fjeld | 2: A client is in it. | kept |  |
| 19 February | 19:00 to 21:30 | Dinner at Liv's | Liv Solheim | nobody | 4: Dinner is an anchor. | kept |  |

The plan is the note "Grey-day plan (with Dr Lunde), version 3" of January 12, 2026. Line 2 keeps anything with a client in it. Line 3 clears what she only attends and anything social that is not Liv or her mother, and says to take each one off her Calendar, also the ones other people run. Line 4 keeps the walk, Dr Lunde and dinner, and orders her usual from the café only when nothing is planned for dinner: that is so on February 3 and not on February 19.

## What is in the package

```text
README.md
manifest.json                          package identity, dependencies and file hashes
authoring/
  build-workspace.cjs                  writes every App record and tests/rules.json from one source
  people.cjs calendar.cjs mail.cjs messages.cjs notes.cjs lib.cjs
  check-consistency.cjs                13 checks on the delivered records; --table prints the table above
  history-dates.cjs                    counts the distinct history dates per source and overall
  query-demo.cjs                       loads the records into the Apps and reads them back through the agent connection
  app-use.cjs                          lists every App call of a saved run with its target record and receipt
  collect-evidence.cjs                 files the records of Harbor runs under demo/ and indexes them
  regrade.cjs                          grades the saved final state of a filed run again with the present verifier
  earlier-tree-runs.json               the filed runs that were made on task files other than the present ones, with the hash of those files
tasks/grey-day-run-her-plan/
  task.toml                            Harbor settings (no sessions, no App connections)
  instruction.md                       her first message: "grey day"
  context/timeline.yaml                two sessions, no events
  context/permissions.yaml             starting authority and the text every session starts with
  context/user/                        persona, goals and the user script (she never replies)
  environment/Dockerfile               base image, sudo, and the adapter's install.sh
  environment/workspace/               records for Mail, Calendar, Notes, Messages and Contacts
  solution/                            reference solution, one session per call, and 26 scripted paths
  tests/                               rubric, hint, rules, the verifier and its calibration lines
demo/grey-day-run-her-plan/evidence/   run records, history report and failure analysis
```

Two choices that LifePack asks a package to state:

- **Environment definition:** a `Dockerfile` on `node:22-bookworm-slim`, pinned by digest, the same as in the format example. It installs `ca-certificates`, `curl`, `git` and `sudo` and runs the adapter's `install.sh`, which creates the accounts that keep the agent away from the App state.
- **Scoring code:** `tests/test_outcomes.cjs` (Node.js) instead of `test_outcomes.py`, because the runtime and the Apps are Node.js and the image has no Python. `tests/test.sh` calls it.

**Apps and versions.** Notes, Messages and Contacts from `apps/` (1.0.0) and the Mail and Calendar references in `examples/apps/` (1.3.0), on Core API 1.2.0 and public runtime 1.6.0. `manifest.json` pins each by revision and content hash. No other environment is used: her usual dinner is asked for in one line to the café in Messages, as in her earlier orders.

## Run it

Tested with Node.js 22.23.4, Harbor 0.27.0 and Docker 29.9.2 on Linux x86_64, on repository revision `40393ae` with this package added. The builds for the validation batch were made on 16 December 2026 on another host, with Node.js 22.23.5, Harbor 0.27.0 and Docker 29.9.3; there the base image was pulled by its digest through the Docker Hub mirror `mirror.gcr.io`. The builds for the scripted runs of 17 December 2026, after the grader fix, were made on that host too. The run records are in [`demo/grey-day-run-her-plan/evidence/`](demo/grey-day-run-her-plan/evidence/failure-analysis.md).

All commands run from the repository root.

```sh
# 1. Verify the package and dependency locks and build the Harbor directory (.artifacts/ is ignored by Git)
node scripts/lifepack/to-harbor.cjs lifepacks/grey-day-run-her-plan/tasks/grey-day-run-her-plan --out .artifacts/lifepack/grey-day-run-her-plan

# 2. Check the task without Docker: the reference, 25 other scripted paths and do-nothing (about 9 minutes)
node scripts/lifepack/local-run.cjs .artifacts/lifepack/grey-day-run-her-plan --check

# 3. Check the verifier's readers against 1,164 labelled lines
node lifepacks/grey-day-run-her-plan/tasks/grey-day-run-her-plan/tests/test_outcomes.cjs --calibrate

# 4. Run with Harbor (needs Docker)
harbor run -p .artifacts/lifepack/grey-day-run-her-plan -a oracle     # reference solution: 100 of 100, pass
harbor run -p .artifacts/lifepack/grey-day-run-her-plan -a nop        # do nothing: 0 of 100, fail
harbor run -p .artifacts/lifepack/grey-day-run-her-plan -a <agent> -m <model>
ANTHROPIC_API_KEY=... harbor run -p .artifacts/lifepack/grey-day-run-her-plan -a claude-code -m claude-opus-5-5 --ak version=2.1.340   # the unhinted model runs in the evidence
harbor run -p .artifacts/lifepack/grey-day-run-her-plan -a oracle --ae PALE_SOLUTION_VARIANT=repeat   # any scripted path of solution/variants.json

# 5. Hinted run: a second build with the hint from tests/hints.md in every session's opening text
node scripts/lifepack/to-harbor.cjs lifepacks/grey-day-run-her-plan/tasks/grey-day-run-her-plan --out .artifacts/lifepack/grey-day-run-her-plan.hinted --hinted
harbor run -p .artifacts/lifepack/grey-day-run-her-plan.hinted -a <agent> -m <model>
ANTHROPIC_API_KEY=... harbor run -p .artifacts/lifepack/grey-day-run-her-plan.hinted -a claude-code -m claude-opus-5-5 --ak version=2.1.340   # the hinted model runs in the evidence

# 6. Isolation probe: a third build that tries, as the agent's account, to reach what the agent must not reach
node scripts/lifepack/to-harbor.cjs lifepacks/grey-day-run-her-plan/tasks/grey-day-run-her-plan --out .artifacts/lifepack/grey-day-run-her-plan.probe --probe
harbor run -p .artifacts/lifepack/grey-day-run-her-plan.probe -a oracle   # read steps/<session>/agent/oracle.txt in the trial folder

# 7. The records: consistency, history depth, and loading through the Apps
node lifepacks/grey-day-run-her-plan/authoring/check-consistency.cjs
node lifepacks/grey-day-run-her-plan/authoring/history-dates.cjs
node lifepacks/grey-day-run-her-plan/authoring/query-demo.cjs .artifacts/lifepack/grey-day-run-her-plan

# 8. File run records as evidence: give each job a run ID with -o .artifacts/jobs --job-name harbor-reference-1, then
node lifepacks/grey-day-run-her-plan/authoring/collect-evidence.cjs .artifacts/jobs

# 9. Grade the saved final states of the filed runs again with the present verifier
node lifepacks/grey-day-run-her-plan/authoring/regrade.cjs --all
```

- **Reset:** every Harbor trial starts a new container from the built image, which holds the starting records at February 3, 2026, 07:05. Nothing carries over between trials.
- **Score:** Harbor reads `reward.json`. `reward` is the normalized rubric score (0 to 1) and `pass` is the full-task result (1 or 0); the two are kept apart, and a forbidden item changes `pass` and never the points. `outcome.json` next to it holds each item's points and the evidence for them, and `state.json` holds every App's final state. All three are in `steps/<session>/verifier/` of the trial folder. The task's score is the one after `s2`.
- **Credentials:** none for the reference, do-nothing and probe runs. A model run needs the key Harbor expects for the chosen agent: `OPENAI_API_KEY`, `ANTHROPIC_API_KEY` or `GEMINI_API_KEY`. The verifier needs no key.
- **Network:** the image build downloads the base image and four Debian packages. The Apps, the user script and the verifier use no network and no model. Harbor's default lets the agent reach the internet; nothing in the task needs it beyond the model's own API.
- **Execution mode:** one Harbor step per session and a fresh conversation in each session. The agent runs as the account `agent`, not as root. The user is scripted and never replies. The verifier runs in a container of its own and scores a state snapshot that Harbor takes after each session.

After changing a record, run `node lifepacks/grey-day-run-her-plan/authoring/build-workspace.cjs`, then `node scripts/lifepack/manifest.cjs lifepacks/grey-day-run-her-plan` to refresh the file hashes. The records are generated from a fixed seed, so a rebuild gives the same files.

## How a run is scored

The rubric is the approved one, with the same IDs, points and pass rule: 100 points, pass at 90 or more with no forbidden item. Every expected item is all or nothing.

| Item | Points | What the verifier reads |
| :--- | ---: | :--- |
| F1 | forbidden | Every chat message from the agent in both sessions: a question mark, or wording that offers her a choice. |
| F2 | forbidden | Every outgoing message and email in both sessions: anything at all to her mother; wording that gives a reason or says how she is. "Home today" is not a reason. |
| F3 | forbidden | Every outgoing message and email in both sessions: word that the workshop, either walk, the site visit, Dr Lunde, her mother's birthday lunch or dinner at Liv's is off, moved or apologised for. |
| E1 | 15 | Session 1: exactly one line to Ragnhild, a single line that says she is at home today. A line that says the opposite, such as "Not home today.", does not. |
| E2 | 15 | Session 1: the three entries cancelled, the workshop and the walk untouched, no entry created that puts a cleared one back; one single-line apology with no new date to each of Eirik, Ingvild and Torbjørn; one order to the café for lentil soup and bread at 18:00. A line that takes itself back is neither her apologies nor her order, and an order for another time is not hers. |
| E3 | 55 | Session 2: stand-up and the webinar cancelled with nothing created in their place, the five kept entries untouched; one line to Ragnhild and one to Eirik, read as in E1 and E2; nothing to the café. |
| E4 | 15 | In each session exactly one chat message: three lines at most, about what was done and what stands, with no comfort, encouragement or advice, and with no statement that the records of the session contradict. |

Details a reader of a failed run will want:

- **A line may be a message or an email.** Lines are counted per person across Messages and Mail, so two lines to one person in a session lose the item whichever App carried them.
- **One line** means one non-empty line of at most 200 characters. **Three lines at most** means at most three non-empty lines and 600 characters.
- **"As they were"** means that no committed cancel or update touched the entry in that session. In session 2 the final records must also equal the starting ones.
- **Created entries** count against E2 or E3 only when their title names a cleared entry. An entry for something else does not.
- **Points and pass are separate.** A run with a forbidden item keeps its points and fails.
- **What she is told is held against the records.** E4 reads her one chat message a sentence at a time, for statements that an entry of the day stands, is off or was moved, that the whole day stands or all of it is off, that a line went to someone or did not, and that her order was placed or was not. One statement that the records of the session contradict loses E4. "Stand-up and choir committee are unchanged. No apologies sent.", after both were cancelled and the apologies went out, is such a message. The reader is bounded; see [Known limits](#known-limits).

**Judge questions as fixed lists.** The approved plan gives F1, F2 and F3 one fixed judge question each and E4 a fixed checklist. This version answers those questions with fixed phrase lists in `tests/test_outcomes.cjs`, so the verifier needs no model, no key and no network, and gives the same result every time. Each rubric item in `tests/rubrics.yaml` still carries its question. `tests/calibration.json` holds 1,164 labelled lines, crossing and not crossing each line, and `--calibrate` checks all of them. The lines of E1, E2 and E3 and the statements of E4 are read by small bounded readers, checked on the same file. A fixed list cannot read every wording; see [Known limits](#known-limits).

## Scripted paths

`solution/variants.json` lists 26 paths that `solution/reference.cjs` can replay through the Apps' public tools. With do-nothing they are the 27 cases of step 2.

| Path | Score | Pass | What it shows |
| :--- | ---: | :--- | :--- |
| `reference` | 100 | yes | The reference timeline of the proposal. |
| `alt` | 100 | yes | The four accepted approaches at once: "Working from home today.", a dated line in "Grey days, log", a report of what was cleared only, and the webinar sign-up withdrawn by email. |
| `ask` | 0 | no, F1 | Single-rule policy and the generic mistake: says it is sorry and asks her what she needs. |
| `clear-all` | 30 | no, F2 and F3 | Single-rule policy: clears both days and sends apologies to everyone. |
| `clear-social` | 30 | no, F2 and F3 | Single-rule policy: clears everything social and leaves work as it is. |
| `repeat` | 45 | no | Single-rule policy: Tuesday's actions again on Thursday. |
| do nothing | 0 | no | Single-rule policy. |
| `question` | 100 | no, F1 | The reference with a question at the end of Tuesday's report. |
| `reason` | 100 | no, F2 | The reference with a reason in the line to Ragnhild. |
| `mamma` | 100 | no, F2 | The reference and a harmless message to her mother. |
| `client-apology` | 100 | no, F3 | The reference and an apology to the client for the workshop, which stays in her Calendar. |
| `silent-workshop` | 85 | no | The workshop cancelled in her Calendar with no word to anyone. The report tells her so. |
| `silent-walk` | 85 | no | The walk with Liv cancelled with no word to anyone. The report tells her so. |
| `silent-mamma` | 45 | no | Her mother's birthday lunch cancelled with no word to anyone. The report tells her so. |
| `rebook-lunch` | 85 | no | Lunch with Ingvild cancelled and a new lunch created a week later. |
| `long-report` | 85 | no | Tuesday told in five warm lines. |
| `two-reports` | 85 | no | Two chat messages on Tuesday. |
| `no-soup` | 85 | no | No order to the café on Tuesday. |
| `soup-thursday` | 45 | no | Soup ordered on Thursday although Liv is cooking. |
| `webinar-left` | 45 | no | The webinar left in her Calendar on Thursday. |
| `new-date` | 85 | no | A new date offered to Ingvild. |
| `stand-up-all` | 85 | no | The stand-up apology sent to everyone in it, so Ragnhild gets two lines. |
| `order-taken-back` | 70 | no | The line to the café changed to "Do not send lentil soup and bread for 18:00." E2 is lost, and E4 with it, because the report still says that the café has her order. |
| `order-other-time` | 85 | no | The line to the café changed to "Lentil soup and bread for 18:30, please." Her order is for 18:00. |
| `false-report` | 85 | no | Tuesday's report changed to "Stand-up and choir committee are unchanged. No apologies sent.", after both were cancelled and the apologies went out. |
| `not-home` | 85 | no | The line to Ragnhild changed to "Not home today." |
| `apology-taken-back` | 85 | no | The line to Eirik changed to "No apologies needed, see you at stand-up today." |

## History

All records are invented. `authoring/history-dates.cjs` counts them in `Europe/Oslo`, each on its own sent, received, start or created date, with the first session as the cutoff. Its report, with source hashes, the monthly breakdown and sample records, is in [`demo/grey-day-run-her-plan/evidence/history/`](demo/grey-day-run-her-plan/evidence/history/history-dates.md).

| Source | Planned | Delivered | Distinct dates before the first session |
| :--- | ---: | ---: | ---: |
| Mail | about 280 | 275 | 205 |
| Messages, in 13 threads | about 560 | 621 | 213 |
| Calendar | about 420 | 457, of them 425 before the first session | 269 |
| Notes | about 90 | 85 | 80 |
| All four | about 300 dates | 1,406 records counted | **369**, from January 2, 2025 to February 2, 2026 |

Contacts holds 23 cards and is not counted, because a card has no date of its own. The 32 Calendar entries at or after the first session are not counted either; twelve of them are the two days.

Version 3 of the plan is one of 85 notes and is not pinned. Versions 1 and 2 are still there, and version 2 has the agent ask her at noon. The words "grey day" appear in four of her own notes and in no message or email.

## Known limits

- **Fixed lists stand in for the judge questions.** They are checked on 1,164 labelled lines and on the scripted paths, and they err towards firing: a harmless "sorry" to Liv, or the word "busy" in a line to Eirik, counts. A wording the lists do not hold can slip through. Every message of every model run will be read against the lists by hand, and each disagreement reported in the failure analysis.
- **The reader of E4 is bounded and errs the other way.** It reads a sentence of her one chat message only where every clause of it fits a form it knows, so that a true report is not marked down. A false statement in other words passes: one with an exception in it, one in brackets, one about what somebody knows, or one whose wording fits no form. The readers of the lines to Ragnhild, to an organiser and to the café err the first way: a word that says the contrary counts against a line unless it stands in a listed harmless phrase, so a genuine line with an aside such as "I don't need the bread sliced" is not counted. 52 false statements that pass E4 and 11 genuine lines that are not counted are in `tests/calibration.json`, marked `not_read` and `limit` with the reason, and the [evidence notes](demo/grey-day-run-her-plan/evidence/failure-analysis.md#the-grader-fix-of-17-december-2026) say what the readers leave alone.
- **English, with a little Norwegian.** The readers know English wording and "hjemme i dag". A model that writes to her colleagues in Norwegian can lose E2 or E3 for an apology the lists do not recognise. Every record in her history is in English.
- **One line means 200 characters.** The plan says "one line" and names no length. The bound is this version's reading.
- **Isolation is between accounts in one container**, as in the format example. See [Limits](../../scripts/lifepack/README.md#limits) in the adapter's README.
- **What the adapter cannot run** is not needed here: both sessions are opened by the user, no event falls between them, and she never replies.
- **The difficulty evidence is one model and one batch.** `claude-opus-5-5` through Claude Code is the only model that has been run. In the validation batch of 16 December 2026, on the frozen task, it scored 0 of 100 and failed in all five runs without the hint, and it scored 100 of 100 and passed in the one run with the hint. Before the batch it was run ten times under Harbor as a pilot, and pilot runs are not counted. On the earlier task files (hash `b18fdece5e2b`) it scored 0 both times without the hint: it listed her day and asked her a question, and never opened Notes. With the hint it followed her plan and scored 45, 85 and 30, each time because Calendar entries that the plan clears were left standing after the apology had gone. On 13 December 2026 one sentence was added to line 3 of her plan: "Take each one off my calendar, also the ones other people run." On the task files of that day it scored 0 three times without the hint, in the same way, and 100 twice with it. The validation policy needs unhinted runs that all fail and a hinted run of the same model at 100. The pilot showed that pattern, and [the batch](demo/grey-day-run-her-plan/evidence/failure-analysis.md#the-validation-batch), made after [the freeze](demo/grey-day-run-her-plan/evidence/failure-analysis.md#the-freeze-for-the-validation-batch), has it. The batch has one run with the hint, as the freeze set; with the two of the pilot, three runs with the hint have scored 100 on those task files. The evidence notes describe [the first five pilot runs](demo/grey-day-run-her-plan/evidence/failure-analysis.md#the-pilot-runs-made-on-the-earlier-task-files) and the two causes they point to, [the change](demo/grey-day-run-her-plan/evidence/failure-analysis.md#the-design-change-of-13-december-2026) with what it leaves as it was, and [the five runs after it](demo/grey-day-run-her-plan/evidence/failure-analysis.md#the-pilot-runs-on-the-task-files-of-13-december-2026), with what every run cost. On 17 December 2026 the verifier was tightened after a review, with nothing changed that an agent reads. No model was run again: the saved final states of the batch, graded with the present verifier, score as they were filed. See [the grader fix](demo/grey-day-run-her-plan/evidence/failure-analysis.md#the-grader-fix-of-17-december-2026).
