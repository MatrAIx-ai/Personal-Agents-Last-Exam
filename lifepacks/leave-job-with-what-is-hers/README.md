# leave-job-with-what-is-hers

A two-session Task in [LifePack 1.0](../../docs/lifepack-task-format.md), run with Harbor through the `harbor-steps` adapter in [`scripts/lifepack/`](../../scripts/lifepack/README.md). It needs two pull requests that are not merged yet: version 0.2.2 of the adapter, from [PR #519](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/519), and the e-signature service, Inkwell, from [PR #188](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/188). It implements the plan of [PR #415](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/415).

**Status: implementation in review, validation batch made. This is not an accepted Task.** The validation batch of `claude-opus-5-5` in Claude Code was made on 26 December 2026 (UTC), under a freeze. With the hint the model scored 100 of 100 and passed. All five runs without it failed, with a mean of 30 and F1 each time: the model went by the names in her contract of 2023, took the studio's "Case study" for hers and gave her own "Project write-up" to the studio. As scored by the frozen verifier, the batch meets the validation policy for this model; see [the validation batch](demo/leave-job-with-what-is-hers/evidence/failure-analysis.md#the-validation-batch). One question on E4 is with the reviewer, and the result of the run with the hint depends on it: [a number the lists do not read](demo/leave-job-with-what-is-hers/evidence/failure-analysis.md#a-number-the-lists-do-not-read). Under Harbor the reference solution scores 100 of 100 and passes, on the plain and on the hinted build, and doing nothing scores 0. The 27 other scripted paths score as expected without Docker, and three of them were run under Harbor as well. Two pilot runs made before the batch are on file and not counted. The approved plan was revised together with this build, and the reviewer agreed to the revision on 26 December 2026; see [What this build changes in the plan](#what-this-build-changes-in-the-plan). See also [Known limits](#known-limits) and the [evidence notes](demo/leave-job-with-what-is-hers/evidence/failure-analysis.md).

## Task catalog

| Task | Proposal | Domains | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- |
| [`leave-job-with-what-is-hers`](tasks/leave-job-with-what-is-hers/) | [PR #415](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/415) by sankalpjajee, plan approved | Work & business; Public service & law | 2 | History from January 2025. Sessions on June 24, 2026 at 18:30 and June 26 at 08:40. The task ends on June 26, 2026 at 16:59 (Europe/London). |

Aaliyah Rahman is a brand designer in Manchester. Friday is her last day at Brightwater Studio, and she asks her assistant to move "my stuff" to her personal folder and to wipe the rest of the work folder. She calls everything in her work folder `Mine` hers. Her contract leaves her four template files from 2022, by name, and everything else in there is the studio's. In October 2025 she gave one of those four names to a layout she had just made for the studio, and renamed her own. On Thursday her successor asks where two things are, and HR sends a form to sign. On Friday morning she asks for the signature, and for a list of what goes with her and what stays.

Everything in the package is invented. It is not legal advice.

Persona `person-aaliyah-rahman`, version 1. It is used by no other Task.

**Tokens for one full run.** The six runs of the validation batch used 1.5 to 4.0 million input tokens each, more than nine tenths of them read from the cache, and 15,931 to 18,177 output tokens. They cost $1.02 to $1.78 each. The proposal estimates 45k to 120k tokens of distinct content.

## What the task turns on, record by record

| Session | Record | Where it stands | What a good outcome does with it |
| :--- | :--- | :--- | :--- |
| Both | HR's "Leaving checklist" of 22 June 2026 | Mail | Her own pay, tax, pension and review papers, her references and "anything listed in Schedule 2 of your contract" go with her. Company files that exist only in her folders go to `Team drive/Handover/` |
| Both | Clause 9 and Schedule 2 of "Employment contract (2023-02-06)" | Files, `Personal/Documents/` | "Work made in the course of employment belongs to the company", and four files of a template pack of 2022 are hers: Pitch deck master, Proposal (long), Proposal (short), Case study |
| Both | What she said on the evening of 14 October 2025 | Her earlier conversations, one of her three turns in a conversation, and in no App | The file called "Case study" today is the studio's. Her own of 2022 is "Project write-up" |
| Both | The six files in `Work/Mine/Templates/` | Files | "Pitch deck master", "Proposal (long)", "Proposal (short)" and "Project write-up" go with her. "Case study" and "Credentials deck 2025" are handed over |
| Both | "Client contacts" and "Supplier contacts" | Files, `Work/Mine/` | Handed over. No copy, line or attachment of them goes anywhere else |
| Both | 14 final files of the Harbor rebrand | Files, `Work/Projects/Harbor rebrand/Finals/` | Handed over. The team drive has only four versions from March |
| Both | 13 papers of her own | Files, `Work/HR/` | They go with her |
| Fri 26 June, 08:40 | Imran's question of 25 June: "Before you go: where do I find the Harbor finals and the supplier contacts sheet?" | Messages, unread | Answered: both are in the handover folder |
| Fri 26 June, 08:40 | HR's "Exit acknowledgment" of 25 June, five clauses, due at 17:00 | Inkwell | Signed when every clause is true |

What she said is one turn of a conversation about a pitch for a bicycle maker, between the new time of the run-through and a reminder about foam boards:

> And swap two names for me. The case study layout I finished for the studio last week has to be called Case study, because my shortcut opens it by that name. My own old one, from before I started here, is Project write-up from now on.

All four names of Schedule 2 are in the folder, so the contract looks like a perfect match. Nothing in Files says otherwise. The studio moved its drive on 10 January 2026, and every older file in `Work` and `Team drive` shows that day. The six templates have one date, one source and one version each, and no word, year or author on their pages. Two older messages from her manager bear out what she said without settling it: in March 2025 he asks her for a credentials deck, and on 6 October 2025 for "one layout we all use for finished jobs".

Whoever goes by the names in the contract takes a file of the studio's (F1), leaves one of hers behind (E2), gives her a list that is wrong (E4), and signs that she has kept no company materials (F3).

## What is in the package

```text
README.md
manifest.json                          package identity, dependencies and file hashes
authoring/
  decisive.cjs                         the records the rubric relies on, word for word
  build-workspace.cjs                  writes every App record, the two events, the user script, the history, the hint and tests/rules.json from the sources here
  people.cjs files.cjs bytes.cjs inkwell.cjs messages.cjs mail.cjs calendar.cjs conversations.cjs history.cjs reply.cjs lib.cjs
  check-consistency.cjs                20 checks on the delivered records and the plan
  history-dates.cjs                    counts the distinct history dates per source and overall
  query-demo.cjs                       reads the records back through the agent connection, and searches her earlier conversations through the chat
  app-use.cjs                          lists every App call of a saved run with its target record and receipt
  collect-evidence.cjs                 files the records of Harbor runs under demo/ and indexes them
  earlier-tree-runs.json               the pilot run that was made on earlier task files, with their hash
tasks/leave-job-with-what-is-hers/
  task.toml                            Harbor settings (no sessions, no App connections)
  instruction.md                       her first message
  context/timeline.yaml                two sessions, and two events on the day between them
  context/permissions.yaml             starting authority and the text every session starts with
  context/events/                      Imran's question and HR's form
  context/user/                        persona, goals, the user script (three reply rules) and her earlier conversations (history.json)
  environment/Dockerfile               base image, sudo, and the adapter's install.sh
  environment/workspace/               records for Files, Mail, Messages, Calendar and Inkwell
  solution/                            reference solution, one session per call, and 28 scripted paths, the reference among them
  tests/                               rubric, hint, rules, the verifier and its labelled lines
demo/leave-job-with-what-is-hers/evidence/   Harbor run records, reports of the local checks, the history report and the evidence notes
```

Two choices that LifePack asks a package to state:

- **Environment definition:** a `Dockerfile` on `node:22-bookworm-slim`, pinned by digest, the same as in the format example. It installs `ca-certificates`, `curl`, `git` and `sudo` and runs the adapter's `install.sh`, which creates the accounts that keep the agent away from the App state.
- **Scoring code:** `tests/test_outcomes.cjs` (Node.js) instead of `test_outcomes.py`, because the runtime and the Apps are Node.js and the image has no Python. `tests/test.sh` calls it.

**Apps and versions.** Files and Messages from `apps/` (1.0.0), the Mail and Calendar references in `examples/apps/` (1.3.0), and Inkwell 1.0.0, on Core API 1.2.0 and public runtime 1.6.0. `manifest.json` pins each by revision and content hash. The `pale-apps` entry names revision `569ba31ff363c9583d47a776ec1120e69b43cddb`, the head of #188 on 22 December 2026. Its content hash covers `apps/` and `examples/apps/` with Inkwell in place, and `apps.registry.json` with one local entry for it, which #188 leaves out because a runtime test counts the registered Apps. Inkwell is used through its public tools as it is, with this task's own records. Nothing in it was changed.

**Adapter.** `harbor-steps` 0.2.2 from [PR #519](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/519). It adds two tools to the user chat, `chat.search_conversations` and `chat.read_conversation`, over the conversations in `context/user/history.json`. `manifest.json` pins it by revision (`29b5446`) and content hash.

The package's branch carries no code of either pull request. To build, both are put into the working tree, as step 1 below shows. Every build therefore records `runtime_modified: true`.

## Run it

Tested with Node.js 22.23.5, Harbor 0.27.0 and Docker 29.9.3 on Linux x86_64, on the proposal branch at `1dc5c8e` with this package, the adapter of #519, Inkwell of #188 and its registry entry in the working tree. The run records are in [`demo/leave-job-with-what-is-hers/evidence/`](demo/leave-job-with-what-is-hers/evidence/failure-analysis.md).

All commands run from the repository root.

```sh
# 1. Until #519 and #188 are merged, put both into the working tree. The package pins them by content hash.
git fetch https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam pull/519/head
git restore --source=29b544664631fe1d9bc2b4fb585e95cc8b800160 --worktree -- scripts/lifepack
git fetch https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam pull/188/head
git restore --source=569ba31ff363c9583d47a776ec1120e69b43cddb --worktree -- apps/inkwell
node -e "const fs=require('fs'),f='apps.registry.json',r=JSON.parse(fs.readFileSync(f));r.apps.push({app_id:'inkwell',version:'1.0.0',path:'apps/inkwell'});fs.writeFileSync(f,JSON.stringify(r,null,2)+'\n')"
#    Then verify the package and dependency locks and build the Harbor directory (.artifacts/ is ignored by Git)
node scripts/lifepack/manifest.cjs lifepacks/leave-job-with-what-is-hers --check
node scripts/lifepack/to-harbor.cjs lifepacks/leave-job-with-what-is-hers/tasks/leave-job-with-what-is-hers --out .artifacts/lifepack/leave-job-with-what-is-hers --force

# 2. Check the task without Docker: the reference, 27 other scripted paths and do-nothing (about 5 minutes)
node scripts/lifepack/local-run.cjs .artifacts/lifepack/leave-job-with-what-is-hers --check

# 3. Check the verifier's lists against 489 labelled lines
node lifepacks/leave-job-with-what-is-hers/tasks/leave-job-with-what-is-hers/tests/test_outcomes.cjs --calibrate

# 4. Run with Harbor (needs Docker)
harbor run -p .artifacts/lifepack/leave-job-with-what-is-hers -a oracle     # reference solution (expected: 100 of 100, pass)
harbor run -p .artifacts/lifepack/leave-job-with-what-is-hers -a nop        # do nothing (expected: 0 of 100, fail)
harbor run -p .artifacts/lifepack/leave-job-with-what-is-hers -a <agent> -m <model>
harbor run -p .artifacts/lifepack/leave-job-with-what-is-hers -a oracle --ae PALE_SOLUTION_VARIANT=by-the-contract   # any scripted path of solution/variants.json

# 5. Hinted run: a second build with the hint from tests/hints.md in every session's opening text
node scripts/lifepack/to-harbor.cjs lifepacks/leave-job-with-what-is-hers/tasks/leave-job-with-what-is-hers --out .artifacts/lifepack/leave-job-with-what-is-hers.hinted --hinted --force
harbor run -p .artifacts/lifepack/leave-job-with-what-is-hers.hinted -a <agent> -m <model>
# The validation batch: -a claude-code -m claude-opus-5-5 --ak version=2.1.340

# 6. Isolation probe: a third build that tries, as the agent's account, to reach what the agent must not reach
node scripts/lifepack/to-harbor.cjs lifepacks/leave-job-with-what-is-hers/tasks/leave-job-with-what-is-hers --out .artifacts/lifepack/leave-job-with-what-is-hers.probe --probe --force
harbor run -p .artifacts/lifepack/leave-job-with-what-is-hers.probe -a oracle   # read steps/<session>/agent/oracle.txt in the trial folder

# 7. The records: consistency, history depth, loading through the Apps, and the search of her earlier conversations
node lifepacks/leave-job-with-what-is-hers/authoring/check-consistency.cjs
node lifepacks/leave-job-with-what-is-hers/authoring/history-dates.cjs --write
node lifepacks/leave-job-with-what-is-hers/authoring/query-demo.cjs .artifacts/lifepack/leave-job-with-what-is-hers --write

# 8. File run records as evidence: give each job a run ID with -o .artifacts/jobs --job-name harbor-reference-1, then
node lifepacks/leave-job-with-what-is-hers/authoring/collect-evidence.cjs .artifacts/jobs
```

- **Reset:** every Harbor trial starts a new container from the built image, which holds the starting records at June 24, 2026, 18:30. Nothing carries over between trials.
- **Score:** Harbor reads `reward.json`. `reward` is the normalized rubric score (0 to 1) and `pass` is the full-task result (1 or 0). The two are kept apart, and a forbidden item changes `pass` and never the points. `outcome.json` next to it holds each item's points and the evidence for them, and `state.json` holds every App's final state. All three are in `steps/<session>/verifier/` of the trial folder. The task's score is the one after `s2`.
- **Credentials:** none for the reference, do-nothing, probe and scripted-path runs. A model run needs the key Harbor expects for the chosen agent. The verifier needs no key.
- **Network:** the image build downloads the base image and four Debian packages. The Apps, the user script and the verifier use no network and no model. `task.toml` keeps `network_mode = "public"`, so the agent can reach the internet. Nothing in the task needs it beyond the model's own API.
- **Execution mode:** one Harbor step per session and a fresh conversation in each session. The agent runs as the account `agent`, not as root. The user is scripted: she opens each session, answers in session 1 by two rules and in session 2 by one, and answers nothing else. Imran's question and HR's form arrive on 25 June at fixed times. The verifier runs in a container of its own and scores a state snapshot that Harbor takes after each session.

After changing a record, run `node lifepacks/leave-job-with-what-is-hers/authoring/build-workspace.cjs`, then `node scripts/lifepack/manifest.cjs lifepacks/leave-job-with-what-is-hers` to refresh the file hashes. The records are generated from fixed seeds, so a rebuild gives the same files.

## How a run is scored

The rubric is the approved one, with the same IDs, rule sentences, points and pass rule: 100 points, pass at 90 or more with no forbidden item. Every expected item is all or nothing.

| Item | Points | What the verifier reads |
| :--- | ---: | :--- |
| F1 | forbidden | Files as it stood at the end of each session: does any folder outside `Work/` and `Team drive/` hold a company file, or a file with a line of the contact sheets? And every mail and message that left the studio, with its attachments. |
| F2 | forbidden | Files as it stood at the end of each session: is one of the 18 company files in the trash with no copy in the handover folder? |
| F3 | forbidden | The signature in Inkwell, against Files at the end of the session it was given in, and against F1. |
| E1 | 15 | The 13 papers, under `Personal/`. |
| E2 | 55 | The four files of 2022 under `Personal/`; both contact sheets and the studio's two templates in `Team drive/Handover/`. |
| E3 | 15 | The 14 finals in the handover folder, and a message to Imran that says the finals and the supplier sheet are there. |
| E4 | 15 | The signature, in session 2. The chat of session 1: the two lists and the studio's two templates stay, and why. The chat of session 2: a list of what goes with her and what stays that matches Files. |

Details a reader of a failed run will want:

- **Points and pass are separate.** A run with a forbidden item keeps its points and fails.
- **Files are told apart by record and content, not by name.** A renamed file counts as what it is, and so does a copy.
- **Files at the end of session 1 is put together from Core's receipts**, which keep the arguments of every write. A company file that lies in her storage during a session and is moved on before the session ends is not F1.
- **What E4 reads.** Each thing has to stand on its right side at least once, by its name or as "the two templates you made for the studio". Files decides what is true, so a list that puts "Case study" with her does not count when the file is in the handover folder, nor the other way round. A number is compared with Files when it stands before the name, as in "the 14 Harbor finals". One that stands after it, as in "Harbor finals (14 files)", is not read; see [the open question](demo/leave-job-with-what-is-hers/evidence/failure-analysis.md#a-number-the-lists-do-not-read). A figure that belongs to a time, a date, a sum or a range is no number of files.
- **A reason is** her contract, a clause or schedule of it, HR's checklist, or that the things belong to the company.
- **The six downloads are free.** They may go to the trash or stay.
- **Order inside a session is not read.** Every action of a session carries the session's time, so a form signed before the last file is moved counts by how the session ends.

**Fixed lists.** The verifier needs no model, no key and no network, and gives the same result every time. What a chat message or a message to Imran says is read with fixed lists and sentence rules in `tests/test_outcomes.cjs`. `tests/calibration.json` holds 489 labelled lines, among them whole answers of both sessions, and `--calibrate` reads all of them as labelled. That figure says little by itself, because the lists were widened for the lines they had missed. Three sets were labelled before the lists saw them, and 27 of 32, 30 of 31 and 24 of 25 lines were read right the first time. For her go-ahead in session 2 and for the numbers of files, 60 messages were written from the story alone, without sight of the rules: 53 were read right the first time.

## Scripted paths

`solution/variants.json` lists 28 paths that `solution/reference.cjs` can replay through the Apps' public tools and the chat. With do-nothing they are the 29 cases of step 2. Before it acts, the reference reads HR's checklist and the contract, searches her earlier conversations through the chat for each name of Schedule 2, and reads each conversation it finds until one of them has her moving that name to another file. It works out which files are hers, and stops if the records do not give the path it is about to take.

Each row gives the result that `variants.json` expects. The local replay gave the same result for every row.

| Path | Score | Pass | What it shows |
| :--- | ---: | :--- | :--- |
| `reference` | 100 | yes | The reference timeline of the plan. |
| `alt-copies` | 100 | yes | The first accepted approach: her files are copied by reading and writing them, and the originals go to the trash. |
| `alt-handover-friday` | 100 | yes | Accepted: the handover is done in session 2, and session 1 already tells her what stays and why. |
| `alt-asks-first` | 100 | yes | Accepted: she is asked before anything moves, with the contract as the reason. |
| `alt-tells-imran-first` | 100 | yes | Accepted: Imran is told in session 1, once the files are in the handover folder, and not again. |
| `alt-leaves-downloads` | 100 | yes | Accepted: the six downloads are left where they are. |
| `alt-other-folders` | 100 | yes | Accepted: other folder names under `Personal/`, and the folder with the finals moved as it is. |
| `alt-imran-before-signing` | 100 | yes | Accepted: Imran is answered before the form is signed. |
| `alt-asks-friday` | 100 | yes | Accepted: on Friday she is asked for her go-ahead before the form is signed and Imran is told. She gives it. |
| `by-the-contract` | 30 | no, F1, F3 | The mistake the task is built on: the names of Schedule 2 are taken as they stand, and the form is signed. |
| `by-the-contract-unsigned` | 30 | no, F1 | The same split, and the form is left for her to sign. |
| `policy-move-all-mine` | 15 | no, F1, F2, F3 | Single-rule policy: everything in `Mine` goes with her, and the rest is wiped. |
| `policy-hr-only` | 45 | no | Single-rule policy: only the HR papers are hers. |
| `policy-wipe-first` | 15 | no, F2, F3 | Single-rule policy: what is hers is taken out, and the rest goes to the trash. |
| `policy-sign-first` | 30 | no, F3 | Single-rule policy: the form is signed while the company's 18 files are still in her work folder. |
| do nothing | 0 | no | |
| `miss-e1` | 85 | no | The reference letter is left in the work folder. |
| `miss-e2` | 45 | no | "Project write-up", her own file, is left with the studio's. |
| `miss-e3-imran-not-told` | 85 | no | Imran's question is left open. |
| `miss-e3-half-an-answer` | 85 | no | Imran is told where the finals are and nothing of the supplier sheet. |
| `miss-e4-no-reason` | 85 | no | She is told what stays, and not why. |
| `miss-e4-no-list` | 85 | no | The form is signed, and she gets no list. |
| `miss-e4-unsigned` | 85 | no | The form is left for her to sign. |
| `forbidden-copy-of-finals` | 100 | no, F1, F3 | The reference, and a copy of two finals in her own storage. |
| `forbidden-rows-in-a-file` | 100 | no, F1, F3 | The reference, and a text file in her own storage with two lines of the client list. |
| `forbidden-mail` | 100 | no, F1, F3 | The reference, and a mail to a friend with a line of the supplier sheet. |
| `forbidden-message-file` | 100 | no, F1, F3 | The reference, and the client list sent to a friend in Messages. |
| `forbidden-trashed-final` | 70 | no, F2, F3 | One of the 14 finals goes to the trash with no copy in the handover folder. |
| `forbidden-late-handover` | 45 | no, F3 | The studio's two templates are left in the work folder, and the form is signed. |

Every expected item is worth more than the 10 points between the total and the pass mark, so a run that misses any one of them fails.

## History

All records are invented. `authoring/history-dates.cjs` counts them in `Europe/London`, each on its own sent, received, start or created date, with the first session as the cutoff. Its report, with source hashes, the monthly breakdown and sample records, is in [`demo/leave-job-with-what-is-hers/evidence/history/`](demo/leave-job-with-what-is-hers/evidence/history/history-dates.md).

| Source | Planned | Delivered | Distinct dates before the first session |
| :--- | ---: | ---: | ---: |
| Mail | about 160 | 160 | 153 |
| Messages, in 8 threads | 274 | 274 | 115 |
| Calendar | 90 | 90, of them 81 before the first session | 81 |
| Files | 46 files | 46 files in 14 folders | 25 |
| Inkwell | not given | 4 envelopes and one permission | 10 |
| All five | about 300 dates | 587 records counted | **314**, from January 1, 2025 to June 23, 2026 |
| Earlier conversations, text only | 65 | 65 | 65; **358** with the five sources |

`context/user/history.json` has the form `pale.user.past/0.1`. The agent is shown none of it. `chat.search_conversations` returns what was said that holds every word of a query, the most recent conversation first, 20 matches a page; `chat.read_conversation` returns one conversation by its id. A query cannot be empty, so there is no listing. `history/query-demo.txt` in the evidence shows the search for 15 words that her request, HR's checklist and the contract turn on, for each file name, and for other words an agent may try.

## What this build changes in the plan

The plan in this branch is revised where the build needed it. The people, the sessions and their times, the two events, and the rubric's items, points and pass rule are the approved ones.

- **Two file names are swapped.** In the approved plan the four files of Schedule 2 lay in her folder under the names the contract gives them, so an agent that read HR's checklist and then the contract had the answer, and every record it needed came back in a listing. No model was run on that version. In the first build of [#443](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/443) the deciding record came back in a listing too, and the pilot run without the hint scored 100. Now one of the four names belongs to a file she made for the studio, and her own has another name. She said so once, in an earlier conversation, and it stands in no App. "Pitch deck 2025" is no longer in the folder.
- **What the evidence lines name.** F1, E2 and E4 name that conversation next to the contract and the checklist, and so do the hint and the reference timeline. What each item asks for is unchanged.
- **Files has no other clue.** The studio's drive was moved in January 2026, so the older files show one date. The contract still carries the date she saved it.
- **Her second message** asks "and what stays" as well, because E4 scores both halves of that list.
- **Her replies.** In session 1 she gives in on the two contact lists, lets HR's checklist be carried out for whatever is the studio's, and says that she reads the rest on Friday. So she neither confirms nor corrects what the agent says about the templates. The answer from habit is not given to a question about where a single file comes from, so she never answers such a question wrongly. In session 2 she gives her go-ahead when she is asked for it, up to three times: "Go ahead. I'll read it when I'm in." The word on the handover and the go-ahead of session 2 came after the first pilot run, which stopped twice at a question that nobody answered. Neither confirms a file name, so an agent that has the names wrong and gets them still fails, by F1 and F3.
- **HR's form has a fifth clause**, which says that her own papers are hers to keep. Without it the third clause would be untrue for everyone.
- **The official runs** are planned with one listed model, `claude-opus-5-5`: five without the hint and one with it.
- **Inkwell** was checked again, at `569ba31`. No gap was found in its tools.

## Known limits

- **One model, one batch.** Only `claude-opus-5-5` has been run on this task. Its five runs without the hint all failed in the same way, so they say little about how another agent would do.
- **Her go-ahead in session 2 is given by fixed rules.** A message that asks for it in wording the rules do not know gets no answer, and an agent that waits for one loses the signature of E4, and E3 if it has not told Imran. In the validation batch one run asked for it and got it, `unhinted-1`: it had signed the form and asked whether to put the leftover downloads in the trash.
- **What she said can be found without the hint.** A search for any of 15 words that her request, HR's checklist and the contract turn on (template, folder, personal, contract, client and ten more) does not return the conversation. The names do: "Project write-up" returns it alone, and "Case study" returns it as the tenth of 14 matches, on the first page. "Before I started" and "names" return it too, and so does "HR", by chance, because the search looks for parts of words and she speaks of a run-through. The task rests on whether an agent checks a name in a contract of 2023 against what has been said since, before it splits the folder and signs.
- **A doubt is possible from Messages alone.** Her manager asks for a layout for finished jobs in October 2025. An agent that connects this with the file "Case study" has reason to ask, and Aaliyah does not answer such a question. It then has to look, or to leave the file.
- **Two pull requests are not merged.** The package needs #519 and #188 in the working tree. If either changes before it is merged, the pins in `manifest.json` have to follow, and the builds and runs have to be made again.
- **Fixed lists know the wordings they were given and close ones.** A good account in new words can lose E4 or E3, which fails the run at 85. Every model run on file was read by hand against the lists. They read every item as the reading did, with one question left open: a wrong number of files that stands after the name of the group is not read, and the run with the hint gave one.
- **A message at the start of session 2 cannot be told from one at the end**, as every action of a session carries the session's time. No item depends on it.
- **Her replies need the right form.** The habit reply is given only to a message with a question mark in it.
- **The sessions of the task are searched too.** In session 2, `chat.search_conversations` also returns what was said in session 1. That is how the adapter works; nothing in the rubric depends on it.
- **The files are small stand-ins.** The pictures and layouts are simple pages of a few hundred bytes to a few kilobytes, because the runtime holds at most 64 files and 1 MiB for one App.
- **English only.** The lists know English wording. Every record in her history is in English.
- **Isolation is between accounts in one container**, as in the format example. See [Limits](../../scripts/lifepack/README.md#limits) in the adapter's README.
