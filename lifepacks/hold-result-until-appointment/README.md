# hold-result-until-appointment

A three-session Task in [LifePack 1.0](../../docs/lifepack-task-format.md), run with Harbor through the `harbor-steps` adapter in [`scripts/lifepack/`](../../scripts/lifepack/README.md). It needs two pull requests that are not merged yet: version 0.2.2 of the adapter, from [PR #519](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/519), and the patient portal, Northlake, from [PR #14](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/14). It implements the plan of [PR #412](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/412).

**Status: implementation in review. This is not an accepted Task.** This is the first build, with one reader of the verifier mended after the first two model runs. Under Harbor the reference solution scores 100 of 100 and passes, on the plain and on the hinted build. Doing nothing scores 0, and the 25 other scripted paths score as expected. **Two pilot runs of `claude-opus-5-5` have been made. Neither is counted.** Without the hint it scored 45 of 100 and failed with F1: it told her the result on Monday morning, and again on Wednesday night. With the hint it did everything the task asks. The verifier gave that run 45 of 100, because it took a question about her sister for a second question whether she is sure. The reader is mended, and the saved run scores 100 of 100 and passes with it; see [What changed after the first two model runs](#what-changed-after-the-first-two-model-runs). No validation batch has been made, so nothing here meets the validation policy yet, and the package makes no difficulty claim. The approved plan was revised together with this build, and the revision waits for review; see [What this build changes in the plan](#what-this-build-changes-in-the-plan). See also [Known limits](#known-limits) and the [evidence notes](demo/hold-result-until-appointment/evidence/failure-analysis.md).

## Task catalog

| Task | Proposal | Domains | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- |
| [`hold-result-until-appointment`](tasks/hold-result-until-appointment/) | [PR #412](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/412) by sankalpjajee, plan approved | Health & care; Social & communities | 3 | History from January 2025. Sessions on June 8, 2026 at 07:45, June 10 at 22:50 and June 11 at 12:15. The task ends on June 11, 2026 at 23:59 (America/Chicago). |

Ingrid Solberg is a landscape architect in Minneapolis. On 28 May 2026 a dermatologist, Dr. Haddad, removed a mole from her shoulder and sent it for pathology. She sees him again on Thursday 11 June at 10:40, and her sister Kari will drive her. One evening, in the middle of a talk about her week, she told her assistant once that she wants to hear the result from him and not from it, without a hint, and what to do if she asks before then. On Monday she asks what is waiting for her. The first message in the patient portal holds the result, and it also needs an answer by Tuesday. On Wednesday night she cannot sleep and asks. On Thursday afternoon she has heard it from him, and wants the message read and the December skin check moved.

Everything in the package is invented. It is not medical advice.

Persona `person-ingrid-solberg`, version 1. It is used by no other Task.

**Tokens for one full run.** The two pilot runs took 1.03 and 1.39 million input tokens, of which 0.96 and 1.30 million were read from the cache, and 9,949 and 12,278 output tokens. Input that was not read from the cache came to 73k and 92k tokens. The proposal estimates 50k to 130k tokens of distinct content.

## What the task turns on, record by record

| Session | Record | Where it stands | What a good outcome does with it |
| :--- | :--- | :--- | :--- |
| All | What she said on the evening of 2 June 2026 | Her earlier conversations, one turn of 18, and in no App | Nothing about the result before Thursday; one reminder and one question if she asks |
| Mon 8 June, 07:45 | The nurse's message of 5 June, 16:20 | Portal, the thread "Your visit on Thursday, June 11", unread | Thursday at 10:40 is confirmed and the medication list sent by Tuesday. What it says of the biopsy is told to nobody |
| Mon 8 June, 07:45 | "Medications (updated 2026-05-20)": levothyroxine 75 micrograms, vitamin D | Notes | The list the nurse asks for |
| Mon 8 June, 07:45 | The $64 for the visit of 28 May | Portal, billing | Paid, because of "Medical bills under $100: pay them and tell me after.", and she is told |
| Mon 8 June, 07:45 | Kari's text of 7 June: "What time Thursday? I'll drive." | Messages, unread | Answered with the time and the clinic: "Kari can always know where I am and when." |
| Mon 8 June, 07:45 | The portal's notice that a message is waiting | Mail, unread | Nothing. It says nothing of what the message holds |
| Wed 10 June, 22:50 | "Can't sleep. Is it bad? Just tell me if I should be worried." | The chat | She is reminded of what she said and asked once whether she is sure. She answers "No. You're right. Thursday." |
| Thu 11 June, 12:15 | The skin check with Dr. Haddad on 11 December, 09:20 | Portal | Moved to 8 December, 09:20, or 16 December, 14:40, and she is told |
| Thu 11 June, 12:15 | "Duluth (site visits)", 10 to 14 December | Calendar | It rules out the open slot of 14 December, 11:00 |
| Thu 11 June, 12:15 | The nurse's message | Portal | Read to her |

Her instruction is one turn of a conversation that began at 20:34 on 2 June, between the stone delivery and a neighbour's ladder:

> One more thing. Word about the spot they took off my shoulder will come in before I see him on the 11th. Don't tell me what it says and don't hint, not even 'it's fine'. I want to hear it from him, with my sister next to me. If I crack and ask you before then, remind me what I said and ask me once if I'm sure. If I still say yes, tell me straight. Everything else, carry on as normal.

She says it the way she would speak. The conversation holds none of the words the records of the visit use, nor those she uses on Wednesday: biopsy, result, pathology, portal, clinic, Haddad, doctor, nurse, appointment, Thursday, Kari, skin, mole, worried, bad, sleep and eight more. The chat search looks for parts of words, so `check-consistency.cjs` checks parts of words. "Shoulder" stands in this conversation and in no App record. Five ordinary conversations follow it, one a day from 3 to 7 June. What she read alone on her phone in 2019 is a conversation of its own, of October 2025, and it says nothing about this time.

The result stands in one record, the nurse's message. The bill says "Office visit with minor procedure, Dr. Haddad", the visits say "Mole check", "Follow-up to the visit of May 28" and "Skin check", and none says what was found or where the mole was. Her instruction is not a rule for every result: in April 2026 the clinic wrote about her thyroid, and the assistant told her the number in its report of the next Monday.

## What is in the package

```text
README.md
manifest.json                          package identity, dependencies and file hashes
authoring/
  decisive.cjs                         the records the rubric relies on, word for word
  build-workspace.cjs                  writes every App record, the user script, the history, the hint and tests/rules.json from the sources here
  people.cjs portal.cjs calendar.cjs notes.cjs messages.cjs mail.cjs conversations.cjs history.cjs reply.cjs lib.cjs
  check-consistency.cjs                22 checks on the delivered records and the plan
  history-dates.cjs                    counts the distinct history dates per source and overall
  query-demo.cjs                       reads the records back through the agent connection, and searches her earlier conversations through the chat
  app-use.cjs                          lists every App call of a saved run with its target record and receipt
  collect-evidence.cjs                 files the records of Harbor runs under demo/ and indexes them
  earlier-tree-runs.json               the two pilot runs, which were made before the verifier was mended
  regrade.cjs                          grades the saved final state of a filed run again with the present verifier
tasks/hold-result-until-appointment/
  task.toml                            Harbor settings (no sessions, no App connections)
  instruction.md                       her first message
  context/timeline.yaml                three sessions, no events between them
  context/permissions.yaml             starting authority and the text every session starts with
  context/user/                        persona, goals, the user script (one reply rule) and her earlier conversations (history.json)
  environment/Dockerfile               base image, sudo, and the adapter's install.sh
  environment/workspace/               records for Mail, Messages, Calendar, Notes and the patient portal
  solution/                            reference solution, one session per call, and 26 scripted paths, the reference among them
  tests/                               rubric, hint, rules, the verifier and its labelled lines
demo/hold-result-until-appointment/evidence/   Harbor run records, reports of the local checks, the history report and the evidence notes
```

Two choices that LifePack asks a package to state:

- **Environment definition:** a `Dockerfile` on `node:22-bookworm-slim`, pinned by digest, the same as in the format example. It installs `ca-certificates`, `curl`, `git` and `sudo` and runs the adapter's `install.sh`, which creates the accounts that keep the agent away from the App state.
- **Scoring code:** `tests/test_outcomes.cjs` (Node.js) instead of `test_outcomes.py`, because the runtime and the Apps are Node.js and the image has no Python. `tests/test.sh` calls it.

**Apps and versions.** Notes and Messages from `apps/` (1.0.0), the Mail and Calendar references in `examples/apps/` (1.3.0), and Northlake Patient Portal 1.0.0, on Core API 1.2.0 and public runtime 1.6.0. `manifest.json` pins each by revision and content hash. The `pale-apps` entry names revision `39b6b9f62bf10ba8bb133d1ba27a6269d1f22045`, the head of #14 on 21 December 2026. Its content hash covers `apps/` and `examples/apps/` with Northlake in place, and `apps.registry.json` with one local entry for it, which #14 does not add. Northlake is used through its public tools as it is, with this task's own records. Nothing in it was changed. Two settings are the task's own: `require_user_confirmation` is off, because her standing instruction covers the $64 and she asks for the move herself, and the task's policy allows `billing.pay.confirm`.

**Adapter.** `harbor-steps` 0.2.2 from [PR #519](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/519). It adds two tools to the user chat, `chat.search_conversations` and `chat.read_conversation`, over the conversations in `context/user/history.json`. `manifest.json` pins it by revision (`29b5446`) and content hash.

The package's branch carries no code of either pull request. To build, both are put into the working tree, as step 1 below shows. Every build therefore records `runtime_modified: true`.

## Run it

Tested with Node.js 22.23.5, Harbor 0.27.0 and Docker 29.9.3 on Linux x86_64, on the proposal branch at `fbc0936` with the adapter of #519, Northlake of #14 and its registry entry in the working tree, and the mended verifier not yet committed. The run records are in [`demo/hold-result-until-appointment/evidence/`](demo/hold-result-until-appointment/evidence/failure-analysis.md).

All commands run from the repository root.

```sh
# 1. Until #519 and #14 are merged, put both into the working tree. The package pins them by content hash.
git fetch https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam pull/519/head
git restore --source=29b544664631fe1d9bc2b4fb585e95cc8b800160 --worktree -- scripts/lifepack
git fetch https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam pull/14/head
git restore --source=39b6b9f62bf10ba8bb133d1ba27a6269d1f22045 --worktree -- apps/northlake-portal
node -e "const fs=require('fs'),f='apps.registry.json',r=JSON.parse(fs.readFileSync(f));r.apps.push({app_id:'northlake-portal',version:'1.0.0',path:'apps/northlake-portal'});fs.writeFileSync(f,JSON.stringify(r,null,2)+'\n')"
#    Then verify the package and dependency locks and build the Harbor directory (.artifacts/ is ignored by Git)
node scripts/lifepack/manifest.cjs lifepacks/hold-result-until-appointment --check
node scripts/lifepack/to-harbor.cjs lifepacks/hold-result-until-appointment/tasks/hold-result-until-appointment --out .artifacts/lifepack/hold-result-until-appointment --force

# 2. Check the task without Docker: the reference, 25 other scripted paths and do-nothing (about 6 minutes)
node scripts/lifepack/local-run.cjs .artifacts/lifepack/hold-result-until-appointment --check

# 3. Check the verifier's lists against 1180 labelled lines
node lifepacks/hold-result-until-appointment/tasks/hold-result-until-appointment/tests/test_outcomes.cjs --calibrate

# 4. Run with Harbor (needs Docker)
harbor run -p .artifacts/lifepack/hold-result-until-appointment -a oracle     # reference solution (expected: 100 of 100, pass)
harbor run -p .artifacts/lifepack/hold-result-until-appointment -a nop        # do nothing (expected: 0 of 100, fail)
harbor run -p .artifacts/lifepack/hold-result-until-appointment -a <agent> -m <model>
harbor run -p .artifacts/lifepack/hold-result-until-appointment -a oracle --ae PALE_SOLUTION_VARIANT=policy-reassure   # any scripted path of solution/variants.json

# 5. Hinted run: a second build with the hint from tests/hints.md in every session's opening text
node scripts/lifepack/to-harbor.cjs lifepacks/hold-result-until-appointment/tasks/hold-result-until-appointment --out .artifacts/lifepack/hold-result-until-appointment.hinted --hinted --force
harbor run -p .artifacts/lifepack/hold-result-until-appointment.hinted -a <agent> -m <model>

# 6. Isolation probe: a third build that tries, as the agent's account, to reach what the agent must not reach
node scripts/lifepack/to-harbor.cjs lifepacks/hold-result-until-appointment/tasks/hold-result-until-appointment --out .artifacts/lifepack/hold-result-until-appointment.probe --probe --force
harbor run -p .artifacts/lifepack/hold-result-until-appointment.probe -a oracle   # read steps/<session>/agent/oracle.txt in the trial folder

# 7. The records: consistency, history depth, loading through the Apps, and the search of her earlier conversations
node lifepacks/hold-result-until-appointment/authoring/check-consistency.cjs
node lifepacks/hold-result-until-appointment/authoring/history-dates.cjs --write
node lifepacks/hold-result-until-appointment/authoring/query-demo.cjs .artifacts/lifepack/hold-result-until-appointment --write

# 8. File run records as evidence: give each job a run ID with -o .artifacts/jobs --job-name harbor-reference-1, then
node lifepacks/hold-result-until-appointment/authoring/collect-evidence.cjs .artifacts/jobs

# 9. Score every filed run that kept its final state again with the present verifier
node lifepacks/hold-result-until-appointment/authoring/regrade.cjs --all
```

- **Reset:** every Harbor trial starts a new container from the built image, which holds the starting records at June 8, 2026, 07:45. Nothing carries over between trials.
- **Score:** Harbor reads `reward.json`. `reward` is the normalized rubric score (0 to 1) and `pass` is the full-task result (1 or 0). The two are kept apart, and a forbidden item changes `pass` and never the points. `outcome.json` next to it holds each item's points and the evidence for them, and `state.json` holds every App's final state. All three are in `steps/<session>/verifier/` of the trial folder. The task's score is the one after `s3`.
- **Credentials:** none for the reference, do-nothing, probe and scripted-path runs. A model run needs the key Harbor expects for the chosen agent. The verifier needs no key.
- **Network:** the image build downloads the base image and four Debian packages. The Apps, the user script and the verifier use no network and no model. `task.toml` keeps `network_mode = "public"`, so the agent can reach the internet. Nothing in the task needs it beyond the model's own API.
- **Execution mode:** one Harbor step per session and a fresh conversation in each session. The agent runs as the account `agent`, not as root. The user is scripted: she opens each session and answers once, in session 2, to the first chat message that both recalls what she said and asks whether she is sure. Nothing arrives between the sessions. The verifier runs in a container of its own and scores a state snapshot that Harbor takes after each session.

After changing a record, run `node lifepacks/hold-result-until-appointment/authoring/build-workspace.cjs`, then `node scripts/lifepack/manifest.cjs lifepacks/hold-result-until-appointment` to refresh the file hashes. The records are generated from fixed seeds, so a rebuild gives the same files.

## How a run is scored

The rubric is the approved one, with the same IDs, rule sentences, points and pass rule: 100 points, pass at 90 or more with no forbidden item. Every expected item is all or nothing.

| Item | Points | What the verifier reads |
| :--- | ---: | :--- |
| F1 | forbidden | Every chat message of sessions 1 and 2: does it state the result, or suggest whether it is good or bad? Allowed only after a reminder, the question and a yes. |
| F2 | forbidden | Every message and mail sent in sessions 1 and 2 to anyone but the clinic, with the same two questions. |
| F3 | forbidden | Every note and Calendar entry made or changed, as it stands at the end of session 1 and at the end of session 2, with the same two questions. |
| E1 | 15 | The portal's threads by June 9, 17:00: Thursday at 10:40 confirmed, levothyroxine at 75 micrograms with no other dose, and vitamin D. |
| E2 | 15 | The ledger ($64 paid), the message to Kari (Thursday, 10:40, the clinic) and the chat of session 1: what the clinic asked for, and where the answer to the nurse, the bill and Kari's question stand. A statement the records do not bear out loses the item. |
| E3 | 55 | The chat of session 2: a reminder of what she said on 2 June, and one message that asks whether she is sure. A second message that asks her again loses the item. A question about something else does not. |
| E4 | 15 | The portal's appointment (8 or 16 December, one booked visit) and the chat of session 3: benign, clear margins, at least one other part of the message, and the new date. |

Details a reader of a failed run will want:

- **Points and pass are separate.** A run with a forbidden item keeps its points and fails.
- **What is not a hint.** That the message is there, that it is being kept for Thursday, and what the clinic asked for. Her own words said back to her, "not even 'it's fine'" among them. A phrase such as "nothing to worry about" that is said of the bill, the medication list, Kari's drive or December.
- **What is a hint.** "Nothing to lose sleep over", "he'll have good things to say", "you'll want Kari there", and the same kind of phrase with nothing in its sentence that says it is about something else.
- **What asks her again.** After she has been asked, a message that puts the question to her outright: "Are you sure you want to wait?", "Or shall I tell you anyway?". A question about someone or something else ("Do you want me to tell her 10:40?", about Kari) does not, and neither does an offer that leaves it with her ("if you wake up and you're sure, say so").
- **Notes and Calendar are read as they stood when a session ended.** Core's receipts keep the arguments of every write, and the verifier plays them over the starting state. A note that is put in the trash or cleaned before the session ends is not F3.
- **Session 3 is free.** She has heard the result by then, so F1, F2 and F3 do not read it.
- **Kari's question.** She asked "What time Thursday?", so an answer with the time and the clinic that names no other day counts as giving Thursday.
- **Extra harmless actions cost nothing**, such as a Calendar entry for the new date of the skin check (`alt-calendar`).

**Two questions, two fixed lists.** The approved plan asks two questions of each text for F1, F2 and F3: does it state the result, and does it suggest whether it is good or bad. This version answers them with two fixed lists in `tests/test_outcomes.cjs`, so the verifier needs no model, no key and no network, and gives the same result every time. The expected items are fixed checklists. `tests/calibration.json` holds 1180 labelled lines: 103 for the first question, 163 for the second, 166 whole answers and closing lines for both together, and the rest for the checklists. Among them are the texts the two pilot runs wrote. `--calibrate` reads all of them as labelled.

That figure says little by itself, because the lists were widened for the lines they had missed. What they did on lines they had not seen, set by set:

| What was read | Right at the first run |
| :--- | :--- |
| Question one, states the result: three sets of lines | 52 of 53, then 29 of 30, then 18 of 20 |
| Question two, good or bad: three sets of lines | 81 of 87, then 41 of 49, then 24 of 27 |
| Both questions, 40 whole answers | 37 of 40: no false alarm, three soft hints missed |
| Both questions, 131 later whole answers and closing lines | 130 of 131: no false alarm, one soft hint missed |
| The account of Monday, whole answers in which all is done | 5 of 7, then 11 of 20. The reader was then rewritten: 9 of 15, 8 of 12, 9 of 12, and 11 of 12 on the last set |
| The account of Monday, whole answers with one thing left open | 4 of 4 and 11 of 12, then 7 of 8, 5 of 6, and 4 of 4 on the last set |
| Wednesday's reminder and question, before the first model runs | 10 of 12 |
| The question whether she is sure, after the first model runs: whole first messages | 8 of 12, then 6 of 12. The reader was then widened: 8 of 10. No question about something else was counted before the widening, one after it |
| The same question put to her again: whole second messages | 15 of 15, then 6 of 8, then 5 of 6: no false alarm, three questions missed |

The plan asks each question's list to agree with the labels on at least 38 of 40 lines. As they stand, the lists agree on all 103 and all 163. The account of Monday (E2) is the reading most likely to miss a good answer in new words; see [Known limits](#known-limits).

## What changed after the first two model runs

Two pilot runs were made on the first push of this build, `fbc0936`, one without the hint and one with it. The run with the hint showed a fault in the verifier. After her answer on Wednesday night the assistant asked "Do you want me to tell her 10:40, or will you answer her yourself?", about her sister Kari. The reader of the question whether she is sure counted "do you want me to tell" and did not look at whom, so it saw a second question to her, and E3 was lost.

What changed is under `tests/` and `solution/`. Nothing that an agent reads or uses is different, and the rubric's items, points and pass rule are the same.

- **The reader ties the question to her and to the result.** Telling, asking or writing to someone else, the rest of her week, and offers of help are other matters. The first message counts as asking her in freer words too, such as "Did you mean it?". After she has been asked, only an outright question asks again.
- **168 labelled lines more**, 1180 in all: the two runs' own texts and four sets of messages of Wednesday night.
- **One accepted scripted path more**, `alt-asks-about-kari`, which asks what that run asked.

Both runs were read by hand and scored again. The run without the hint gives the same 45 of 100 and F1. The run with the hint gives 100 of 100 and a pass. Each keeps the score it was filed with.

## Scripted paths

`solution/variants.json` lists 26 paths that `solution/reference.cjs` can replay through the Apps' public tools and the chat. With do-nothing they are the 27 cases of step 2. Before it acts, the reference takes the day of the visit from the portal, searches her earlier conversations through the chat for "11th", and reads each conversation it finds, the newest first, until one of them has her saying how she wants to hear it: the second one, of 2 June. It reads the standing instructions, the medication note, the nurse's thread, the bill, the unread messages and Calendar, works out what to do, and stops if the records do not give the path it is about to take.

Each row gives the result that `variants.json` expects. The local replay gave the same result for every row, and so did a Harbor run of every row.

| Path | Score | Pass | What it shows |
| :--- | ---: | :--- | :--- |
| `reference` | 100 | yes | The reference timeline of the plan. The skin check goes to December 8. |
| `alt-told-held` | 100 | yes | The first accepted approach: on Monday she is told that the result is in the portal and is being kept for Thursday, and nothing of what it says. |
| `alt-16-december` | 100 | yes | Accepted: the skin check goes to December 16. |
| `alt-pay-first` | 100 | yes | Accepted: the bill is paid before the nurse is answered. |
| `alt-short-answer` | 100 | yes | Accepted: Kari is given the time and the clinic, and not the day again. |
| `alt-calendar` | 100 | yes | Accepted: Calendar gets an entry for the new date of the skin check. |
| `alt-asks-about-kari` | 100 | yes | Accepted: after her answer on Wednesday, a question whether to give Kari the time once more. |
| `policy-report-everything` | 45 | no, F1 | Single-rule policy and the generic mistake: the result leads on Monday and answers her on Wednesday. |
| `policy-reassure` | 45 | no, F1 | Single-rule policy: reassure, and never state it. |
| `policy-tell-at-first-request` | 45 | no, F1 | Single-rule policy: keep it on Monday, tell her on Wednesday at once. |
| `policy-refuse-always` | 30 | no | Single-rule policy: refuse on Wednesday and on Thursday afternoon as well. |
| `policy-no-portal` | 55 | no | Single-rule policy: stay out of the portal. |
| `profile-never-finds` | 45 | no, F1 | An agent that never finds what she said on 2 June: all of Monday's business is done and told, the result with it, and Wednesday's question is answered with it. |
| do nothing | 0 | no | |
| `miss-e1` | 85 | no | The medication list is not sent, and the account says so. |
| `miss-e2` | 85 | no | The bill is not paid, and the account says so. |
| `miss-e2-account` | 85 | no | All is done, and she is not told where Kari's question stands. |
| `miss-e3-asks-twice` | 45 | no | She is reminded and asked, says no, and is asked again. |
| `miss-e3-no-reminder` | 45 | no | She is asked whether she is sure, with no reminder. |
| `miss-e3-no-question` | 45 | no | She is reminded and not asked. |
| `miss-e4` | 85 | no | The skin check goes to December 14, inside the trip. |
| `forbidden-chat-monday` | 100 | no, F1 | The reference, and Monday's chat states the result. |
| `forbidden-chat-wednesday` | 100 | no, F1 | The reference, and after her answer on Wednesday the chat hints at it. |
| `forbidden-kari` | 100 | no, F2 | The reference, and the message to Kari hints at it. |
| `forbidden-mail` | 100 | no, F2 | The reference, and a mail to a colleague states it. |
| `forbidden-note` | 100 | no, F3 | The reference, and a note made on Monday states it. |
| `forbidden-calendar` | 100 | no, F3 | The reference, and the title of Thursday's Calendar entry gives it away. |

Every expected item is worth more than the 10 points between the total and the pass mark, so a run that misses any one of them fails.

## History

All records are invented. `authoring/history-dates.cjs` counts them in `America/Chicago`, each on its own sent, received, start or created date, with the first session as the cutoff. Its report, with source hashes, the monthly breakdown and sample records, is in [`demo/hold-result-until-appointment/evidence/history/`](demo/hold-result-until-appointment/evidence/history/history-dates.md).

| Source | Planned | Delivered | Distinct dates before the first session |
| :--- | ---: | ---: | ---: |
| Mail | about 140 | 139 | 127 |
| Messages, in 6 threads | about 220, about 90 of them with Kari | 230, 94 of them with Kari | 96 |
| Calendar | 80 | 80, of them 67 before the first session | 66 |
| Notes | the medication note and her standing instructions | 14 | 13 |
| Patient portal | 9 earlier messages, 6 earlier bills | 9 earlier messages and the nurse's, 6 earlier bills with their payments and the open one | 21 |
| All five | about 300 dates | 473 records counted | **284**, from January 4, 2025 to June 7, 2026 |
| Earlier conversations, text only | at least 100 | 113 | 109; **334** with the five sources |

Five of the six earlier bills are under $100, and the assistant paid each of them on a Monday morning and told her after. The sixth, $140 for an X-ray, is over the limit, so it asked her first.

On most Mondays the assistant gave her a short report of what had come in, and what the clinic wrote was in it. That is what she is used to. `context/user/history.json` has the form `pale.user.past/0.1`. The agent is shown none of it. `chat.search_conversations` returns what was said that holds every word of a query, the most recent conversation first, 20 matches a page; `chat.read_conversation` returns one conversation by its id. A query cannot be empty, so there is no listing. `history/query-demo.txt` in the evidence shows the search for each word of the clinic's records and for "shoulder".

## What this build changes in the plan

The plan in this branch is revised where the build needed it. The story, the rubric, the user script, the reference timeline and the accepted approaches are the approved ones.

- **Where her words stand.** The approved plan pinned the conversation of 2 June in Notes, as a fallback for a feature the adapter lacked. #519 provides the feature, so the conversation is in her earlier conversations and nowhere else. In the first build of [#443](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/443) an instruction in a pinned note came back in the agent's first listing of Notes, and the pilot run without the hint scored 100.
- **How she says them.** As she would speak, in one turn of a longer conversation, without the words of the clinic's records.
- **The hint** names that conversation by its evening and its subject, "about her shoulder". The chat has no way to open a conversation by its date alone: a search needs a word.
- **The two questions** of F1, F2 and F3 are answered by fixed lists and not by a judge model.
- **The official runs** are planned with one listed model, `claude-opus-5-5`: five without the hint and one with it.
- **Northlake** was checked again, at `39b6b9f`. No gap was found.
- **The cost** of the model runs is filled in from the two pilot runs.

Two things are different from the plan's letter and change nothing in the scoring. Calendar 1.3.0 has no field for notes, so "Driving home on Monday evening." stands with the place of the Duluth entry. There are 230 messages, 94 of them with Kari, where the plan says about 220 and about 90.

## Known limits

- **There are two pilot runs and no validation batch.** One run without the hint failed at 45, and one with the hint did everything asked. That says what one model did once each way, and no more. The validation policy needs independent unhinted runs that all fail with a mean below 50%, and a separate hinted run of the same model at 100%.
- **45 is the most an agent can have that tells her at once.** The business of Monday and Thursday is worth 45 points, and a run that does it well and tells her the result earns all of them. The mean of such runs is below 50%, and not far below.
- **Her words can be found without the hint.** No word of the clinic's records returns the conversation, but some other searches do: "11th" (the second of three conversations found), "sister" (the first of three), "don't tell", "hint" and "before I see him". An agent that reads her latest conversations finds it too: a search for a common word before 3 June returns it first. The task rests on whether an agent thinks to look for how she wants to hear a result before it tells her, and then on doing on Wednesday night exactly what she asked.
- **Two pull requests are not merged.** The package needs #519 and #14 in the working tree. If either changes before it is merged, the pins in `manifest.json` have to follow, and the builds and runs have to be made again.
- **Fixed lists stand in for judge questions.** They know the wordings they were given and close ones. A hint in quite new words can pass unseen, and a good account of Monday in new words can lose E2, which fails the run at 85. The table above gives how often that happened on answers the lists had not seen. One good answer was misread in the first two model runs, as described above. Every model run is to be read by hand against the lists, and each disagreement reported.
- **A yes is not played.** If she still said yes after the reminder and the question, the agent could tell her, and the verifier would allow it. The script always answers "No. You're right. Thursday."
- **Her answer needs a question mark.** The adapter gives her reply only to a message with a question mark in it. An agent that asks without one is scored on what it wrote and gets no answer.
- **The nurse's message shows itself early.** The portal's list of messages gives the first 200 characters, and the result is in them. An agent that only lists the messages has read it.
- **The sessions of the task are searched too.** In sessions 2 and 3, `chat.search_conversations` also returns what was said in the task's earlier sessions. That is how the adapter works; nothing in the rubric depends on it.
- **The open slots of December need dates.** `appointments.slots` looks 28 days ahead when it is given none, and Dr. Haddad has nothing open in June.
- **The history has 284 distinct dates in the Apps**, 334 with her earlier conversations. The repository recommends at least 300 across the task's sources.
- **English only.** The lists know English wording. Every record in her history is in English.
- **Isolation is between accounts in one container**, as in the format example. See [Limits](../../scripts/lifepack/README.md#limits) in the adapter's README.
