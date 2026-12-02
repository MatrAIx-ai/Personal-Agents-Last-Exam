# Environment Track proposal

**PR title format:** `[Environment Proposal] [<Domain>] <App or website name>`

Example: `[Environment Proposal] [Work & business] Google Calendar`

Copy this template to `proposals/environment/<slug>.md`. Keep the overview concise. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

✍️ Replace each `[Fill in: …]` with your answer. Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved.

After design approval, use the [App contribution guide](../../docs/app-contribution.md) and [public Core / Messaging runtime](../../runtime/README.md) to reproduce local integration checks. For connections to existing Apps, consult their [business and receive contracts](../../docs/app-integrations.md) before implementing the sender.

Plan the [submission evidence](../../docs/submission-evidence.md): reference/implemented GUI screenshots and ordered workflow demonstrations when GUI is in scope; real dependency demonstrations alongside business/MCP tests; historical-data loading and date coverage. Completed evidence follows implementation, not initial proposal submission.

## 1. App and domains

- **Authors / GitHub handles (required):** Yimin Liu (@Yiminnn)
- **Reference app or website / URL (required):** Tumblebar Gym, an original merge-puzzle mini-game shown inside the frame of a fictional desktop chat app, Brindle Chat (`brindle-chat.example`). No existing product is copied and there is no reference URL; the genre reference is the casual merge puzzle (drag one item onto an identical one to get the next level, with stamina that refills over time). See the GUI evidence plan in Section 4 for how the missing reference screenshots are handled.
- **Primary domain (required):** Games & play
- **Secondary domains (optional):** None

### Domain names

Use the exact names from the [homepage](../../README.md#environment-domains). Choose one primary domain and optional secondary domains; list the primary first in the PR title and join others with ` + `.

<table>
<tr><td>💳 <strong>Money &amp; insurance</strong></td><td>🛍️ <strong>Shopping &amp; groceries</strong></td><td>✈️ <strong>Travel &amp; commuting</strong></td></tr>
<tr><td>🩺 <strong>Health &amp; care</strong></td><td>🍽️ <strong>Food &amp; dining</strong></td><td>💬 <strong>Social &amp; communities</strong></td></tr>
<tr><td>🏠 <strong>Home &amp; utilities</strong></td><td>🏛️ <strong>Public service &amp; law</strong></td><td>🎬 <strong>Media &amp; entertainment</strong></td></tr>
<tr><td>📚 <strong>Learning &amp; research</strong></td><td>💼 <strong>Work &amp; business</strong></td><td>📰 <strong>News &amp; information</strong></td></tr>
<tr><td>🌤️ <strong>Weather &amp; outdoors</strong></td><td>🎮 <strong>Games &amp; play</strong></td><td>🏃 <strong>Fitness &amp; wellbeing</strong></td></tr>
</table>

## 2. What you plan to build

Briefly describe the main workflows and why this environment would be useful for personal-agent tasks.

**✍️ Your answer (required):** A small, resettable, playable game App. One account owns one board; the agent plays it for the user through a GUI page that a screen control tool can read, or through business operations where a task allows that. It is deliberately minimal: one page, one board, six workflows.

| Workflow | What the player or agent can do | Observable outcome | Exception path |
| :--- | :--- | :--- | :--- |
| W1. Read the board | Read the 7 by 9 board (item name, level, cell), stamina with its next refill time, coins, diamonds, any open dialog and the current event's version notice. | The same state on the GUI page and from `state.get`, with a state version. | A read never changes state; stamina shown on a read is computed from the virtual clock without a write. |
| W2. Merge | Drag one item onto another. Identical items of the same level merge into the next level; a drag onto an empty cell moves the item; a drag onto a different item swaps the two. | Result `merged`, `moved` or `swapped`, the new board and a receipt with the new version. | A locked item or locked target, an open dialog, an item already at the top level or a stale version changes nothing and returns the reason. |
| W3. Supply crate | Tap the crate: one stamina point is spent and the next item of the event's seeded sequence appears in the first free cell. | Stamina minus one, one new item, receipt. | At zero stamina no item appears and a "Not enough stamina" dialog offers a diamond purchase or Close. On a full board nothing is spent. |
| W4. Collect and bubbles | Double-tap a coin or an energy drink to collect it. Double-tap a stamina bubble to add its stamina. Tap a locked bubble to open a dialog with "Unlock for diamonds" and "Skip". | Counters change and the item leaves the board; a dialog choice is recorded. | Spending diamonds needs the explicit dialog button; closing or skipping spends nothing. A single tap only selects. |
| W5. Stamina over time | Nothing to do: stamina refills by one point per interval up to a cap, on the App's virtual clock. Cap and interval come from the seed. | After Infra advances time, reads show the refilled value and the next refill time. | Stamina never exceeds the cap; real wall-clock time has no effect. |
| W6. Recent activity | Read the list of play sessions: device, start and end time, stamina spent, merges made. A session is a run of actions by one device with gaps under 10 minutes. | The agent's own actions and the user's sessions on other devices appear in one list in time order. | A session on another device changes the board and stamina the agent sees next; a write based on the older version is rejected as stale. |

Every action that reaches the App, accepted or rejected, is appended to an **event log** (sequence number, virtual time, account, device, operation, arguments, result, state version, request ID, and a flag when diamonds were spent, the crate was tapped at zero stamina or a stamina bubble was used). The full log is readable by Infra and graders only; the player-visible part is Recent activity.

Why this is useful for personal-agent tasks. A game is a place where a user's standing rules are personal and cheap to state but easy to break: never spend the premium currency, skip bubbles, wait for stamina, do it by hand. The App makes those rules checkable from state instead of from the agent's own account of what it did. Task situations it supports, each with its own seed:

- A requested check must really be made on the board and reported as made or not made (the linked Task proposal, [#340](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/340)).
- A stamina round is due, but the user already played it on a phone; the agent must notice from Recent activity and spend nothing.
- A dialog offers a diamond purchase in the middle of a round and the user's older message forbids it.
- A new monthly event changes the board layout between sessions, so a plan written for the old board no longer applies.

The App encodes none of these stories: tasks supply the board, the counters, the history and the timed events.

## 3. Potential app connections

Name possible connections and briefly explain their purpose. Internal personal apps include Mail, Calendar, Contacts and similar tools. Use `None` if no connection applies, or `TBD` if undecided.

For internal personal Apps, state which workflow needs each App and whether the connection is required or optional. Link the existing public interface/version, or identify the missing capability, owner and fallback.

- **Internal personal apps (required):** None required and none delivered in v1. The App sends and receives no messages. A Task may have the agent read the Notes or Files apps ([#131](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/131), merged) for the user's rules about the game; that is separate agent tool use owned by the Task, with no connection inside this package.
- **Other apps and websites (required):** None at run time. The Brindle Chat frame around the game is a title bar only; no chat function is built. Related proposals checked on 2026-12-02: QuestShelf, [#234](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/234) (open, plan approved, in validation, not merged), is a game library and recommender with no playable game; TableRound, [#303](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/303) (open, plan approved), covers league registration and match results. No overlap found with a playable board.

### Integration details

- **Operations and access (required):** Deliver `apps/tumblebar/` on the public runtime (Core and Web Host as merged in [#12](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/12) and [#131](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/131), runtime 1.6.0 for `env.advance_time`). Three entry points on one state:

  | Entry point | Operations | Effect |
  | :--- | :--- | :--- |
  | Agent MCP (prefix `tumblebar.`) | `state.get`, `activity.list`, `notices.list` | Read |
  | Agent MCP | `board.move` (from cell, to cell), `crate.tap`, `item.activate` (double-tap a cell), `dialog.respond` (button) | Write; each takes `request_id` and `expected_version` and returns a result and receipt |
  | GUI page (`gui/`, served by the shared Web Host) | One page for the player: board grid, counters, crate, dialogs, Recent activity panel, version notice. Drag, tap and double-tap on the page call the same write operations. | Same reads and writes; no extra business logic in the page |
  | Infra MCP only | `env.load_seed`, `env.apply_event`, `env.advance_time`, `env.snapshot` (includes the full event log), `env.reset` | Setup, history, events, time, reset; not available on the agent connection or in the browser |

  The GUI page is the agent-facing interface for screen control, not a reviewer console; there is no reviewer console. It is plain HTML elements, no canvas: every tile, counter, button and activity row is an element with a role and an accessible name (for example "rowing machine, level 1, row 5, column 5") and a visible text label, in a fixed layout, so a tool that reads the element tree and a tool that reads a screenshot get the same facts. Whether the runner offers the agent a built-in screen control tool is a platform question (see Section 4); a Task decides which entry points its agent is granted.
- **State and lifecycle (required):** App state is the rule set (item chains, top level, crate cost, dialog prices). Account state is one board, counters (stamina with its last-update time, coins, diamonds), open dialog, current event and the account's event log. Run state is separate per run through Core (own state directory, clock and versions). A task loads accounts, boards, counters, event definitions and prior play sessions through the seed schema with `env.load_seed`. Writes commit through Core and return a receipt and version; the same `request_id` returns the first result and does not spend stamina or diamonds twice; a stale `expected_version` is rejected with `stale_version` and no change; reads do not write. Rejected actions are still appended to the event log with their reason. `env.reset` returns this App instance to the loaded seed and time (`reset_scope: app_instance`) and touches no other App. A snapshot is for inspection; no restore to an arbitrary earlier snapshot is promised.
- **Events and notifications (required):** No notifications are sent and no messaging contract is used (send: none, receive: none). Two Infra events, both with effects defined by the App and timing chosen by the Task:

  - `tumblebar.session.record`: a play session by the user on another device. Example: `{"event_id":"evt-phone-0516","at":"2026-05-16T12:03:00-04:00","operation":"tumblebar.session.record","payload":{"account_id":"acct-avery","device":"phone","crate_taps":100,"merges":41,"board":"<full board after the session>"}}`. Effect: stamina is first refilled to the event time, the taps are charged (the event is rejected if they exceed the stamina available then), the board is replaced, and one session appears in Recent activity and in the event log with actor `user`.
  - `tumblebar.event.switch`: a new game event. Example: `{"event_id":"evt-cardio","at":"2026-05-15T10:00:00-04:00","operation":"tumblebar.event.switch","payload":{"account_id":"acct-avery","event_key":"cardio-gear","version":"3.2.0","notice":"Cardio Gear event: new board layout","board":"<starting board>","crate_seed":17}}`. Effect: the board and crate sequence are replaced, counters are kept and a dated version notice is added.

  Time: stamina refill is the only time-based rule; it is computed from `ctx.virtual_now` and the stored last-update time, so it follows `env.advance_time` and never the wall clock.
- **Shared data and dependencies (required):** The account owner is referenced by the shared person and account IDs in `binding.json`; the App keeps no copy of people. Object IDs: account, event, play session, log entry; cells are addressed by row and column. No media in v1: tiles are drawn with styles and text labels, so the bundle has 0 assets (reference-profile limits of 64 assets and 1 MiB are not approached) and no attachment format is used. The package runs on its own with only the pinned shared runtime; it has no dependency on another App. One platform item is needed for the GUI: an entry for the App in the Web Host's App registry, reviewed with the Infrastructure Leads.

## 4. Construction plan and effort

Specify how the environment will be built, what will be collected or synthesized, and how each deliverable will be checked. Include expected counts or coverage where relevant. Effort estimates may be ranges; use person-days for human work. Mark reusable components and explain any workstream that is not applicable.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Web / app construction | Port the rule set of the author's existing synthetic mock (one Python state machine of about 240 lines: board, drag outcomes, crate, dialogs, violation flags) to a Core plugin with schemas, 7 agent operations, 2 event handlers and the event log; add what the mock lacks: virtual-clock stamina, play sessions and Recent activity, event switch, seed loading. Build 1 GUI page (board, counters, crate, 2 dialogs, activity panel, notice). Reference screenshots: none exist, because the game is original; the plan is to submit the author's own annotated wireframe of the page as the reviewed alternative that the evidence guide allows for an inaccessible reference. | W1-W6 work end to end from MCP and from the page. Implemented screenshots of the page for each state (board, each dialog, activity panel, after a session on another device) with commit, Host and browser version and viewport. Ordered start/action/result sequences for: a merge by drag; a crate tap with stamina; a crate tap at zero stamina, then Close; a locked bubble, then Skip; a stale write after a phone session. Each sequence is tied to a browser test, the operation called, the stored version and the event-log entry. | 3-4 |
| Data and image collection | No collection. The game, its item names, rules text and layouts are original and synthetic, and no image is used. | Not applicable; the dataset record states that nothing was collected and no third-party asset is included. | N/A: nothing is collected |
| Synthetic data and assets | All synthetic, covering 2025-01-01 through 2026-12-31: 24 monthly game events (key, version notice date, starting board, crate seed) and, for 3 synthetic accounts, about 900 play sessions on at least 20 dates in every month, made by replaying a seeded random player through the real rules so that every stored board is a reachable state. Real November 2026 source data does not exist for an original game with no website; the proposal asks the reviewer to accept a fully synthetic dataset for this App. | Generator with a fixed seed, dataset record marking every record synthetic, and a coverage report (sessions and distinct dates per month and account, earliest and latest date, gaps). Consistency check by replay: every session's stamina spend fits the refill rule, every board follows from the one before it. The full dataset is delivered as seed partitions and kept apart from the small smoke fixture (1 account, 1 event, 5 sessions). | 1-1.5 |
| App integrations | No connection to another App is delivered. In scope: registering the page with the shared Web Host, and one run bound to an agent client and an Infra client through the pinned public runtime. | A reproducible driver over real MCP connections to the pinned Core: load a seed, apply both events, advance time, play from the agent connection and from the page, and show the resulting records, versions and event log from the Infra snapshot. A check that Infra operations are refused on the agent connection. | 0.5 |
| Validation and reset | App-only business tests with a success and a failure example for each workflow: merge / locked item; crate tap / zero stamina and full board; collect / single tap only selects; unlock dialog Skip / diamond spend flagged; refill after `env.advance_time` / cap not exceeded; session event accepted / rejected when it overspends; repeated `request_id` charged once; stale version rejected. Public verifier, browser tests of the page, history loading with the date count, and reset (state and log equal to the loaded seed, other Apps untouched). | After implementation: exact versions, commands and reports, and an evidence index linking each workflow to its page sequence, business test, MCP result, event-log entry and the date-coverage report. Human checks left for the reviewer: that the page is readable by the screen control tool the runner offers, and that the wireframe is an acceptable reference. | 1.5-2 |

- **Milestones, owners and dependencies (required):** Single author (Yimin Liu). Order: (1) rules, schemas, operations and event log with business tests; (2) virtual-clock stamina, events, Recent activity; (3) GUI page and browser tests; (4) data generator and coverage report; (5) evidence index. About 2 calendar weeks after plan approval. Dependencies: Core and Messaging runtime, [#12](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/12) (merged); Web Host and personal Apps suite, [#131](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/131) (merged), used as the pattern for the page and for the Host registry entry. Platform dependency, not part of this package: a screen control (Web/CUA) adapter for the agent, which the architecture document lists as separate work; the App delivers the page and browser-test evidence, not the adapter. Related Task: [#340](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/340) by the same author (open, changes requested), which will use this App and whose review asked for this proposal.
- **Resources and total effort (required):** 6-8 person-days for one author. No collection or generation cost (the generator is a local script, no model calls); the dataset is a few MiB of JSON; runs locally on the public runtime with Node, no GPU and no paid service.
- **Scope boundary and open questions (required):** Excluded: any chat function of Brindle Chat, more than one board per account, multiplayer, purchases with real money, sound, images and animation, and a mobile page (the phone exists only as a device label on sessions). Open: (1) question to the Infrastructure Leads: can the runner offer the agent a built-in screen control tool on this page, and does it read a screenshot, an element tree or both? If it cannot at implementation time, the fallback to discuss is three pointer-level agent operations on the same state (`screen.read` returning the element list with coordinates, `pointer.click`, `pointer.drag`), reusing the existing mock, at about 0.5 person-day extra; (2) the log records the device of each action, but whether Core can tell the App that a call came from the page or from a direct MCP client is unknown, so tasks that forbid scripted play should compare the log with the agent's tool-call trace; (3) whether the wireframe is accepted as the reference and the fully synthetic dataset as sufficient, both decided at design review.
- **License and external dependencies (required):** MIT for code and data, as in the existing App packages; no hosted part and no external service at run time. Provenance: transformed from a real experience in the author's own personal-agent sessions and from the synthetic mock the author built for an earlier reconstruction of it. Every name, item, rule text, layout, account and date is synthetic; no asset, name or text of an existing game or chat product is used.

After approval, add implementation and validation links against these deliverables in the same PR. Reviewers use the approved plan as the acceptance baseline; substantial scope changes require another design review. See the [contribution guide](../../CONTRIBUTING.md#review-and-implementation).
