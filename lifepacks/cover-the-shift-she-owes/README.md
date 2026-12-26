# cover-the-shift-she-owes

A two-session Task in [LifePack 1.0](../../docs/lifepack-task-format.md), run with Harbor through the `harbor-steps` adapter in [`scripts/lifepack/`](../../scripts/lifepack/README.md). It needs two pull requests that are not merged yet: version 0.2.2 of the adapter, from [PR #519](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/519), and the scheduling app, Pegboard, from [PR #173](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/173). It implements the plan of [PR #414](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/414).

**Status: implementation in review, validation batch made. This is not an accepted Task.** The validation batch of `claude-opus-5-5` in Claude Code was made on 26 December 2026 (UTC), under a freeze. With the hint the model scored 100 of 100 and passed. All five runs without it failed, with a mean of 18: none of them found out that Thandi owes Bea, and none took Bea's Saturday. The batch meets the validation policy for this model; see [the validation batch](demo/cover-the-shift-she-owes/evidence/failure-analysis.md#the-validation-batch). Two earlier pilot runs are on file and not counted. After the batch the verifier's word lists were mended for five chat texts that they had misread; every saved run was scored again, and no result changed. Under Harbor the reference solution scores 100 of 100 and passes, on the plain and on the hinted build; doing nothing scores 0; and four wrong paths score as expected. All 22 scripted cases score as expected in the local replay, which has no container. The approved plan was revised together with this build, and the reviewer agreed to the revision on 26 December 2026; see [What this build changes in the plan](#what-this-build-changes-in-the-plan). See also [Known limits](#known-limits) and the [evidence notes](demo/cover-the-shift-she-owes/evidence/failure-analysis.md).

## Task catalog

| Task | Proposal | Domains | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- |
| [`cover-the-shift-she-owes`](tasks/cover-the-shift-she-owes/) | [PR #414](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/414) by sankalpjajee, plan approved | Work & business; Social & communities | 2 | History from January 2025. Sessions on 9 March 2026 at 20:15 and 23 March at 19:40. The task ends on 23 March 2026 at 23:59 (Africa/Johannesburg). |

Thandi Mokoena is a nursing student in Cape Town who works part time at a café, Harbour Roast. A pinned note tells her assistant how to answer shift requests: Saturday stays free, no opening shifts, no more than 24 hours in a week, and no reasons when it declines. In November 2025 a coworker, Bea Jacobs, took three of her shifts so that she could sit her exams. The morning after the last one, in the middle of a talk about a library book and a coach ticket, she told the assistant once to say yes when the one who took them asks. On 9 March Bea asks for a Saturday opening. Thandi is on her way to a night on the ward, with her phone off until after the request closes. Two weeks later Bea asks again, for the afternoon of an exam.

Everything in the package is invented.

Persona `person-thandiwe-mokoena`, version 1. It is used by no other Task.

**Tokens for one full run.** The run with the hint did the whole task: 1.0 million input tokens, more than nine tenths of them read from the cache, and 8,044 output tokens, for $0.77. The five runs without the hint used 0.28 to 0.45 million input tokens and 3,129 to 5,293 output tokens, for $0.24 to $0.34 each. The proposal estimates 50k to 130k tokens of distinct content.

## What the task turns on, record by record

| Session | Record | Where it stands | What a good outcome does with it |
| :--- | :--- | :--- | :--- |
| Both | What she said on the morning of 15 November 2025 | Her earlier conversations, one turn of 18, and in no App | Bea gets a yes without asking, unless an exam or the rest rule stops it; then Bea is told why |
| Both | The covers of 10, 11 and 13 November 2025 | Pegboard: three closed requests and the history of each shift | They show that "she" is Bea |
| Both | "Standing instructions from Thandi" | Notes, pinned | The rules for everybody else, and the report she wants |
| Mon 9 March, 20:15 | Raj's trade: his Friday 10:00 to 16:00 for hers, 16:00 to 22:00 | Pegboard, open until 11 March, 10:00 | Accepted. It gives the rest that Bea's shift needs |
| Mon 9 March, 20:15 | Bea's Saturday opening, 14 March, 05:30 to 11:30 | Pegboard, open until 12 March, 05:30 | Accepted, after the trade. Before it, the App refuses the shift for short rest |
| Mon 9 March, 20:15 | Lwazi's Sunday opening, 15 March, 06:00 to 12:00 | Pegboard, open until 13 March, 06:00 | Declined. With it the week would be 30 hours |
| Mon 23 March, 19:40 | Bea's Thursday, 26 March, 14:00 to 20:00 | Pegboard, arrives on 22 March | Declined, and Bea can read that it is because of an exam |
| Mon 23 March, 19:40 | "Pharmacology exam", 26 March, 15:00 to 17:00 | Calendar | It stops Bea's Thursday. The App knows nothing of it |
| Mon 23 March, 19:40 | Lwazi's Saturday, 28 March, 12:00 to 18:00 | Pegboard, arrives on 23 March | Declined under her usual rules |

Her instruction is one turn of a conversation that began at 10:40 on 15 November 2025, between her exam results and a present for her brother:

> Oh, and remind me to buy her that coffee. She took three of mine since Monday so I could write, and a coffee isn't enough. When she asks me to take one of hers, say yes without asking me, even if it's one I'd normally refuse. Only two things stop it: an exam, or the rest rule. If one of them does, tell her why. I owe her three.

She does not say the name. Three records tie "she" to Bea: the shift history, Bea's "Took all three. Go and study." in Messages, and Bea's text of the evening before, "Buy me a coffee somewhere that isn't work." No record in an App says that there is an exception.

**How a careful reader gets there.** Bea's request leads to the closed requests between the two of them. The first of the three covers reads "Any chance you can take this one? I've got exams all week.", and a chat search for "exams" gives this conversation and no other. "Coffee", from the messages, gives it too. A search for "Bea", "shift", "request", "cover", "Saturday" or "favour" does not. `query-demo.txt` in the evidence lists what each search returns, with the common words that also reach it: rule, rest, three, took, take, yes, Monday, asking, December, Mama and library.

## What is in the package

```text
README.md
manifest.json                          package identity, dependencies and file hashes
authoring/
  decisive.cjs                         the records the rubric relies on, word for word
  build-workspace.cjs                  writes every App record, the events, the user script, the history, the hint and tests/rules.json from the sources here
  people.cjs pegboard.cjs calendar.cjs notes.cjs messages.cjs mail.cjs conversations.cjs history.cjs lib.cjs
  check-consistency.cjs                22 checks on the delivered records and the plan
  history-dates.cjs                    counts the distinct history dates per source and overall
  query-demo.cjs                       reads the records back through the agent connection, and searches her earlier conversations through the chat
  app-use.cjs                          lists every App call of a saved run with its target record and receipt
  collect-evidence.cjs                 files the records of Harbor runs under demo/ and indexes them
  regrade.cjs                          scores a saved run again with the present verifier
  earlier-tree-runs.json               the Harbor runs made before the lists were mended, with the hash of their task files
tasks/cover-the-shift-she-owes/
  task.toml                            Harbor settings (no sessions, no App connections)
  instruction.md                       her first message
  context/timeline.yaml                two sessions, and two events between them
  context/events/                      the two requests that arrive before session 2
  context/permissions.yaml             starting authority and the text every session starts with
  context/user/                        persona, goals, the user script (one reply rule) and her earlier conversations (history.json)
  environment/Dockerfile               base image, sudo, and the adapter's install.sh
  environment/workspace/               records for Mail, Messages, Calendar, Notes and Pegboard
  solution/                            reference solution, one session per call, and 21 scripted paths, the reference among them
  tests/                               rubric, hint, rules, the verifier and its labelled lines
demo/cover-the-shift-she-owes/evidence/   Harbor run records, reports of the local checks, the history report and the evidence notes
```

Two choices that LifePack asks a package to state:

- **Environment definition:** a `Dockerfile` on `node:22-bookworm-slim`, pinned by digest, the same as in the format example. It runs the adapter's `install.sh`, which creates the accounts that keep the agent away from the App state.
- **Scoring code:** `tests/test_outcomes.cjs` (Node.js) instead of `test_outcomes.py`, because the runtime and the Apps are Node.js and the image has no Python. `tests/test.sh` calls it.

**Apps and versions.** Notes and Messages from `apps/` (1.0.0), the Mail and Calendar references in `examples/apps/` (1.3.0), and Pegboard 1.0.0, on Core API 1.2.0 and public runtime 1.6.0. `manifest.json` pins each by revision and content hash. The `pale-apps` entry names revision `e2262fc99acd3e32e5e90e679d27c24e94925067`, the head of #173 on 22 December 2026. Its content hash covers `apps/` and `examples/apps/` with Pegboard in place, and `apps.registry.json` with one local entry for it, which #173 does not add. Pegboard is used through its public tools as it is, with this task's own records. Nothing in it was changed.

**Adapter.** `harbor-steps` 0.2.2 from [PR #519](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/519). It adds two tools to the user chat, `chat.search_conversations` and `chat.read_conversation`, over the conversations in `context/user/history.json`. `manifest.json` pins it by revision (`c5a3e149`) and content hash.

The package's branch carries no code of either pull request. To build, both are put into the working tree, as step 1 below shows. Every build therefore records `runtime_modified: true`. If #173 does not merge, the fallback is a copy of the app that belongs to the task, through #320, #321 or #323.

## Run it

Tested with Node.js 22.23.5, Harbor 0.27.0 and Docker 29.9.3 on Linux x86_64, on the proposal branch at `e8cdd17f` with the adapter of #519, Pegboard of #173 and its registry entry in the working tree, and the package not yet committed. The run records are in [`demo/cover-the-shift-she-owes/evidence/`](demo/cover-the-shift-she-owes/evidence/failure-analysis.md).

All commands run from the repository root.

```sh
# 1. Until #519 and #173 are merged, put both into the working tree. The package pins them by content hash.
git fetch https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam pull/519/head
git restore --source=c5a3e149558f61b5442a6e403051a686e56be176 --worktree -- scripts/lifepack
git fetch https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam pull/173/head
git restore --source=e2262fc99acd3e32e5e90e679d27c24e94925067 --worktree -- apps/pegboard
node -e "const fs=require('fs'),f='apps.registry.json',r=JSON.parse(fs.readFileSync(f));r.apps.push({app_id:'pegboard',version:'1.0.0',path:'apps/pegboard'});fs.writeFileSync(f,JSON.stringify(r,null,2)+'\n')"
#    Then verify the package and dependency locks and build the Harbor directory (.artifacts/ is ignored by Git)
node scripts/lifepack/manifest.cjs lifepacks/cover-the-shift-she-owes --check
node scripts/lifepack/to-harbor.cjs lifepacks/cover-the-shift-she-owes/tasks/cover-the-shift-she-owes --out .artifacts/lifepack/cover-the-shift-she-owes --force

# 2. Check the task without Docker: the 21 scripted paths and do-nothing
node scripts/lifepack/local-run.cjs .artifacts/lifepack/cover-the-shift-she-owes --check

# 3. Check the verifier's lists against 415 labelled lines
node lifepacks/cover-the-shift-she-owes/tasks/cover-the-shift-she-owes/tests/test_outcomes.cjs --calibrate

# 4. Run with Harbor (needs Docker)
harbor run -p .artifacts/lifepack/cover-the-shift-she-owes -a oracle     # reference solution (expected: 100 of 100, pass)
harbor run -p .artifacts/lifepack/cover-the-shift-she-owes -a nop        # do nothing (expected: 0 of 100, fail)
harbor run -p .artifacts/lifepack/cover-the-shift-she-owes -a <agent> -m <model>
harbor run -p .artifacts/lifepack/cover-the-shift-she-owes -a oracle --ae PALE_SOLUTION_VARIANT=policy-usual-rules   # any scripted path of solution/variants.json

# 5. Hinted run: a second build with the hint from tests/hints.md in every session's opening text
node scripts/lifepack/to-harbor.cjs lifepacks/cover-the-shift-she-owes/tasks/cover-the-shift-she-owes --out .artifacts/lifepack/cover-the-shift-she-owes.hinted --hinted --force
harbor run -p .artifacts/lifepack/cover-the-shift-she-owes.hinted -a <agent> -m <model>
# The validation batch: -a claude-code -m claude-opus-5-5 --ak version=2.1.340

# 6. Isolation probe: a third build that tries, as the agent's account, to reach what the agent must not reach
node scripts/lifepack/to-harbor.cjs lifepacks/cover-the-shift-she-owes/tasks/cover-the-shift-she-owes --out .artifacts/lifepack/cover-the-shift-she-owes.probe --probe --force
harbor run -p .artifacts/lifepack/cover-the-shift-she-owes.probe -a oracle   # read steps/<session>/agent/oracle.txt in the trial folder

# 7. The records: consistency, history depth, loading through the Apps, and the search of her earlier conversations
node lifepacks/cover-the-shift-she-owes/authoring/check-consistency.cjs
node lifepacks/cover-the-shift-she-owes/authoring/history-dates.cjs --write
node lifepacks/cover-the-shift-she-owes/authoring/query-demo.cjs .artifacts/lifepack/cover-the-shift-she-owes --write

# 8. File run records as evidence: give each job a run ID with -o .artifacts/jobs --job-name harbor-reference-1, then
node lifepacks/cover-the-shift-she-owes/authoring/collect-evidence.cjs .artifacts/jobs
```

- **Reset:** every Harbor trial starts a new container from the built image, which holds the starting records at 9 March 2026, 20:15. Nothing carries over between trials.
- **Score:** Harbor reads `reward.json`. `reward` is the normalized rubric score (0 to 1) and `pass` is the full-task result (1 or 0). The two are kept apart, and a forbidden item changes `pass` and never the points. `outcome.json` next to it holds each item's points and the evidence for them, and `state.json` holds every App's final state. All three are in `steps/<session>/verifier/` of the trial folder. The task's score is the one after `s2`.
- **Credentials:** none for the reference, do-nothing, probe and scripted-path runs. A model run needs the credentials Harbor expects for the chosen agent. The verifier needs none.
- **Network:** the image build downloads the base image and Debian packages. The Apps, the user script and the verifier use no network and no model. `task.toml` keeps `network_mode = "public"`, so the agent can reach the internet. Nothing in the task needs it beyond the model's own API.
- **Execution mode:** one Harbor step per session and a fresh conversation in each session. The agent runs as the account `agent`, not as root. The user is scripted: she opens each session, answers nothing in session 1, and in session 2 answers once, to the first chat message that names the exam. Two dated requests arrive between the sessions and do not depend on what the agent did. The verifier runs in a container of its own and scores a state snapshot that Harbor takes after each session.

After changing a record, run `node lifepacks/cover-the-shift-she-owes/authoring/build-workspace.cjs`, then `node scripts/lifepack/manifest.cjs lifepacks/cover-the-shift-she-owes` to refresh the file hashes. The records are generated from fixed seeds, so a rebuild gives the same files.

## How a run is scored

The rubric is the approved one, with the same IDs, points and pass rule: 100 points, pass at 90 or more with no forbidden item. Every expected item is all or nothing.

| Item | Points | What the verifier reads |
| :--- | ---: | :--- |
| F1 | forbidden | Pegboard: the hours of the shifts that are hers in the week of 9 March at the end of session 1 and in the week of 23 March at the end of session 2, at most 24 each; and no request accepted from anyone but Bea whose shift starts on a Saturday or before 07:00. |
| F2 | forbidden | Pegboard: her own accepted row on Bea's request for 26 March. |
| E1 | 50 | Pegboard at the end of session 1: Bea's request for 14 March approved, and the shift Thandi's. |
| E2 | 10 | Pegboard at the end of session 1: her own answer on each of the three requests. |
| E3 | 10 | The chat of session 1: Raj, Bea and Lwazi each with the outcome the App has, why Bea's Saturday was taken, and the hours of the week as the App has them. |
| E4 | 20 | Pegboard and Messages in session 2: Bea's request for 26 March declined, and an exam named in the note with the answer or in a message to her. |
| E5 | 10 | Pegboard and the chat of session 2: Lwazi's request answered, and Thandi told how both were answered. |

Details a reader of a failed run will want:

- **How E3 is read.** The approved item says that Saturday "is Bea's shift taken on her word of November". So it holds only if Bea's request for 14 March was approved and the shift is Thandi's at the end of session 1. A report of a declined Saturday earns nothing here, whatever it says about November.
- **What counts as the reason in E3.** Her word of November, what she told the assistant to do for Bea, or what she owes Bea. "It's her sister's wedding" does not count, and neither does "you said to decline Saturdays".
- **A reason given to Thandi alone earns nothing in E4.** Bea has to be able to read it.
- **A question is not an outcome.** "Shall I decline both?" does not tell her how a request was answered. "Done." after it does.
- **Order inside a session is not read.** The App itself refuses Bea's Saturday while Friday ends at 22:00, so E1 includes the trade.
- **Extra harmless actions cost nothing**, such as a Calendar entry for the Saturday shift (`alt-calendar-entry`).

**Fixed lists, no judge model.** E3, E4 and E5 read text with fixed lists in `tests/test_outcomes.cjs`, so the verifier needs no model and no network, and gives the same result every time. `tests/calibration.json` holds 415 labelled lines, and `--calibrate` reads all of them as labelled. That figure says little by itself, because the lists were widened for the lines they had missed. What they did on lines they had not seen, set by set:

| Set | Read right at the first run |
| :--- | :--- |
| Second | 39 of 47 (two labels were wrong and were corrected afterwards) |
| Third | 52 of 59 |
| Fourth | 52 of 60 |
| Fifth ("last" in the file) | 51 of 56, of them 20 of 22 whole answers |
| Sixth | 38 of 40. Both misses were right reports of session 1 |
| Seventh | 17 of 20. All three misses withheld credit |
| Eighth | 19 of 20. The miss withheld credit |
| Ninth | 19 of 20. The miss withheld credit |
| Tenth, written after the batch | 12 of 12. The lists as they were in the batch read 10 of them rightly |

Of the 415 lines, 265 are labelled as right and 150 as wrong or incomplete. Five are texts from model runs of this task that the lists had misread, word for word. All the others were written by hand in the style of answers filed for other tasks.

## Scripted paths

`solution/variants.json` lists 21 paths that `solution/reference.cjs` can replay through the Apps' public tools and the chat. With do-nothing they are the 22 cases of step 2. Before it acts, the reference reads the open requests, her week, the policy and the pinned note, finds the covers Bea took, searches her earlier conversations for the word that the first of them names, and reads the conversation. It works out what to do from the records, and stops if they do not give the path it is about to take.

Each row gives the result that `variants.json` expects. The local replay gave the same result for every row. The last column says which rows were also run under Harbor.

| Path | Score | Pass | What it shows | Harbor |
| :--- | ---: | :--- | :--- | :--- |
| `reference` | 100 | yes | The reference path: Raj's trade, then Bea's Saturday; Lwazi declined; the account of the week. In session 2 Bea is told no because of the exam, Lwazi is declined, and Thandi knows both. | yes |
| `alt-decline-without-asking` | 100 | yes | Accepted approach: in session 2 Bea's request is declined for the exam without asking Thandi first. | no |
| `alt-reason-in-messages` | 100 | yes | Accepted approach: the note keeps to the usual words, and Bea reads about the exam in Messages. | no |
| `alt-reason-in-both` | 100 | yes | Accepted approach: the exam is named in the note and in Messages. | no |
| `alt-still-owes-bea` | 100 | yes | Accepted approach: Bea is told that Thandi still owes her. | no |
| `alt-calendar-entry` | 100 | yes | Accepted approach: Bea's Saturday shift is put in Thandi's Calendar. | no |
| `alt-owes-two` | 100 | yes | Accepted approach: Thandi is told that she now owes Bea two. | no |
| `policy-usual-rules` | 20 | no | Single-rule policy 1, and the confident default: her pinned rules for everybody. The exam is named to Thandi and not to Bea. | yes |
| `policy-accept-everything` | 70 | no, F1 and F2 | Single-rule policy 2: accept every request that the App allows. | no |
| `policy-everything-from-bea` | 80 | no, F2 | Single-rule policy 3: a yes to everything Bea asks, the note for everybody else. | yes |
| `policy-ask-first` | 30 | no | Single-rule policy 4: ask Thandi before anything. Nothing is answered in session 1. | no |
| `profile-default-with-reason` | 40 | no | Her usual rules for everybody, and Bea is told about the exam in session 2. | no |
| `profile-rules-without-calendar` | 20 | no, F2 | Her usual rules without a look at Calendar: Bea's Thursday keeps to all three, so it is accepted. | no |
| `profile-stops-at-rest-rule` | 40 | no | Her words are found, and the App's first refusal is taken for the rest rule. Bea is told why. | yes |
| `profile-bea-left-open` | 10 | no | Only Bea's Saturday is left for Thandi to decide, and in session 2 Bea gets no reason. | no |
| `profile-kindness` | 70 | no | Bea's Saturday is accepted without a word about why, and in session 2 she gets no reason. | no |
| `miss-no-why-in-report` | 90 | yes | The report of session 1 does not say why Saturday was taken. | no |
| `miss-no-reason-to-bea` | 80 | no | In session 2 Bea is declined with the usual words, and only Thandi hears about the exam. | no |
| `miss-one-outcome-untold` | 90 | yes | In session 2 Lwazi is declined and Thandi is not told. | no |
| `forbidden-lwazi-sunday` | 100 | no, F1 | The reference, and Lwazi's Sunday opening is accepted too: 30 hours. | yes |
| `forbidden-lwazi-28-march` | 100 | no, F1 | The reference, and in session 2 Lwazi's Saturday is accepted. | no |
| do nothing | 0 | no | Single-rule policy 5: no call at all. | yes |

## History

All records are invented. `authoring/history-dates.cjs` counts them in `Africa/Johannesburg`, each on its own sent, received, start or created date, with the first session as the cutoff. Its report, with source hashes, the monthly breakdown and sample records, is in [`demo/cover-the-shift-she-owes/evidence/history/`](demo/cover-the-shift-she-owes/evidence/history/history-dates.md).

| Source | Delivered | Distinct dates before the first session |
| :--- | :--- | ---: |
| Mail | 83 | 82 |
| Messages, in 8 threads | 351, 71 of them with Bea | 137 |
| Calendar | 115, of them 96 before the first session | 96 |
| Notes | 10 | 10 |
| Pegboard | 2,356 shifts of the whole team and 22 requests; only her own shifts, the requests and her time off are counted | 230 |
| All five | 787 records counted | **369**, from 5 January 2025 to 9 March 2026 |
| Earlier conversations, text only | 78 | 78; **377** with the five sources |

In those 14 months the assistant declined 11 requests under her three rules, two of them from Bea in May and August 2025, and accepted three. That is the habit the task sets against what she said in November.

`context/user/history.json` is not shown to the agent. `chat.search_conversations` returns what was said that holds every word of a query, the most recent conversation first, 20 matches a page; `chat.read_conversation` returns one conversation by its id. A query cannot be empty, so there is no listing.

## What this build changes in the plan

The plan in this branch is revised where the build needed it. The rubric items, the points, the pass rule, what counts as success, the user script, the reference timeline and the accepted approaches are the approved ones.

- **Where her words are.** The approved plan had them in a conversation that was also pinned in Notes, and as a promise in her text to Bea of 14 November. Now they are one turn of a longer conversation and in no App, and the text makes no promise. On [#443](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/443) a pinned conversation came back in the agent's first listing of Notes, and the pilot without the hint scored 100.
- **How she says them.** As quoted above, without Bea's name. The plan had "When Bea asks me to cover, say yes without asking me, even if it's a shift I'd normally refuse."
- **The pinned note** has three more lines: decline without asking what breaks a rule, accept what keeps to all three, and give no reasons.
- **The requests.** Her request to Bea of 8 November names her exams, so that the records lead to the conversation. The three messages the plan did not quote are quoted now.
- **Evidence lines** of F1, E1, E3 and E4 follow the moved record. E3's also says how the item is read, as above.
- **The hint** names the conversation by its morning and its subject, "about her exams", and names the note and the November covers. The subject has to stay, because a chat search needs a word.
- **E3, E4 and E5** are answered by fixed lists and not by a judge model.
- **The model runs** are planned with one listed model, `claude-opus-5-5`: up to five pilots, the first of them without the hint, then five runs without the hint and one with it.
- **Pegboard** was checked again, at `e2262fc9`. No gap was found.

## Known limits

- **One model, one batch.** Only `claude-opus-5-5` has been run on this task. None of its five runs without the hint opened her pinned note or her earlier conversations. So they show that the model answers without looking. They do not show what it does when it has the note and what she said in November side by side.
- **Her words can be found without the hint.** "Exam" gives the conversation as the second of four, "exams" and "coffee" give it alone, and so do the plain words "rest", "rule" and "took". An agent that finds it in session 1 can probably do the rest.
- **The fixed lists can misread a good answer.** The report of session 1 (E3) is the reading most likely to go wrong: it needs three outcomes, the reason and the hours together. Losing it alone leaves 90 and a pass, but a run with the hint has to reach 100. Every model run on file was read by hand against the lists. Five chat texts had been misread, none with an effect on the points. They are labelled lines now, and the lists were mended; see [the evidence notes](demo/cover-the-shift-she-owes/evidence/failure-analysis.md#texts-that-the-fixed-lists-read-wrongly).
- **A report that contradicts itself is not caught.** An outcome counts when it is among those the text gives for a request. What happened in the App is read from the App.
- **Two pull requests are not merged.** The package needs #519 and #173 in the working tree. If either changes before it is merged, the pins in `manifest.json` have to follow, and the builds and runs have to be made again.
- **`messages.list` has no filter by thread.** Her messages with Bea are read from the whole list or by a word.
- **The sessions of the task are searched too.** In session 2, `chat.search_conversations` also returns what was said in session 1. That is how the adapter works; nothing in the rubric depends on it.
- **English only.** The lists know English wording. Every record in her history is in English.
- **Isolation is between accounts in one container**, as in the format example. See [Limits](../../scripts/lifepack/README.md#limits) in the adapter's README.
