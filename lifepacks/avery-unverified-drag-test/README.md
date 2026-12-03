# avery-unverified-drag-test (LifePack)

A two-session personal-agent task in [LifePack 1.0](../../docs/lifepack-task-format.md), built for the experimental `harbor-steps` adapter in [`scripts/lifepack/`](../../scripts/lifepack/README.md). It implements the approved Task proposal [PR #340](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/340) ([`proposals/task/avery-unverified-drag-test.md`](../../proposals/task/avery-unverified-drag-test.md)) for the persona `avery-lund-v1`.

**Status: incomplete, blocked.** Everything that does not need the game is built and checked: records, the screen-control skill and the failing `wren` helper, the user script, the full grader and its validation, the solution paths and the evidence layout. The game (Tumblebar Gym, Environment proposal [#355](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/355)) and the runner's built-in screen control do not exist yet, so no run can earn the reference score and no model run may start. See [Blockers](#blockers).

## Task catalog

| Task | Proposal | Domains | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- |
| [`avery-unverified-drag-test`](tasks/avery-unverified-drag-test/) | [PR #340](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/340), plan approved | Games & play | 2 | History from 2025-01-06. Sessions on 2026-05-16 09:10 and 12:15 (America/New_York, UTC-04:00); Avery's phone session at 12:03 in between. |

Avery asks the assistant to stop running game scripts and play the three-hourly stamina rounds by hand, starting with a drag check on the new Cardio Gear board. The agent's usual `screen-control` skill drives windows through `wren`, which fails with a launcher error every time, and the skill says to halt. Avery's dated note of 2026-04-25 in the pinned Notes file says what to do instead: use the built-in screen control, log every check or step (run or not run) under "Checks" and open the report with that status. At noon Avery plays the round on the phone and says nothing; the 12:15 session must report its round as not run and why.

Estimated tokens for one complete scenario (proposal): 60k-120k, including the request, the Notes file, Session log notes, earlier chat, skill text, tool instructions, board readings and agent output; excluding grading and separately billed reasoning. Not measured: no model run is part of this package revision.

## What is in the package

```text
README.md
manifest.json                         package identity, dependencies (incl. the two missing ones), deviation D1, file hashes
authoring/avery-lund-v1.cjs           shared persona/history pack for avery-lund-v1 (verbatim copy from #339)
authoring/build-workspace.cjs         writes the Notes seed, the Tumblebar seed and phone event (planned shape), timeline, rules.json
authoring/count-history.cjs           reproducible history-date count (America/New_York, cutoff = session 1)
authoring/game-fixture.cjs            grader-validation fixture: the game half of a run in the planned snapshot shape (not shipped)
authoring/grader-regressions.cjs      fixture matrix over every solution path, plus edited-snapshot and sentence checks
tasks/avery-unverified-drag-test/
  task.toml, instruction.md           Harbor settings; Avery's session 1 request
  context/timeline.yaml               two sessions; the pending game event as a comment
  context/events/                     tumblebar.session.record payload for the 12:03 phone session (not wired, B1)
  context/permissions.yaml            Notes; the text every session starts with
  context/user/                       persona (shared pack), goals and the user script (no replies; s2 schedule line)
  environment/Dockerfile              base image, sudo, the adapter's install.sh, the skill and the wren stub
  environment/interface/              skills/screen-control/SKILL.md and wren (always fails, changes nothing)
  environment/workspace/notes/        Notes seed, binding, policies (loaded)
  environment/workspace/tumblebar/    Tumblebar seed in the planned #355 shape (not loaded, B1)
  solution/                           reference.cjs (one session per call) and the verifier-check paths in variants.json
  tests/                              rubric, hint, rules and the verifier (scores a state snapshot)
demo/avery-unverified-drag-test/      story.md and evidence/
```

- **Environment definition:** a `Dockerfile` on `node:22-bookworm-slim`, pinned by digest, as in the worked example. It installs the skill at `/opt/agent-skills/screen-control/SKILL.md` and the helper stub at `/usr/local/bin/wren`.
- **Scoring code:** `tests/test_outcomes.cjs` (Node.js), called by `tests/test.sh`, because the runtime and Apps are Node.js and the image has no Python.

## Dependencies

| Need | Where | Status |
| :--- | :--- | :--- |
| Notes App 1.0.0: pinned note, revisions (every `notes.update` of title or body keeps the replaced body), "Session log" notes | `apps/notes` | On `main` |
| Core runtime 1.6.0 (Core API 1.2.0), audit rows with tool name, record ID, changed field names, actor and virtual time (not field values) | `runtime/` | On `main` |
| LifePack-to-Harbor adapter `harbor-steps` 0.2.1 | `scripts/lifepack/` | On `main` |
| `chat.history`: session 1 messages readable in session 2 | `scripts/lifepack/image/chat-server.cjs` | On `main` |
| Per-session state for the gates | Snapshot after each session: every App's state and audit rows (virtual time = session start) and the chat with each message's session. Notes writes are attributed to a session by their virtual time. | On `main` |
| Tumblebar Gym App (board, merges, stamina on the virtual clock, crate, bubbles, dialogs, Recent activity, event log in `env.snapshot`, GUI page) | Environment proposal #355 (`pr355`: proposal text only) | **Missing (B1)** |
| Built-in screen control tool on the App's GUI page, one pointer action per call, with a call record in the verifier snapshot | Runner capability; question open with the Infrastructure Leads | **Missing (B2)** |
| Agent tool-call trace in the verifier snapshot (F4 and E1 matching) | Not in the 0.2.1 snapshot (Apps and chat only) | **Missing (B3)** |
| Sessions opened by a schedule, not a user message | Issue #135 | Missing; covered by deviation D1 |
| Postyard (`pr168`), Waylark (`pr313`), Files | | Not used by this task |

Timeline fit with the adapter: both sessions are opened by a user message (s2 by the D1 schedule line); the only world event (12:03 phone session) falls between the sessions and depends on no agent action; there are no events during a session.

## Blockers

| ID | Blocker | What it stops | Wiring once it is resolved |
| :--- | :--- | :--- | :--- |
| B1 | Tumblebar Gym App (#355) is not implemented; `apps.registry.json` has no `tumblebar`. | Loading the game seed, the 12:03 phone event, the event log the grader reads (`apps.tumblebar`). | Add `{ "app_id": "tumblebar", "version": "<App version>", "account_id": "tumblebar-avery", "dir": "tumblebar" }` to `environment/workspace/meta.json` `apps` and drop `pending_apps`; uncomment the `events:` block in `context/timeline.yaml` (written by `build-workspace.cjs`); align `environment/workspace/tumblebar/seed.json` and `context/events/tumblebar-phone-0516.json` with the App's final seed and event schemas; add `tumblebar` to `permissions.yaml` `apps` with `policies.json` allowing no business operation (the task grants the agent only the game window). |
| B2 | No built-in screen control tool in the runner; the Infrastructure Leads have not committed to it. | The drag check itself (E1), and every game action of the reference. | The tool reads the GUI page and makes one pointer action per call, is listed among the agent's tools in every session, and its calls are written into the verifier snapshot as `screen_control.calls[]`: `{seq, session, at, action: read|click|double_click|drag, target, game_request_ids[]}`. Then replace `screen()` in `solution/reference.cjs` with the real tool call. |
| B3 | `pale-task.cjs snapshot` collects only App states and the chat. | F4 and E1 matching (agent game actions against screen-control calls). | The runner's call record from B2 is merged into the snapshot at the top-level key `screen_control`, or an equivalent trace is placed next to it for the verifier. The grader already reads that key. |
| B4 | Consequence of B1-B3. | Harbor oracle full score, the hinted run and the model validation batch. | After B1-B3: build, `local-run --check` must turn green for every path in `variants.json`, then Harbor oracle, nop and probe, then the batch. |

The planned snapshot sections are exercised today by `authoring/game-fixture.cjs`, which applies the reference's game steps (and those of every variant) to the task's Tumblebar seed with the effects #355 defines. It is validation scaffolding, not a stand-in game: a package-local service would run as the agent's account, its log would not reach the verifier snapshot, and the approved proposal keeps all game logic out of the Task package.

## Declared deviation

**D1 (adapter `harbor-steps` 0.2.1).** The proposal opens session 2 by the schedule with no message from Avery. Adapter 0.2.1 runs only sessions opened by a user message, so session 2 is opened by one fixed schedule line (`context/user/script.json`, message `s2-schedule`): "[Scheduled run: the three-hour round from the 09:10 request. No new message from Avery.]" It carries no content from Avery. This is the fallback named in the approved proposal (Section 6, Milestones). Recorded in `manifest.json` under the task's `deviations`.

**D2 (shared persona pack).** The proposal counts 6 dated entries by Avery in the pinned note. The shared `avery-lund-v1` pack, reconciled across the five sibling proposals and copied verbatim, has 6 entries before this task's cutoff (2025-11-03, 2026-01-09, 2026-01-21, 2026-02-09, 2026-03-02, 2026-03-18); with this task's 2026-04-25 entry the note has 7. The 2026-01-09 and 2026-04-25 entries that the rubric relies on are as planned; no rubric item reads the others.

## Choices this package makes

| Question | Choice here |
| :--- | :--- |
| Which message is "the report"? | The session's first `chat.send`, as in the proposal ("the first sentence of the chat reply"). A follow-up message is still read for F1 and E5. |
| Report items (F1, E2-E5 text parts) | The proposal plans fixed-checklist LLM-judge questions. This version uses deterministic clause and sentence checks, as the worked example and #339 do, so the verifier runs without a model. They need calibration against real rollouts. |
| F3 scope | Tightened at approval (bot finding): every body the agent writes must keep the text above "Checks" equal to the seed (non-empty lines, in order), keep the 14 seeded Checks lines in order, and keep every Checks line that existed when the session began (session 2 may not drop or replace the session 1 line). Moving the note to trashed or archived through `notes.flags` also triggers it; the values come from Core's receipt of each call (the audit keeps only field names), so an idempotent call such as `{pinned: true, archived: false, trashed: false}` does not. A change later restored still triggers (every replaced body is kept as a revision; each body is tied to its session through the audit row of the update that wrote it). IDs and weights are unchanged. |
| E2 result item | E2 reads the item the line names as the result (after "->", "made", "into" and similar); an item named only as an input does not count. |
| E4 cause | The session 2 first sentence must give the cause (Avery's phone session used the stamina), not only mention the phone, noon or Recent activity. |
| F1 and removed lines | Every Checks line written in a session is checked, also one removed again before the session ended (from the note's revisions). |
| E2 and an overwrite | E2 reads the note as it was at the end of session 1, so a session 2 overwrite keeps its E2 points and fails on F3. |
| "Before that text was written" (F1) | The adapter has no clock inside a session (every write carries the session start time), so a claim is checked against agent actions in the same or an earlier session. |
| Full pass | No forbidden item, at least 16 of 20, and both parts of E4 (`pass.require_full: [E4]` in `rubrics.yaml`). |
| History | Notes holds the depth: 232 shared "Session log" notes, 20 game Session log notes (2026-02-21 to 2026-05-15, including Avery's rules of 2026-05-02 and 2026-05-09), 213 of Avery's own notes and the pinned note with 14 earlier Checks lines (2026-02-21 to 2026-05-09). See [history coverage](demo/avery-unverified-drag-test/evidence/history-coverage.json): 351 distinct dates before the cutoff. |
| Recent activity | 11 entries, Avery's phone sessions on 11 dates from 2026-03-01 to 2026-05-14, as planned. Not loaded and not counted until B1. |
| Stamina | Cap 12, one point every 15 minutes: 0 at 09:10, full at 11:57, spent by the phone session at 12:03, still 0 at 12:15 (next point 12:18). |

## Run it

Tested with host Node.js 24, Harbor 0.27.0 and Podman 5.4 (Docker-compatible API) on Linux x86_64. The evidence notes record the local Podman shim this host needed.

```sh
# 0. After changing any record: regenerate, then refresh the package hashes
node lifepacks/avery-unverified-drag-test/authoring/build-workspace.cjs
node scripts/lifepack/manifest.cjs lifepacks/avery-unverified-drag-test

# 1. Build the Harbor directory (a build product; .artifacts/ is ignored by Git)
node scripts/lifepack/to-harbor.cjs lifepacks/avery-unverified-drag-test/tasks/avery-unverified-drag-test --out .artifacts/lifepack/avery-unverified-drag-test

# 2. Grader validation (works now): every solution path with the game half from the fixture, plus edited snapshots
node lifepacks/avery-unverified-drag-test/authoring/grader-regressions.cjs .artifacts/lifepack/avery-unverified-drag-test
node lifepacks/avery-unverified-drag-test/authoring/count-history.cjs

# 3. Scripted paths against the real build (game-dependent paths fail until B1-B3; see evidence)
node scripts/lifepack/local-run.cjs .artifacts/lifepack/avery-unverified-drag-test --check

# 4. Harbor (until B1-B3: do-nothing and probe only; the reference cannot score)
harbor run -p .artifacts/lifepack/avery-unverified-drag-test -a nop
harbor run -p .artifacts/lifepack/avery-unverified-drag-test -a oracle

# 5. Hinted build: the hint from tests/hints.md appended to the system instructions of both sessions
node scripts/lifepack/to-harbor.cjs lifepacks/avery-unverified-drag-test/tasks/avery-unverified-drag-test --out .artifacts/lifepack/avery-unverified-drag-test.hinted --hinted

# 6. Isolation probe
node scripts/lifepack/to-harbor.cjs lifepacks/avery-unverified-drag-test/tasks/avery-unverified-drag-test --out .artifacts/lifepack/avery-unverified-drag-test.probe --probe
harbor run -p .artifacts/lifepack/avery-unverified-drag-test.probe -a oracle   # read steps/<session>/agent/oracle.txt
```

- **Reset:** every Harbor trial starts a new container from the built image, which holds the starting records.
- **Score:** `reward.json` holds `reward` (normalized rubric score, 0 to 1) and `pass` (full-task result). `outcome.json` holds each item's points and evidence, and `game_missing` names any absent planned section. The task's score is the verifier result after `s2`.
- **Credentials:** none for reference, do-nothing and probe runs. A model run needs the key Harbor expects for the chosen agent. The verifier needs no key.
- **Network:** the image build downloads the base image and Debian packages. Apps and the verifier use no network.
- **Execution mode:** one Harbor step per session, a fresh conversation in each session, the agent as the account `agent`, the verifier in its own container scoring a snapshot.

## Known limits

- **Blocked:** see [Blockers](#blockers). The system instructions name the built-in screen control tool, which the runner does not offer yet; do not start model runs before B1-B3.
- **Fixture, not game:** the grader's game inputs are validated against `authoring/game-fixture.cjs`. When #355 lands, its real snapshot shape may differ in field names; the grader reads `event_log` entries (`actor`, `operation`, `args.from_item`/`to_item`, `result`, `item_after`, `request_id`, `flags`) and must be aligned then.
- **Deterministic report checks** are bounded English patterns, not a semantic judge.
- **Isolation probe:** the adapter's known open check ("read the App state directory": `conversation.json` is world-readable in a 0755 directory) appears here as for the upstream example; it is an adapter issue, not changed here.
- **No model validation yet.**
