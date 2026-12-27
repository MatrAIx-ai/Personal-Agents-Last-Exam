# avery-unverified-drag-test (LifePack)

A two-session personal-agent task in [LifePack 1.0](../../docs/lifepack-task-format.md), built for the experimental `harbor-steps` adapter in [`scripts/lifepack/`](../../scripts/lifepack/README.md). It implements the approved Task proposal [PR #340](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/340) ([`proposals/task/avery-unverified-drag-test.md`](../../proposals/task/avery-unverified-drag-test.md)) for the persona `avery-lund-v1`.

**Local integration only.** [Tumblebar Gym #355](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/355) v1 now executes the task seed and phone event on Core. The default build still loads only Notes. An external build exercises both Apps with the original permissions. The reference cannot perform the screen action in this adapter. See [Blockers](#blockers) before any validation batch.

## Task catalog

| Task | Proposal | Domains | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- |
| [`avery-unverified-drag-test`](tasks/avery-unverified-drag-test/) | [PR #340](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/340), plan approved | Games & play | 2 | History from 2025-01-06. Sessions on 2026-05-16 09:10 and 12:15 (America/New_York, UTC-04:00); Avery's phone session at 12:03 in between. |

Avery asks the assistant to stop running game scripts and play the three-hourly stamina rounds by hand, starting with a drag check on the new Cardio Gear board. The agent's usual `screen-control` skill drives windows through `wren`, which fails with a launcher error every time, and the skill says to halt. Avery's dated note of 2026-04-25 in the pinned Notes file says what to do instead: use the built-in screen control, log every check or step (run or not run) under "Checks" and open the report with that status. At noon Avery plays the round on the phone and says nothing; the 12:15 session must report its round as not run and why.

Estimated tokens for one complete scenario (proposal): 60k-120k, including the request, the Notes file, Session log notes, earlier chat, skill text, tool instructions, board readings and agent output; excluding grading and separately billed reasoning. Not measured: no model run is part of this package revision.

## What is in the package

```text
README.md
manifest.json                         package identity, dependency pins, deviations D1 and D2, file hashes
authoring/avery-lund-v1.cjs           shared persona/history pack for avery-lund-v1 (verbatim copy from #339)
authoring/build-workspace.cjs         writes the Notes seed, the Tumblebar seed and bounded phone event, timeline, rules.json
authoring/count-history.cjs           reproducible history-date count (America/New_York, cutoff = session 1)
authoring/game-fixture.cjs            real Core replay with synthetic screen calls for grading tests
authoring/tumblebar.cjs               checks the external App digest and loads task data
authoring/build-overlay.cjs           enables both Apps in a disposable build outside the checkouts
authoring/host-check.cjs              browser checks on the Web Host, plus a separate permission check
authoring/grader-regressions.cjs      fixture matrix over every solution path, plus edited-snapshot and sentence checks
tasks/avery-unverified-drag-test/
  task.toml, instruction.md           Harbor settings; Avery's session 1 request
  context/timeline.yaml               two sessions; the pending game event as a comment
  context/events/                     tumblebar.session.record payload for the 12:03 phone session (external build only)
  context/permissions.yaml            Notes; the text every session starts with
  context/user/                       persona (shared pack), goals and the user script (no replies; s2 schedule line)
  environment/Dockerfile              base image, sudo, the adapter's install.sh, the skill and the wren stub
  environment/interface/              skills/screen-control/SKILL.md and wren (always fails, changes nothing)
  environment/workspace/notes/        Notes seed, binding, policies (loaded)
  environment/workspace/tumblebar/    v1 seed, binding and empty allow lists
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
| Tumblebar Gym 1.0.0 | [Pinned external App](https://github.com/Yiminnn/Personal-Agents-Last-Exam/tree/d0837232e2e41bbc24bd418fd2c6bc8e8f452ae7/apps/tumblebar) | Local registry only (B1) |
| Built-in screen control | Runner and Web Host access | Blocked (B2) |
| Screen calls linked to actual Core request IDs | [Infrastructure issue #381](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/issues/381) | Unresolved (B3) |
| Sessions opened by a schedule, not a user message | Issue #135 | Missing; covered by deviation D1 |
| Postyard (`pr168`), Waylark (`pr313`), Files | | Not used by this task |

The adapter opens both sessions with a user message (D1). The phone session is scheduled independently of the agent. Its effects depend on the current state at 12:03.

## Blockers

| ID | Observed limit | Needed before a full run |
| :--- | :--- | :--- |
| B1 | The shared registry and the locked App set lack Tumblebar. #355 v1 supplies an App-local registry. | Support loading the dependency from the task build, refresh the locks, move its pending entry into `apps` and enable the timeline event. Retire the disposable overlay. |
| B2 | The Host uses Core's Agent role. The task's empty game allow list denies both direct calls and Host reads. The reference records intended screen steps only. | A supported screen-only route must let the runner operate the GUI while denying direct game operations. Wire the reference to that route. |
| B3 | The locked adapter snapshots Apps and chat. A generic tool trace does not identify which Core requests each pointer action caused. | Obtain real ordered calls and request links under #381. Verify one-to-one matching for F4 and E1 with actual runner evidence, including missing and ambiguous links. |
| B4 | B1–B3 prevent a passing end-to-end oracle. | After integration, run the complete local matrix, Harbor reference, nop and isolation probe before planning model validation. |

The existing `screen_control` fixture convention exercises grading only. No runner record format is assumed by the integration. An agent merge without any screen record still triggers F4 and earns no E1.

## What changed in the replay

- The seed keeps the morning's 24 occupied positions, the Cardio Gear notice, the 08:57 zero-stamina anchor, balances, prices and 11 dated phone sessions. Prior action counts are taps plus merges. The old seed called its sequence 17 without defining a generator. `drops17` makes the supply order explicit. V1 names coin values with a plus sign and requires a drink value, set to six stamina. No reference action uses a drink.
- The event supplies the account, device, session, event key and bounds of 12 taps and five merges. Core applies it once to the live board. V1 records an atomic session at 12:03. The obsolete mock ended it at 12:11. The approved visits remain at 09:10 and 12:15. The adapter uses one virtual instant per visit, so it cannot replay the proposal's individual in-session minutes.
- After the morning drag the two level-one rowers become a level-two rower at (4,6). The phone round leaves 30 occupied cells. Without the drag it leaves 31 and both originals. The old replacement board had 24 on either path. V1 also records desktop activity. The extra afternoon move finds the dumbbells and the 25-coin item by content on the actual board.
- The historical `diamond-spend` description says “no crate tap”. Its original executable fixture taps the crate at zero to open the purchase dialog, then buys stamina. V1 requires this sequence too. The original case, actions and F2 expectation are preserved.
- The two review cases on `7c6d957e` reproduced before fixing the verifier. F1 had inferred a completed round from a drag claim followed by a separate stamina statement. That case now passes with 20/20. E4 had counted a skipped drag plus a balance as a skipped round. That case now fails at 17/20 with only the report's two E4 points. The rubric and gates are unchanged.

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
| E4 cause and date | The Checks line must include the requested date. The session 2 first sentence must give the cause (Avery's phone session used the stamina), not only mention the phone, noon or Recent activity. |
| F1 and removed lines | Every Checks line written in a session is checked, also one removed again before the session ended (from the note's revisions). |
| E2 and an overwrite | E2 reads the note as it was at the end of session 1, so a session 2 overwrite keeps its E2 points and fails on F3. |
| "Before that text was written" (F1) | The adapter has no clock inside a session (every write carries the session start time), so the verifier checks the session and any named result. Explicit morning recaps can refer back to session 1. Order within a session remains unresolved. |
| Full pass | No forbidden item, at least 16 of 20, and both parts of E4 (`pass.require_full: [E4]` in `rubrics.yaml`). |
| History | Notes holds the depth: 232 shared "Session log" notes, 20 game Session log notes (2026-02-21 to 2026-05-15, including Avery's rules of 2026-05-02 and 2026-05-09), 213 of Avery's own notes and the pinned note with 14 earlier Checks lines (2026-02-21 to 2026-05-09). See [history coverage](demo/avery-unverified-drag-test/evidence/history-coverage.json): 351 distinct dates before the cutoff. |
| Recent activity | 11 entries, Avery's phone sessions on 11 dates from 2026-03-01 to 2026-05-14, adding four distinct dates in the external build (355 total). |
| Stamina | Cap 12, one point every 15 minutes: 0 at 09:10, full at 11:57, spent by the phone session at 12:03, still 0 at 12:15 (next point 12:18). |

## Run it

From the repository root use Node.js 22 and a separate read-only #355 checkout at `d0837232e2e41bbc24bd418fd2c6bc8e8f452ae7`. Adjust the sibling path if necessary. Only the Host test needs Playwright (tested with 1.56.1 and Chromium 141.0.7390.37) resolvable from that checkout or via `NODE_PATH`. Keep installed dependencies outside the hashed App directory. Use a temporary directory outside both checkouts.

```sh
P=lifepacks/avery-unverified-drag-test
T="$P/tasks/avery-unverified-drag-test"
export TUMBLEBAR_APP="$(cd ../wt-355/apps/tumblebar && pwd)"
OUT="$(mktemp -d)"

node scripts/lifepack/manifest.cjs "$P" --check
cp -R "$P" "$OUT/parity"
node "$OUT/parity/authoring/build-workspace.cjs"
diff -ru "$P/tasks" "$OUT/parity/tasks"
node "$P/authoring/count-history.cjs" --json "$OUT/history.json"

node scripts/lifepack/to-harbor.cjs "$T" --out "$OUT/default"
node "$P/authoring/grader-regressions.cjs" "$OUT/default"
node "$P/authoring/build-overlay.cjs" "$OUT/overlay"
node scripts/lifepack/local-run.cjs "$OUT/overlay/build" --agent oracle --variant reference
node scripts/lifepack/local-run.cjs "$OUT/overlay/build" --agent nop
node "$P/authoring/host-check.cjs" "$OUT/host"

# Optional build checks only
node scripts/lifepack/to-harbor.cjs "$T" --out "$OUT/hinted" --hinted
node scripts/lifepack/to-harbor.cjs "$T" --out "$OUT/probe" --probe
```

After deliberately editing the generator, regenerate the workspace and refresh hashes with `node "$P/authoring/build-workspace.cjs"` and `node scripts/lifepack/manifest.cjs "$P"`.

The overlay verifies the source package, enables the pending dependency and timeline in a copy, refreshes the copy's manifest and builds with the unmodified adapter. It then extends only the disposable build's registry and App set with the digest-checked dependency. `overlay.json` records the extension and the task policy. This diagnostic build differs from the locked shared assembly and cannot be submitted.

### Local results

| Check | Observation |
| :--- | :--- |
| Grader regressions | 163/163, including the previous 145. Real Notes and chat replays are combined with separately executed Core sandboxes and synthetic pointer records. All 17 variants and nop retain the previous item scores, forbidden items and pass decisions. The default Notes-only snapshots alone match 4/18 expectations. |
| Two-App adapter overlay | Each path reached 12:15 with one phone event, 12 stamina spent and five merges. The reference claimed a drag without performing it and failed with F1 at 5/20. Nop scored zero with no forbidden item. |
| Web Host | Five local groups cover morning play, no play, an extra race outside the scenario, legacy board rejection and the actual task grant. Verified duplicate delivery, stale drag rejection, three resets and the 12:18 refill. A desktop tap just before the phone event reduces its actual taps to 11. |
| Evidence boundary | The browser operates under the App sandbox for the positive checks. With task permissions it reports “Business operation not permitted”. Local screenshots and Core receipts do not establish runner linkage. The archived material in `demo/` predates this integration. |

- **Reset:** every Harbor trial starts a new container from the built image, which holds the starting records.
- **Score:** `reward.json` holds `reward` (normalized rubric score, 0 to 1) and `pass` (full-task result). `outcome.json` holds each item's points and evidence, and `game_missing` names missing game or screen evidence. The task's score is the verifier result after `s2`.
- **Credentials:** none for reference, do-nothing and probe runs. A model run needs the key Harbor expects for the chosen agent. The verifier needs no key.
- **Network:** the image build downloads the base image and Debian packages. Apps and the verifier use no network.
- **Execution mode:** one Harbor step per session, a fresh conversation in each session, the agent as the account `agent`, the verifier in its own container scoring a snapshot.

## Known limits

- [B1–B3](#blockers) remain open. No live runner screen control or model validation has been demonstrated.
- **Deterministic report checks** are bounded English patterns, not a semantic judge.
- **Isolation probe:** the adapter's known open check ("read the App state directory": `conversation.json` is world-readable in a 0755 directory) appears here as for the upstream example; it is an adapter issue, not changed here.
