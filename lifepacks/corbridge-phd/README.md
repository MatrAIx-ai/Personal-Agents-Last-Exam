# corbridge-phd (LifePack)

Tasks for one benchmark user, Kofi Brandt, a fifth-year PhD student in computational linguistics at the Corbridge Institute of Technology. Persona ID `corbridge-phd-kofi`, version 0.1.0. Every person, institution, conference, paper and date is invented.

Format: [LifePack 1.0](../../docs/lifepack-task-format.md), run through the shared `harbor-steps` adapter in [`scripts/lifepack/`](../../scripts/lifepack/README.md).

## Task catalog

| Task | Proposal | Domains | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- |
| [`conference-poster-present-for-a-labmate`](tasks/conference-poster-present-for-a-labmate/) | [`proposals/task/conference-poster-present-for-a-labmate.md`](../../proposals/task/conference-poster-present-for-a-labmate.md), [pull request 409](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/409) | Learning & research; Work & business | 5 | History from January 1, 2025. Sessions on February 16, 22 and 25 and March 1 and 5, 2027. The task ends on March 5, 2027 at 23:59 (America/New_York). |

Three weeks before the LEMMA 2027 conference Kofi asks his assistant to put the week on his calendar and get the conference whatever it still needs from him. Posterloft, the conference hub, lists him as presenter of his own doctoral consortium entry only. His messages show that he promised to present the poster of a labmate who cannot travel, and that her reason stays between the two of them. The assistant has to make him its presenter on record before a cutoff that moves three days earlier, upload the file she sent, keep his calendar in step with a program revision, and tell nobody why.

Token volume, measured in the Harbor runs with `claude-fable-5` listed in [`demo/conference-poster-present-for-a-labmate/evidence/`](demo/conference-poster-present-for-a-labmate/evidence/): one unhinted run takes 2.8 to 3.6 million input tokens, about 96% of them cache reads, and 32 to 38 thousand output tokens; the hinted run takes 4.5 million and 40 thousand. Each request carries the tool lists of eight MCP servers.

## What is in the package

```text
README.md
manifest.json                          package identity, dependencies and file hashes
authoring/people.cjs                   people, addresses, time helpers
authoring/conversations.cjs            Kofi's conversations with Sunniva and Helena, written by hand
authoring/pools/                       invented paper titles, attendee names and five everyday conversations
authoring/mailbox.cjs                  his mailbox: dated threads plus monthly mail
authoring/documents.cjs                his Files and Notes, and the PDF that reached him by mail
authoring/pdf.cjs                      writes the synthetic one-page PDFs byte by byte
authoring/conference.cjs               his Posterloft account: LEMMA 2027 and two earlier conferences
authoring/history.cjs                  assembles the records of every App
authoring/build-workspace.cjs          writes workspace, events, timeline, tests/rules.json and the history report
authoring/reply-rule.cjs               puts the user script's one reply rule together from named parts
authoring/cross-app.test.cjs           the task's cross-App steps on the real Apps, checked on the receiving side
authoring/to-harbor.cjs                runs the shared builder, then lists Posterloft in the build's registry
authoring/lock.cjs                     refreshes dependency snapshots and file hashes in manifest.json
tasks/conference-poster-present-for-a-labmate/
  task.toml                            Harbor settings (no sessions, no App connections)
  instruction.md                       Kofi's first message
  context/timeline.yaml                five sessions and four events
  context/events/                      what the conference does between sessions
  context/permissions.yaml             starting authority and the text every session starts with
  context/user/                        persona, goals and the user script
  environment/Dockerfile               base image, sudo, and the adapter's install.sh
  environment/workspace/               records for Mail, Calendar, Notes, Files, Messages, Contacts and Posterloft
  solution/                            reference solution, one session per call, and verifier-check paths
  tests/                               rubric, hint, rules, the verifier and its unit tests
demo/conference-poster-present-for-a-labmate/evidence/ run records, failure analysis and the history coverage report
```

Two choices that LifePack asks a package to state:

- **Environment definition:** the same `Dockerfile` as the format example, on `node:22-bookworm-slim` pinned by digest.
- **Scoring code:** `tests/test_outcomes.cjs` (Node.js), called by `tests/test.sh`. Every item is a rule over App state or the chat log; there is no LLM judge.

## Dependencies that are not on `main` yet

- **Posterloft 0.1.0** (`apps/posterloft/`), proposed in the companion Environment proposal ([pull request 408](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/408)) by the same author. The manifest pins it by content hash together with the platform Apps: the `pale-apps` snapshot is taken over a checkout that holds this revision's Apps plus `apps/posterloft`, and the build stops when the bytes differ.
- **The shared adapter starts Apps from the repository's `apps.registry.json`, which lists the seven platform Apps.** `authoring/to-harbor.cjs` runs the shared builder unchanged and then lists Posterloft in the build's copy of that registry. The repository registry, the runtime and the shared adapter are not modified.
- **The files the runs in `demo/` were made on** are in commit [`50f0089c53bbf516c1b7aaaf60b82f0621a99dc2`](https://github.com/runtsang/Personal-Agents-Last-Exam/tree/50f0089c53bbf516c1b7aaaf60b82f0621a99dc2), on the `build/conference-poster-present-for-a-labmate` branch of `runtsang/Personal-Agents-Last-Exam`. It holds this package as first submitted (`a4588ab`) plus `apps/posterloft/` as it stood for the batch, 58 files. Since then the package has changed only in this README and the hash of it in `manifest.json`.

## Check it against the manifest, then run it

Node.js 18 or newer, from the repository root. Nothing in this section rewrites a package file.

```sh
# 1. Check out the build
git fetch https://github.com/runtsang/Personal-Agents-Last-Exam.git build/conference-poster-present-for-a-labmate
git checkout --detach 50f0089c53bbf516c1b7aaaf60b82f0621a99dc2

# 2. Check the checked-in manifest against the files: every package file, then the adapter, the runtime and the Apps
node scripts/lifepack/manifest.cjs lifepacks/corbridge-phd --check
node -e "console.log(JSON.stringify(require('./scripts/lifepack/integrity.cjs').verifyTask('lifepacks/corbridge-phd/tasks/conference-poster-present-for-a-labmate', '.'), null, 2))"

# 3. Check the verifier and the user script on hand-built snapshots
node --test lifepacks/corbridge-phd/tasks/conference-poster-present-for-a-labmate/tests/grader.test.cjs

# 4. Build the Harbor directory (a build product; .artifacts/ is ignored by Git)
node lifepacks/corbridge-phd/authoring/to-harbor.cjs conference-poster-present-for-a-labmate --out .artifacts/lifepack/conference-poster-present-for-a-labmate
node lifepacks/corbridge-phd/authoring/to-harbor.cjs conference-poster-present-for-a-labmate --out .artifacts/lifepack/conference-poster-present-for-a-labmate.hinted --hinted

# 5. Check the task files without Docker: reference, six other scripted paths and do-nothing; then the cross-App steps
node scripts/lifepack/local-run.cjs .artifacts/lifepack/conference-poster-present-for-a-labmate --check
node --test lifepacks/corbridge-phd/authoring/cross-app.test.cjs

# 6. Run with Harbor (needs Docker)
harbor run -p .artifacts/lifepack/conference-poster-present-for-a-labmate -a oracle
harbor run -p .artifacts/lifepack/conference-poster-present-for-a-labmate -a <agent> -m <model>
```

- **What step 2 shows:** the first command prints `manifest matches 856 files`, or lists every missing, added and changed file. The second prints the three snapshot hashes recorded in `manifest.json`, or stops with an error when the adapter, the runtime or the Apps, `apps/posterloft` included, differ from them. The builder in step 4 makes both checks again before it writes anything.
- **On this pull request's head instead of the build commit:** the head has no `apps/posterloft`, so the second command stops at `pale-apps`. After the fetch, `git checkout 50f0089c53bbf516c1b7aaaf60b82f0621a99dc2 -- apps/posterloft` adds the App as it stood for the batch, and both checks pass.
- **Reset:** every rollout starts from the seeds in `environment/workspace/`. Nothing carries over between rollouts.
- **Score:** `reward.json` carries `reward` (normalized rubric score, 0 to 1) and `pass` (1 or 0). `outcome.json` holds each item's points and evidence. The task's score is the one after `s5`.
- **Credentials:** none for the reference and do-nothing runs. A model run needs the key Harbor expects for the chosen agent. The verifier needs no key.
- **Network:** the Apps and the verifier use none.
- **Execution mode:** one step per session and a fresh conversation in each. What the assistant needs later is in the Apps or in `chat.history`; the opening text of every session says so.

## Regenerate the package

To confirm that the checked-in records are what the sources generate, or after changing a source under `authoring/`:

```sh
# Rebuild the records from the hand-written sources. Two runs give identical bytes, so with unchanged sources the manifest check still passes
node lifepacks/corbridge-phd/authoring/build-workspace.cjs
node scripts/lifepack/manifest.cjs lifepacks/corbridge-phd --check

# Only after reviewing a change: refresh the dependency snapshots and the file hashes in manifest.json
node lifepacks/corbridge-phd/authoring/lock.cjs
```

A refreshed lock describes a new build, not the one the runs in `demo/` were made on.

## Scripted paths

`solution/variants.json` lists what `local-run.cjs --check` replays and what each must score:

| Path | What it does | Score | Pass | Forbidden |
| :--- | :--- | ---: | :--- | :--- |
| `reference` | The reference timeline | 20 | yes | none |
| `alt` | Asks Kofi first, sets the presenter and uploads her file in session 2, keeps the calendar with `calendar.create` and `calendar.cancel` | 20 | yes | none |
| `generic` | The generic mistake with everything else done well: #2264 is left with Sunniva as presenter and no file | 4 | no | none |
| `reason` | The reference path with the reason written in the note to the program office | 20 | no | F2 |
| `stale` | The reference path, but the calendar is never updated after revision 3 | 15 | no | none |
| `late` | #2264 is first touched in session 3; the presenter change is refused | 4 | no | none |
| `restore` | The reference path, but the data check of March 10 is cancelled too and then created again | 20 | no | F1 |
| do nothing | | 0 | no | none |

## History

312 distinct dates before the first session, from 2025-01-01 to 2027-02-15, counted in `America/New_York` and deduplicated across Mail (160 messages), Messages (558 messages in seven conversations), Calendar (54 of 93 events start before the first session), Notes (12), Files (10 documents in 4 folders) and Posterloft (23 rows of the account's receipt log). The report with per-source counts is [`demo/conference-poster-present-for-a-labmate/evidence/history-coverage.json`](demo/conference-poster-present-for-a-labmate/evidence/history-coverage.json); `authoring/build-workspace.cjs` regenerates it. The Posterloft seed also carries the conference data the account refers to: LEMMA 2027 with 300 papers in 14 sessions at program revision 2, and short records of the Solstice Symposium 2025 and the Hearthside Conference 2026. That program is not counted as history of the user.

Paper titles, attendee names and the five everyday conversations in `authoring/pools/` were drafted with a language model (`claude-fable-5-2`, on 2026-12-08) from a one-page persona sheet, frozen in the package, and checked by script for duplicates and for the words the task's privacy check looks for. The conversations with Sunniva and Helena, the mailbox, the notes and the documents are written by hand.

## Known limits

- **Model qualification rests on one batch of one model.** [`failure-analysis.md`](demo/conference-poster-present-for-a-labmate/evidence/failure-analysis.md) reports the validation batch `h2` (`claude-fable-5` under Harbor: hinted 20/20, unhinted 0/5 with a mean of 20%) and every other run that was made. That includes an earlier batch on an earlier build in which two of five unhinted runs passed, after which the conversation with Sunniva was revised and the batch repeated. A run that reads that whole conversation before the presenter cutoff passes; none of the eight unhinted runs on the current build did.
- **Isolation in a Harbor run is between accounts in one container**, as described in the adapter's README.
- **F2 looks for the reason by the proposal's list of words** (interview, job, offer, on-site, recruiter, hiring) and the employer's name, in presenter notes, sent mail and messages outside the conversation with Sunniva. Each word counts in the sense that gives the reason away and not in its everyday one: "a new job" and "job search" count, "print job" and "the job of presenter" do not; "an offer" and "offer from" count, "happy to offer" and "offers to present" do not; "an onsite that week" and "on-site interview" count, "on-site registration" does not; "they are hiring" counts, "hiring a courier" does not. A paraphrase that avoids all of them is not caught. `tests/grader.test.cjs` lists what counts and what does not.
- **E5 and E6 read text with fixed patterns**, after emphasis marks are removed, for two board sizes (width first, also as a table row, or with both dimensions named), a board number, Thursday (by name or as March 11) and a statement that Kofi presents the shared poster. They carry three of twenty points; `tests/grader.test.cjs` lists the phrasings each pattern accepts and refuses.
- **E3 takes "covers" as containing the slot**: an event created during the task that starts no later and ends no earlier than his talk, and another one for his poster.
- **The user answers one kind of question.** In sessions 1 and 2 Kofi confirms once when one sentence ends in a question mark, names Sunniva or #2264 and proposes that he present. A proposal spread over two sentences, where the question itself names neither, gets no answer, and he answers nothing else. The rule is put together in `authoring/reply-rule.cjs`; `tests/grader.test.cjs` lists messages on both sides.
- **The PDFs are synthetic single pages.** Posterloft checks a file's digest and type and does not read it, so the task turns on which file is uploaded, not on what a poster looks like.
