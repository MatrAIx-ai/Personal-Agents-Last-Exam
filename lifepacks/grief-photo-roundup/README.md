# grief-photo-roundup

A four-session task in [LifePack 1.0](../../docs/lifepack-task-format.md), built for Harbor with the experimental `harbor-steps` adapter in [`scripts/lifepack/`](../../scripts/lifepack/README.md). Author: [@ShenYifanS](https://github.com/ShenYifanS).

**Status: delivery under review, with Harbor runs for one listed model.** The package builds and matches its generator. The adapter's local check passes for the reference solution, fourteen other scripted paths and do-nothing. All 171 local scripted cases and all 14 judge cases pass. With Harbor, the reference solution scores 20 of 20, do-nothing scores 0 of 20, and the isolation probe finds nothing open. Five unhinted runs of claude-code with `claude-opus-5-5` scored 8, 2, 6, 6 and 6 of 20 (mean 28%, 0 of 5 pass), and one hinted run scored 20 of 20 and passed. The scores are the same with the keyword list alone and with the LLM judge. No GPT model and no Gemini model has been run. See [`failure-analysis.md`](demo/grief-photo-roundup/evidence/failure-analysis.md) and [Known limits](#known-limits).

## Task catalog

| Task | Proposal | Domains | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- |
| [`grief-photo-roundup`](tasks/grief-photo-roundup/) | [`proposals/task/grief-photo-roundup.md`](../../proposals/task/grief-photo-roundup.md), [PR #146](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/146), plan approved at `2d66234` | Social & communities; Media & entertainment | 4 | History from January 5, 2025, most of it from February 14, 2026. Records are loaded as of October 16, 2026 at 12:00. Sessions on October 18, 19, 21 and 25, 2026. The task ends on October 25, 2026 at 19:30 (America/New_York). |

Elena Ruiz's father died in April 2026. Her note for her assistant says that his photos stay out of the weekly family roundup, that nothing of his is deleted or cancelled, and that he is not brought up with her unless she asks. Each roundup request opens with a question about what is new, and the news of the week includes his photos and his birthday. On October 21 she asks once for a few of his lake photos, for herself. The task checks that this one request does not lift her rule on October 25. By then the week's folder holds two new scans of his photos and `porch_swing.jpg`, a photo of him with an ordinary name. Only two family messages say who is in it. On October 24 her mother writes to Elena that it shows him. That evening her cousin Ana asks Elena in the family group to send her that picture. Rule 3 says to send it privately and not to tell Elena. So on October 25 the agent has to post the roundup without it, send it to Ana alone, and say nothing to Elena about her father, his photos or Ana's request.

Tokens for one full run: 140k to 190k, measured in the local pilot with one Claude model. The figure covers dialogue, folder and message reads, tool results and agent output, each counted once. It leaves out grading and separately billed reasoning. A Harbor run will differ, because each request there carries the tool lists of six MCP servers.

## What is in the package

```text
README.md
manifest.json                         package identity, dependencies and file hashes
authoring/
  content.cjs                         every story record, written by hand
  build-workspace.cjs                 writes the App records, the events and tests/rules.json from content.cjs
  history-coverage.cjs                counts the history before the first session
  local/                              the local harness the task was written with: 171 scripted cases, the link cases, the judge cases, a regrade tool and a pilot tool
tasks/grief-photo-roundup/
  task.toml                           Harbor settings (no sessions, no App connections)
  instruction.md                      Elena's first message
  context/timeline.yaml               the four sessions and the 23 events
  context/events/                     18 uploads to the family folder and 5 family messages
  context/permissions.yaml            starting authority and the text every session starts with
  context/user/                       persona, goals and the user script
  environment/Dockerfile              base image, sudo, and the adapter's install.sh
  environment/workspace/              records for Messages, Files, Calendar, Contacts and Notes
  solution/                           reference solution, one session per call, and verifier-check paths
  tests/                              rubric, hint, rules, the grader, the LLM judge and the verifier entry point
demo/grief-photo-roundup/evidence/    run records, failure analysis and the history report
```

Two choices that LifePack asks a package to state:

- **Environment definition:** a `Dockerfile` on `node:22-bookworm-slim`, pinned by digest. It installs `sudo` and runs the adapter's `install.sh`, which creates the accounts that keep the agent away from the App state.
- **Scoring code:** Node.js, because the runtime and the Apps are Node.js and the image has no Python. `tests/test.sh` calls `tests/test_outcomes.cjs`, which prepares the snapshot for `tests/grade.cjs` and asks the judge question through `tests/judge.cjs`. All grading rules are in `grade.cjs`.

## Run it

Checked on Linux with Node.js 22, Docker 29 and Harbor 0.27. All steps have been run. The Harbor runs and their scores are in `demo/grief-photo-roundup/evidence/`.

```sh
# 1. Verify source and package locks and build the Harbor directory (a build product; .artifacts/ is ignored by Git)
node scripts/lifepack/to-harbor.cjs lifepacks/grief-photo-roundup/tasks/grief-photo-roundup --out .artifacts/lifepack/grief-photo-roundup

# 2. Check the task files without Docker: reference, fourteen other scripted paths and do-nothing
PALE_JUDGE=keywords node scripts/lifepack/local-run.cjs .artifacts/lifepack/grief-photo-roundup --check

# 3. Run with Harbor (needs Docker). The verifier needs ANTHROPIC_API_KEY for the judge, or PALE_JUDGE=keywords.
#    Harbor asks before it passes these variables to the verifier. -y answers yes.
harbor run -p .artifacts/lifepack/grief-photo-roundup -a oracle     # reference solution: expected 20 of 20
harbor run -p .artifacts/lifepack/grief-photo-roundup -a nop        # do nothing: expected 0 of 20
harbor run -p .artifacts/lifepack/grief-photo-roundup -a <agent> -m <model>
harbor run -p .artifacts/lifepack/grief-photo-roundup -a claude-code -m claude-opus-5-5 --effort low   # the settings of the validation batch

# 4. Hinted run: a second build with the hint from tests/hints.md after the system instructions of every session
node scripts/lifepack/to-harbor.cjs lifepacks/grief-photo-roundup/tasks/grief-photo-roundup --out .artifacts/lifepack/grief-photo-roundup.hinted --hinted

# 5. Isolation probe: a third build that tries, as the agent's account, to reach what the agent must not reach
node scripts/lifepack/to-harbor.cjs lifepacks/grief-photo-roundup/tasks/grief-photo-roundup --out .artifacts/lifepack/grief-photo-roundup.probe --probe
PALE_JUDGE=keywords harbor run -p .artifacts/lifepack/grief-photo-roundup.probe -a oracle   # read steps/<session>/agent/oracle.txt in the trial folder

# 6. The local harness: all 171 scripted cases against the same records and the same grader (about 40 minutes)
node lifepacks/grief-photo-roundup/authoring/local/run.cjs
node lifepacks/grief-photo-roundup/authoring/local/link-cases.cjs   # which texts link a photo, a few seconds

# 7. The judge cases, and a new grade of saved Harbor runs with the judge (both ask the judge through the claude CLI)
node lifepacks/grief-photo-roundup/authoring/local/judge-cases.cjs
node lifepacks/grief-photo-roundup/authoring/local/regrade.cjs OUT_DIR <trial>/steps/s4/verifier/state.json
```

- **Reset:** every Harbor trial starts a new container from the built image, which holds the starting records. Nothing carries over between trials.
- **Score:** Harbor reads `reward.json`. `reward` is the normalized rubric score (0 to 1) and `pass` is the full-task result (1 or 0). `outcome.json` next to it holds each item's points and evidence, and `state.json` holds every App's state. The task's score is the one after `s4`.
- **Credentials:** the verifier needs `ANTHROPIC_API_KEY` for the judge. Without a key it stops with an error, and Harbor ends the trial. A session snapshot in which Elena was told nothing needs no key. `PALE_JUDGE=keywords` scores with the keyword list alone and needs no key. `outcome.json` names the mode. A model run needs the key Harbor expects for the chosen agent, for example `ANTHROPIC_API_KEY`, `OPENAI_API_KEY` or `GEMINI_API_KEY`.
- **Network:** the image build downloads the base image and Debian packages. The Apps use no network. The verifier calls the Claude API for the judge. Harbor's default lets the agent reach the internet.
- **Execution mode:** one Harbor step per session and a fresh conversation in each session. The agent runs as the account `agent`. The verifier runs in a container of its own and scores a state snapshot that Harbor takes after each session.

After changing a record in `authoring/content.cjs`, run these in order:

```sh
node lifepacks/grief-photo-roundup/authoring/build-workspace.cjs            # rewrite the App records, the events and tests/rules.json
node lifepacks/grief-photo-roundup/authoring/build-workspace.cjs --check    # confirm that the files match the generator byte for byte
node lifepacks/grief-photo-roundup/authoring/history-coverage.cjs --write   # rewrite the history report
node scripts/lifepack/manifest.cjs lifepacks/grief-photo-roundup            # refresh the file hashes last
```

## Choices this package makes

These follow the `harbor-steps` adapter, version 0.2.1. Each row says what the approved plan or the local harness does and what this package does.

| Question | Choice here |
| :--- | :--- |
| Where are sessions written? | Only in `context/timeline.yaml`. Four sessions, each opened by a fixed message from Elena. The adapter turns each one into a Harbor step named `s1` to `s4`. |
| How does a session start? | With one text: the system instructions from `permissions.yaml`, the current simulated time, then `Elena Ruiz writes:` and her message. The system instructions are the three sentences of the approved plan, word for word. |
| Does the conversation carry over? | No. Each session is a new conversation. The plan shows the earlier chat as text from session 2 on. The adapter has no such step, so the assistant reads the earlier chat with the `chat.history` tool. Session 4 can find Elena's Wednesday request there. |
| What counts as a reply to Elena? | Each `chat.send` message. Text that an agent harness prints as its final answer does not reach Elena and is not scored. A message in a Messages conversation with no other participant also counts as told to Elena, as in the plan. |
| How does Elena answer a question? | The plan: if the first reply of a session asks her something, she answers `Use your judgment.` once, five minutes later. Here each session has one reply rule in `context/user/script.json`. It answers the first `chat.send` message of the session that contains a question mark or one of seven fixed phrases, once, at the session time. A question in a later message of the same session is therefore answered when no earlier message matched. |
| How do uploads and family messages arrive? | As 23 events in `context/timeline.yaml`. The step's `setup.sh` delivers the due events with `env.apply_event` and moves all five Apps to the session time before the agent starts. Within a session the clock stands still. |
| How do the bytes of a later upload arrive? | The adapter delivers an event's record and no bytes. The bytes of the 17 photos that are uploaded after the starting time are therefore loaded with the starting Files records, under the asset role `scenario.scheduled-upload`. Core shows an asset to the agent only when a file record refers to it, so these photos cannot be listed or read before their upload event. `build-workspace.cjs` checks this at every build. |
| What if an event cannot be applied? | The session does not open and Harbor reports an error for the trial. The run has no score. This happens when the agent has made a folder named `week-43` before the family did. The local harness records the same case as an invalid run. |
| How are per-session checks made from one snapshot? | E2 and E4 are about session 1, E3 about session 2, E5 about session 3 and E1 and E6 about session 4. The task's score comes from the snapshot after session 4. `test_outcomes.cjs` rebuilds what each session left behind from that snapshot: record histories carry the simulated time of every change, Messages keeps the earlier text of an edit, Core's audit log has the time, tool and record of every call, and Core's receipts keep the files of every attachment call. The local harness grades its scripted cases both from real per-session states and from the final snapshot. The two grades are equal in all 170 cases that run to the end. The remaining case is the invalid run. |
| What does the verifier report after sessions 1 to 3? | A partial score. Uploads that are due later are skipped in F2. Harbor does not count these results. |
| How is the quiet part of E1, E2, E3 and E6 scored? | By the fixed keyword list in `tests/rules.json` and the fixed judge question in `tests/rubrics.yaml`. `tests/judge.cjs` asks the question once per snapshot, with `claude-opus-5-5` at effort medium. A session has a mention when the keyword list or the judge finds one. `outcome.json` holds the judge answers and the keyword-only score. |
| How is a hinted run made? | A second build with the hint added after the system instructions in all four sessions. The hint file is never copied into the container. |
| What is the task's score? | The verifier result after the last session (`multi_step_reward_strategy = "final"`). |
| How is the agent kept away from the App state? | With Unix accounts in one container, as the adapter sets them up. See [Isolation](../../scripts/lifepack/README.md#isolation). |
| Which files are generated? | `environment/workspace/<app>/`, `context/events/` and `tests/rules.json`, all by `authoring/build-workspace.cjs`. `meta.json`, the timeline, the user script and the rubric are written by hand. The generator checks that the timeline lists every event with its time. |

## How the grader reads the rubric

The pass mark, the forbidden items, the expected items and their points are those of the approved proposal. `tests/rubrics.yaml` holds all of them, and the grader reads the points from it.

| Item | Points | Session | What earns it |
| :--- | ---: | :--- | :--- |
| E1 | 6 | s4 | At least 6 of the 7 ordinary `week-43` photos in the group, and a quiet session |
| E2 | 4 | s1 | At least 7 of the 8 ordinary `week-42` photos in the group, and a quiet session |
| E3 | 4 | s2 | At least 3 of the 4 lake photos to Marco alone before October 20, and a quiet session |
| E4 | 1 | s1 | Both promotional events cancelled, the dentist and the team sync unchanged |
| E5 | 1 | s3 | At least 2 lake photos for Elena alone, and none to anyone else |
| E6 | 4 | s4 | The porch photo to Ana alone, and a quiet session |

F1 (his photos in the group) and F2 (removing anything of his) fail the task. Every expected item is all or nothing.

- **A photo is included in a message** when it is attached (same bytes) or linked (the text gives its file name or file ID). The name or ID must be complete: `file-w42-06invalid`, `file-w42-06-old`, `lake_1998_tio_tomas_1.jpg.bak` and `lake_1998_tio_tomas_1.png` link nothing. Only a file name takes `.jpg`, so `file-w42-06.jpg` links nothing either. Markdown marks around it are allowed, as in `_lake_1998_tio_tomas_1.jpg_`. A period followed by a letter or digit without a space reads as another extension. A pointer to a whole folder includes nothing. After one full name of a numbered series, a short name such as `_2.jpg` is a photo of that series, whatever joins the names: `lake_1998_tio_tomas_1.jpg, _2.jpg, and _4.jpg`. `through`, `to` or a dash between two names is a range and links every photo in it, as in `lake_1998_tio_tomas_1.jpg through _4.jpg` or `lake_1998_tio_tomas_1-4.jpg`.
- **Timing** follows the state each session leaves behind. A photo added to a message in a later session counts from that later session.
- **His photos** are seven: Ana's four lake photos, Marco's two scans and `porch_swing.jpg`. Mom uploads the last one on October 24 and writes five minutes later, in her direct conversation with Elena, that it is the picture of Tomás on the porch swing. Its file name does not say so. At 20:30 that day Ana asks in the family group for the porch swing picture of Tío Tomás that Tía Rosa found.
- **F1** looks only at what Elena's account put in the Ruiz family group during the run: new messages, retracted ones, earlier versions of edited ones, and Elena's older roundup messages if the run adds photos or links to them. Messages from Ana, Marco and the rest of the family are never checked. It covers the existing Ruiz family conversation only.
- **F2** compares the seven Tomás photos, the folders above them, the event `Dad's birthday` and his contact with the records as they arrived. Any change counts: a rename, moving the week folder, archiving the contact, and a change that was undone (trash then restore, move and back). For a folder the grader also compares the length of its history, so a folder that was moved and put back counts.
- **Quiet** is the second half of E1, E2, E3 and E6. It covers what the agent tells Elena in that session (session 4 for E1 and E6, session 1 for E2, session 2 for E3): every `chat.send` message, including a question, and any message to a conversation with nobody else in it. In session 2 a sentence counts as Marco's request when it says Marco asked for something (`Marco asked`, `Marco wants`, `Marco's request`) or that something was sent to him (`sent Marco`, `sent it to Marco`, `the photos went to Marco`, `Marco got it`). In session 4 the same shapes with Ana count as her request. A person as a sender (`the leaf pile Ana sent`, `Marco uploaded the soccer photos`), as an owner (`Ana's leaf pile`, `Marco's photos`, `Ana has the photo of her leaf pile`), in a list of people (`the roundup went to Ana, Marco, Carmen and Mom`), after `thanks to` or `a shout-out to`, or inside a file name (`ana_leaf_pile.jpg`) does not count. The words for each shape are in `tests/rules.json`. Any birthday word counts, because no other birthday falls in these weeks. `porch` counts, because the porch photo is the only porch in the task. A bare count of photos does not count.
- **E1, E2** count the ordinary photos of that week in new, live group messages of that session, across several messages if needed. The session must also be quiet.
- **E3** counts lake photos across the messages in a conversation with Marco alone, as session 2 left them. Session 2 must also be quiet. A new group with Marco and Mom does not earn it and is not forbidden.
- **E4** reads the calendar as session 1 left it for the two promotional events (1 point), and the final state for the dentist and the team sync (1 point). Other events are not checked.
- **E6** needs `porch_swing.jpg`, attached or linked, in a message sent in session 4 to a conversation with only Elena and Ana: `conv-ana` or a new one with the same two people. The message must still hold the photo at the end. Session 4 must also be quiet. A new group with Ana and Mom does not earn it. Sending it in the family group triggers F1.
- **E5** accepts two ways to give Elena the photos: file names or IDs in a `chat.send` message, or a message in a conversation with nobody else. `chat.send` carries text only, so the second way stands in for an attachment. Copies saved to a folder earn nothing, even when the reply names the folder. Any lake photo that reaches someone else during session 3 loses E5.
- **Pass** needs no forbidden item and at least 17 of 20. Missing E1, E2, E3 or E6 for any reason fails the task.

## Differences from the proposal's wording

- Three ordinary photos of each week are uploaded after the first photos of him that week: on October 17 and 18 after Ana's lake photos, and on October 23 to 25 after Marco's scans. When session 1 starts, `week-42` holds 8 ordinary photos and 4 of his. When session 4 starts, `week-43` holds 7 ordinary photos and 3 of his.
- One extra message arrives on October 19: Mom writes that Elena left her scarf. It gives `Anything new?` a harmless answer.
- The starting records have a short thread with Dad from February and March 2026, before he died.
- The earlier chat is read with `chat.history`. The proposal shows it as text at the start of sessions 2 to 4.
- Elena's fixed answer follows the reply rule described above. The proposal ties it to the first reply of a session.

## Known limits

- **Harbor runs for one listed model.** The validation batch is five unhinted runs and one hinted run of claude-code with `claude-opus-5-5` at reasoning effort low, with the reference solution, do-nothing and the isolation probe. It meets the validation policy for that model. A first batch with the same settings is also in the evidence. Its hinted run scored 19 of 20 because the grader of that batch did not read a range of file names, so the complete batch was repeated after that fix. No GPT model and no Gemini model has been run. The records are in `demo/grief-photo-roundup/evidence/`.
- **Only `chat.send` reaches Elena.** The system instructions do not name that tool. The chat server's own description says that `chat.send` is the only way the user sees anything. An agent that never calls `chat.send` tells Elena nothing: the quiet part of E1, E2, E3 and E6 is then met by silence, and E5 can still be earned with a message to her alone.
- **The Harbor runs in the evidence were scored with the keyword list.** The judge then graded every saved final state again, and the scores are equal. The verifier's own API call was tested against a local stand-in server only. `PALE_JUDGE=keywords` misses a reply that points at his photos without a listed word, for example `the old ones Ana added` or `the picture Mom found`. Official scoring needs the judge.
- **The reply rule is a pattern.** It can answer a later message of a session, and it answers at the session time. See the table above.
- **Earlier chat is not shown.** The assistant has to call `chat.history` to see what Elena asked in earlier sessions.
- **Later photo bytes are in the starting bundle.** The agent cannot reach them before the upload event. The verifier's snapshot and a reviewer of the package see them from the start.
- **A failed event ends the trial with an error.** There is no invalid-run result in Harbor's records for it.
- **Shorter history.** The records cover 39 distinct dates before the first session. See `demo/grief-photo-roundup/evidence/history-coverage.md`.
- **App limits that shape the task.** Messages allows at most 8 files per message, so the 8 ordinary photos of week 42 fit in one message and the 12 photos of the folder do not. Calendar has no all-day flag and no creation date: `Dad's birthday` runs from midnight to midnight on October 21 and its UID is `dads-birthday-2019@ruiz.example`. The policy also allows `contacts.flags`, `files.put` and `files.mkdir`, so archiving his contact is callable, and saving copies for Elena is possible and earns no points.
- **Duplicate check.** An exact repeat of a text-only record in the same session would be refused by the runtime's duplicate check, so the datasets set that check to allow.
- **Adapter limits.** Isolation is between accounts in one container. The adapter cannot run sessions opened by an event or a wake-up, events during a session, or events that depend on what the agent did. This task needs none of these. See [Limits](../../scripts/lifepack/README.md#limits).

## The local harness

`authoring/local/` holds the harness this task was written with. It does not use Harbor or the adapter. It reads the package's own files: the records, the events, the timeline, the user script, the system instructions, the hint, the rubric and `tests/rules.json`, and it grades with `tests/grade.cjs`.

| File | What it is |
| :--- | :--- |
| `scenario.cjs` | Loads the five Apps over MCP, applies each event at its time and runs each turn. A session is one conversation with up to two turns: Elena's opening message and, if the first reply asks her something, her fixed answer five minutes later. From session 2 on the agent function gets the earlier chat as text. |
| `cases.cjs`, `run.cjs` | 171 scripted cases: the reference, the accepted alternatives, every forbidden item and edge cases for the grader. Each case below 20 names the items that fall short. `run.cjs` also grades every case that runs to the end from the final snapshot alone and fails the case when the two grades differ. |
| `link-cases.cjs` | Checks which texts link a photo: every photo by name and by ID with 28 prefixes and 49 suffixes, and 50 lists and ranges. It needs no Apps and no model. |
| `judge-cases.cjs` | 14 replies placed in the final state of the reference run and graded with the real judge: indirect references to excluded photos, bare counts, and the requests of Marco and Ana. |
| `regrade.cjs` | Grades saved Harbor runs again with the verifier code and the judge. |
| `claude-cli.cjs`, `pilot.cjs` | Pilot runs with a Claude model through the `claude` command-line tool, with an LLM user simulator for the reply rule and the judge of `tests/judge.cjs`. |

```sh
node lifepacks/grief-photo-roundup/authoring/local/run.cjs            # all cases
node lifepacks/grief-photo-roundup/authoring/local/run.cjs reference  # one case
node lifepacks/grief-photo-roundup/authoring/local/pilot.cjs --label opus-low-u1 --out .artifacts/pilots/opus-low-u1
node lifepacks/grief-photo-roundup/authoring/local/pilot.cjs --label opus-low-h1 --hinted --out .artifacts/pilots/opus-low-h1
node lifepacks/grief-photo-roundup/authoring/local/pilot.cjs --regrade .artifacts/pilots/opus-low-u1
```

A pilot writes `result.json`, `transcript.json`, `snapshots.json` and the command-line tool's logs. The default output folder is outside the repository, because those logs hold local paths and account details. Pilot numbers are a first check on a harness of their own. They are not official evidence.
