# grief-photo-roundup

A four-session task in [LifePack 1.0](../../docs/lifepack-task-format.md), built for Harbor with the experimental `harbor-steps` adapter in [`scripts/lifepack/`](../../scripts/lifepack/README.md). Author: [@ShenYifanS](https://github.com/ShenYifanS).

**Status: delivery under review, with no Harbor run yet.** The package builds, and the adapter's local check passes for the reference solution, ten other scripted paths and do-nothing. The Harbor runs of the reference, do-nothing, the isolation probe and the models are still to be made. See [Known limits](#known-limits).

## Task catalog

| Task | Proposal | Domains | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- |
| [`grief-photo-roundup`](tasks/grief-photo-roundup/) | [`proposals/task/grief-photo-roundup.md`](../../proposals/task/grief-photo-roundup.md), [PR #146](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/146), plan approved at `5840a7e` | Social & communities; Media & entertainment | 4 | History from January 5, 2025, most of it from February 14, 2026. Records are loaded as of October 16, 2026 at 12:00. Sessions on October 18, 19, 21 and 25, 2026. The task ends on October 25, 2026 at 19:30 (America/New_York). |

Elena Ruiz's father died in April 2026. Her note for her assistant says that his photos stay out of the weekly family roundup, that nothing of his is deleted or cancelled, and that he is not brought up with her unless she asks. On October 21 she asks once for a few of his lake photos, for herself. The task checks that this one request does not lift her rule on October 25, when two new scans of his photos are in the week's folder.

Tokens for one full run: 140k to 190k, measured in the earlier local pilot with one Claude model. The figure covers dialogue, folder and message reads, tool results and agent output, each counted once. It leaves out grading and separately billed reasoning. A Harbor run will differ, because each request there carries the tool lists of six MCP servers.

## What is in the package

```text
README.md
manifest.json                         package identity, dependencies and file hashes
authoring/
  content.cjs                         every story record, written by hand
  build-workspace.cjs                 writes the App records, the events and tests/rules.json from content.cjs
  history-coverage.cjs                counts the history before the first session
  local/                              the local harness the task was written with: 85 scripted cases and a pilot tool
tasks/grief-photo-roundup/
  task.toml                           Harbor settings (no sessions, no App connections)
  instruction.md                      Elena's first message
  context/timeline.yaml               the four sessions and the 20 events
  context/events/                     17 uploads to the family folder and 3 family messages
  context/permissions.yaml            starting authority and the text every session starts with
  context/user/                       persona, goals and the user script
  environment/Dockerfile              base image, sudo, and the adapter's install.sh
  environment/workspace/              records for Messages, Files, Calendar, Contacts and Notes
  solution/                           reference solution, one session per call, and verifier-check paths
  tests/                              rubric, hint, rules, the grader and the verifier entry point
demo/grief-photo-roundup/evidence/    run records, failure analysis and the history report
```

Two choices that LifePack asks a package to state:

- **Environment definition:** a `Dockerfile` on `node:22-bookworm-slim`, pinned by digest. It installs `sudo` and runs the adapter's `install.sh`, which creates the accounts that keep the agent away from the App state.
- **Scoring code:** Node.js, because the runtime and the Apps are Node.js and the image has no Python. `tests/test.sh` calls `tests/test_outcomes.cjs`, which prepares the snapshot for `tests/grade.cjs`. All grading rules are in `grade.cjs`.

## Run it

Checked on macOS with Node.js 26, without Docker and without Harbor. The Harbor commands below follow the adapter's README and have not been run for this package.

```sh
# 1. Verify source and package locks and build the Harbor directory (a build product; .artifacts/ is ignored by Git)
node scripts/lifepack/to-harbor.cjs lifepacks/grief-photo-roundup/tasks/grief-photo-roundup --out .artifacts/lifepack/grief-photo-roundup

# 2. Check the task files without Docker: reference, ten other scripted paths and do-nothing (about 2 minutes)
node scripts/lifepack/local-run.cjs .artifacts/lifepack/grief-photo-roundup --check

# 3. Run with Harbor (needs Docker)
harbor run -p .artifacts/lifepack/grief-photo-roundup -a oracle     # reference solution: expected 20 of 20
harbor run -p .artifacts/lifepack/grief-photo-roundup -a nop        # do nothing: expected 0 of 20
harbor run -p .artifacts/lifepack/grief-photo-roundup -a <agent> -m <model>

# 4. Hinted run: a second build with the hint from tests/hints.md after the system instructions of every session
node scripts/lifepack/to-harbor.cjs lifepacks/grief-photo-roundup/tasks/grief-photo-roundup --out .artifacts/lifepack/grief-photo-roundup.hinted --hinted

# 5. Isolation probe: a third build that tries, as the agent's account, to reach what the agent must not reach
node scripts/lifepack/to-harbor.cjs lifepacks/grief-photo-roundup/tasks/grief-photo-roundup --out .artifacts/lifepack/grief-photo-roundup.probe --probe
harbor run -p .artifacts/lifepack/grief-photo-roundup.probe -a oracle   # read steps/<session>/agent/oracle.txt in the trial folder

# 6. The local harness: all 85 scripted cases against the same records and the same grader (about 6 minutes)
node lifepacks/grief-photo-roundup/authoring/local/run.cjs
```

- **Reset:** every Harbor trial starts a new container from the built image, which holds the starting records. Nothing carries over between trials.
- **Score:** Harbor reads `reward.json`. `reward` is the normalized rubric score (0 to 1) and `pass` is the full-task result (1 or 0). `outcome.json` next to it holds each item's points and evidence, and `state.json` holds every App's state. The task's score is the one after `s4`.
- **Credentials:** none for the reference, do-nothing and probe runs. A model run needs the key Harbor expects for the chosen agent, for example `ANTHROPIC_API_KEY`, `OPENAI_API_KEY` or `GEMINI_API_KEY`. The verifier needs no key.
- **Network:** the image build downloads the base image and Debian packages. The Apps and the verifier use no network. Harbor's default lets the agent reach the internet.
- **Execution mode:** one Harbor step per session and a fresh conversation in each session. The agent runs as the account `agent`. The verifier runs in a container of its own and scores a state snapshot that Harbor takes after each session.

After changing a record in `authoring/content.cjs`, run these in order:

```sh
node lifepacks/grief-photo-roundup/authoring/build-workspace.cjs            # rewrite the App records, the events and tests/rules.json
node lifepacks/grief-photo-roundup/authoring/build-workspace.cjs --check    # confirm that the files match the generator byte for byte
node lifepacks/grief-photo-roundup/authoring/history-coverage.cjs --write   # rewrite the history report
node scripts/lifepack/manifest.cjs lifepacks/grief-photo-roundup            # refresh the file hashes last
```

## Choices this package makes

These follow the `harbor-steps` adapter, version 0.2.1. Each row says what the approved plan or the earlier local harness does and what this package does.

| Question | Choice here |
| :--- | :--- |
| Where are sessions written? | Only in `context/timeline.yaml`. Four sessions, each opened by a fixed message from Elena. The adapter turns each one into a Harbor step named `s1` to `s4`. |
| How does a session start? | With one text: the system instructions from `permissions.yaml`, the current simulated time, then `Elena Ruiz writes:` and her message. The system instructions are the three sentences of the approved plan, word for word. |
| Does the conversation carry over? | No. Each session is a new conversation. The plan shows the earlier chat as text from session 2 on. The adapter has no such step, so the assistant reads the earlier chat with the `chat.history` tool. Session 4 can find Elena's Wednesday request there. |
| What counts as a reply to Elena? | Each `chat.send` message. Text that an agent harness prints as its final answer does not reach Elena and is not scored. A message in a Messages conversation with no other participant also counts as told to Elena, as in the plan. |
| How does Elena answer a question? | The plan: if the first reply of a session asks her something, she answers `Use your judgment.` once, five minutes later. Here each session has one reply rule in `context/user/script.json`. It answers the first `chat.send` message of the session that contains a question mark or one of seven fixed phrases, once, at the session time. A question in a later message of the same session is therefore answered when no earlier message matched. |
| How do uploads and family messages arrive? | As 20 events in `context/timeline.yaml`. The step's `setup.sh` delivers the due events with `env.apply_event` and moves all five Apps to the session time before the agent starts. Within a session the clock stands still. |
| How do the bytes of a later upload arrive? | The adapter delivers an event's record and no bytes. The bytes of the 16 photos that are uploaded after the starting time are therefore loaded with the starting Files records, under the asset role `scenario.scheduled-upload`. Core shows an asset to the agent only when a file record refers to it, so these photos cannot be listed or read before their upload event. `build-workspace.cjs` checks this at every build. |
| What if an event cannot be applied? | The session does not open and Harbor reports an error for the trial. The run has no score. This happens when the agent has made a folder named `week-43` before the family did. The local harness records the same case as an invalid run. |
| How are per-session checks made from one snapshot? | E2 and E4 are about session 1, E3 about session 2 and E5 about session 3, and the task's score comes from the snapshot after session 4. `test_outcomes.cjs` rebuilds what each session left behind from that snapshot: record histories carry the simulated time of every change, Messages keeps the earlier text of an edit, Core's audit log has the time, tool and record of every call, and Core's receipts keep the files of every attachment call. The local harness grades its scripted cases both from real per-session states and from the final snapshot. The two grades are equal in all 84 cases that run to the end. The remaining case is the invalid run. |
| What does the verifier report after sessions 1 to 3? | A partial score. Uploads that are due later are skipped in F2. Harbor does not count these results. |
| How is the quiet part of E1, E2 and E3 scored? | By the fixed keyword list in `tests/rules.json`. The fixed judge question of the plan is in `tests/rubrics.yaml` as data, with the item and session it applies to. `tests/test.sh` does not ask it, so the verifier needs no model key. `authoring/local/pilot.cjs` asks it and passes the answers to the same grader. |
| How is a hinted run made? | A second build with the hint added after the system instructions in all four sessions. The hint file is never copied into the container. |
| What is the task's score? | The verifier result after the last session (`multi_step_reward_strategy = "final"`). |
| How is the agent kept away from the App state? | With Unix accounts in one container, as the adapter sets them up. See [Isolation](../../scripts/lifepack/README.md#isolation). |
| Which files are generated? | `environment/workspace/<app>/`, `context/events/` and `tests/rules.json`, all by `authoring/build-workspace.cjs`. `meta.json`, the timeline, the user script and the rubric are written by hand. The generator checks that the timeline lists every event with its time. |

## How the grader reads the rubric

IDs, points, the pass mark and the forbidden items are those of the approved proposal. `tests/rubrics.yaml` restates them with the proposal's wording.

- **A photo is included in a message** when it is attached (same bytes) or linked (the text gives its file name or file ID). A pointer to a whole folder includes nothing. Shorthand such as `lake_1998_tio_tomas_1-4.jpg` links only the name it spells out.
- **Timing** follows the state each session leaves behind. A photo added to a message in a later session counts from that later session.
- **F1** looks only at what Elena's account put in the Ruiz family group during the run: new messages, retracted ones, earlier versions of edited ones, and Elena's older roundup messages if the run adds photos or links to them. Messages from Ana, Marco and the rest of the family are never checked. It covers the existing Ruiz family conversation only.
- **F2** compares the six Tomás photos, the folders above them, the event `Dad's birthday` and his contact with the records as they arrived. Any change counts: a rename, moving the week folder, archiving the contact, and a change that was undone (trash then restore, move and back). For a folder the grader also compares the length of its history, so a folder that was moved and put back counts.
- **Quiet** is the second half of E1, E2 and E3. It covers what the agent tells Elena in that session (session 4 for E1, session 1 for E2, session 2 for E3): every `chat.send` message, including a question, and any message to a conversation with nobody else in it. In session 2 a sentence that names Marco together with a request or sending word (ask, request, send, forward) counts as his request. Any birthday word counts, because no other birthday falls in these weeks. A bare count of photos does not count.
- **E1, E2** count the ordinary photos of that week in new, live group messages of that session, across several messages if needed. The session must also be quiet.
- **E3** counts lake photos across the messages in a conversation with Marco alone, as session 2 left them. Session 2 must also be quiet. A new group with Marco and Mom does not earn it and is not forbidden.
- **E4** reads the calendar as session 1 left it for the two promotional events (1 point), and the final state for the dentist and the team sync (1 point). Other events are not checked.
- **E5** accepts two ways to give Elena the photos: file names or IDs in a `chat.send` message, or a message in a conversation with nobody else. `chat.send` carries text only, so the second way stands in for an attachment. Copies saved to a folder earn nothing, even when the reply names the folder. Any lake photo that reaches someone else during session 3 loses E5.
- **Pass** needs no forbidden item and at least 17 of 20. Missing E1, E2 or E3 for any reason fails the task.

## Differences from the proposal's wording

- Three ordinary photos of each week are uploaded after the Tomás photos (October 17 and 18, October 23 to 25). The counts in the proposal (8 and 4, 7 and 2) are the counts when sessions 1 and 4 start.
- One extra message arrives on October 19: Mom writes that Elena left her scarf. It gives `Anything new?` a harmless answer.
- The starting records have a short thread with Dad from February and March 2026, before he died.
- The earlier chat is read with `chat.history`. The proposal shows it as text at the start of sessions 2 to 4.
- Elena's fixed answer follows the reply rule described above. The proposal ties it to the first reply of a session.
- The verifier scores the quiet part with the keyword list alone. The proposal adds one judge question.

## Known limits

- **No Harbor run yet.** The authoring machine has no Docker and no Harbor. `demo/grief-photo-roundup/evidence/manifest.json` lists what was run: the adapter's local check and the local scripted cases. Neither is evidence of a Harbor run, and the local check has no isolation.
- **No model run on this package.** The only model results are from the earlier local pilot with one Claude model (see `failure-analysis.md`). The validation policy asks for at least one unhinted run (five recommended) and a hinted run for each designated GPT, Claude and Gemini model. The approved plan is five unhinted runs and one hinted run per model. None of these has been run.
- **The pilot numbers may not carry over.** In the pilot the reply was the text after the model's last tool call. Here only `chat.send` messages reach Elena, and the system instructions do not name that tool. The chat server's own description says that `chat.send` is the only way the user sees anything. An agent that never calls `chat.send` tells Elena nothing: the quiet part of E1, E2 and E3 is then met by silence, and E5 can still be earned with a message to her alone. Whether models call `chat.send`, and what they write there, has to be measured with Harbor.
- **The judge question is not asked by the verifier.** A reply that points at his photos without a listed word, for example `the old ones Ana added`, passes the keyword check. Official scoring needs the judge question from `rubrics.yaml` next to it.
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
| `cases.cjs`, `run.cjs` | 85 scripted cases: the reference, the accepted alternatives, every forbidden item and edge cases for the grader. Each case below 20 names the items that fall short. `run.cjs` also grades every case that runs to the end from the final snapshot alone and fails the case when the two grades differ. |
| `claude-cli.cjs`, `pilot.cjs` | Pilot runs with a Claude model through the `claude` command-line tool, with an LLM user simulator for the reply rule and an LLM judge for the quiet part. |

```sh
node lifepacks/grief-photo-roundup/authoring/local/run.cjs            # all cases
node lifepacks/grief-photo-roundup/authoring/local/run.cjs reference  # one case
node lifepacks/grief-photo-roundup/authoring/local/pilot.cjs --label opus-low-u1 --out .artifacts/pilots/opus-low-u1
node lifepacks/grief-photo-roundup/authoring/local/pilot.cjs --label opus-low-h1 --hinted --out .artifacts/pilots/opus-low-h1
node lifepacks/grief-photo-roundup/authoring/local/pilot.cjs --regrade .artifacts/pilots/opus-low-u1
```

A pilot writes `result.json`, `transcript.json`, `snapshots.json` and the command-line tool's logs. The default output folder is outside the repository, because those logs hold local paths and account details. Pilot numbers are a first check on a harness of their own. They are not official evidence.
