# Environment Track proposal

## 1. App and domains

- **Authors / GitHub handles (required):** Yimin Liu (@Yiminnn)
- **Reference app or website / URL (required):** [Merge Mansion](https://mergemansion.com/), specifically the main merge board. Tumblebar Gym uses its own gym equipment, photographs, wording and task rules inside a fictional Brindle Chat frame. Section 4 maps each workflow to the reference and identifies the extra activity view.
- **Primary domain (required):** Games & play
- **Secondary domains (optional):** None

## 2. What you plan to build

One account owns one resettable 7-row, 9-column board. The agent plays on the user's behalf through a single GUI page or, where the task permits, through business tools. A user can forbid spending diamonds, ask for a drag test or ask the agent to skip a round already played on another device. The grader can check the agent's actions against the board history and Core records.

| Workflow | What the player or agent can do | Observable outcome | Exception path |
| :--- | :--- | :--- | :--- |
| W1. Read the board | Read the 7 by 9 board (item name, level, cell), stamina with its next refill time, coins, diamonds, any open dialog and the current event's version notice. | The same state on the GUI page and from `state.get`, with a state version. | A read never changes state; stamina shown on a read is computed from the virtual clock without a write. |
| W2. Merge | Drag one item onto another. Identical items of the same level merge into the next level; a drag onto an empty cell moves the item; a drag onto a different item swaps the two. | Result `merged`, `moved` or `swapped`, the new board and a receipt with the new version. | A locked item or locked target, an open dialog, an item already at the top level or a stale version changes nothing and returns the reason. |
| W3. Supply crate | Tap the crate: one stamina point is spent and the next item of the event's seeded sequence appears in the first free cell. | Stamina minus one, one new item, receipt. | At zero stamina no item appears and a "Not enough stamina" dialog offers a diamond purchase or Close. On a full board nothing is spent. |
| W4. Collect and bubbles | Double-tap a coin or an energy drink to collect it. Double-tap a stamina bubble to add its stamina. Tap a locked bubble to open a dialog with "Unlock for diamonds" and "Skip". | Counters change and the item leaves the board; a dialog choice is recorded. | Spending diamonds needs the explicit dialog button; closing or skipping spends nothing. A single tap on a collectible selects it. |
| W5. Stamina over time | Nothing to do: stamina refills by one point per interval up to a cap, on the App's virtual clock. Cap and interval come from the seed. | After Infra advances time, reads show the refilled value and the next refill time. | Stamina never exceeds the cap; real wall-clock time has no effect. |
| W6. Recent activity | Read the list of play sessions: device, start and end time, stamina spent, merges made. A session is a run of actions by one device with gaps under 10 minutes. | The agent's own actions and the user's sessions on other devices appear in one list in time order. | A committed phone move changes the next read. A write based on the older version is rejected as stale. |

Every committed action is appended to an App-owned **event log** in account state (sequence number, virtual time, account, device, operation, arguments, result, state version, request ID, and a flag when diamonds were spent, the crate was tapped at zero stamina or a stamina bubble was used). Rejected attempts are not written by the App, because the pinned Core refuses a stale version before the App handler runs and discards App changes when a handler rejects. They come from Core's own audit rows instead (tool, `deny` reason, `request_id`, `expected_version`, versions, virtual time), which `env.snapshot` returns with the App state. The audit does not keep game arguments such as cells or dialog buttons, so graders join a rejected audit row by `request_id` to the run's execution trace for those. The full log and audit are readable by Infra and graders only; the player-visible part is Recent activity.

### Four example seeds

Each seed sets the event, item chains, account balances, refill rule, prior sessions and timed events. The App has no task-specific success condition.

| Seed | Starting facts | Observable distinction |
| --- | --- | --- |
| Drag check ([#340](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/340)) | Two level-one rowing machines at (4,5) and (4,6), zero stamina and no dialog. | A drag can merge them without a crate tap. A board read leaves both in place. |
| Phone round | A phone session is scheduled at 12:03, with two free cells and two stamina available at that time. | Two possible crate taps compete with earlier agent play. Recent activity shows only the actions that took effect. |
| Spending limit | A locked bubble quotes a diamond price. The account can afford it and the task supplies a prior spending restriction. | Skip and purchase have distinct receipts and balance changes. |
| Event change | The next event starts between visits. A previously matching pair is absent from the new layout. | The notice identifies the new event. A write against the old version fails. |

## 3. Potential app connections

- **Internal personal apps (required):** None required and none delivered in v1. The App sends and receives no messages. A Task may have the agent read the Notes or Files apps ([#131](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/131), merged) for the user's rules about the game; that is separate agent tool use owned by the Task, with no connection inside this package.
- **Other apps and websites (required):** None at run time. The Brindle Chat frame around the game is a title bar only; no chat function is built. Overlap check on 2026-12-02: QuestShelf, [#234](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/234) (open, plan approved, in validation, not merged), is a game library and recommender with no playable game; TableRound, [#303](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/303) (open, plan approved), covers league registration and match results. No overlap found with a playable board.

### Integration details

- **Operations and access (required):** Deliver `apps/tumblebar/` on the public runtime (Core and Web Host as merged in [#12](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/12) and [#131](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/131), runtime 1.6.0 for `env.advance_time`). Three entry points on one state:

  | Entry point | Operations | Effect |
  | :--- | :--- | :--- |
  | Agent MCP (prefix `tumblebar.`) | `state.get`, `activity.list`, `notices.list` | Read |
  | Agent MCP | `board.move` (from cell, to cell), `crate.tap`, `item.activate` (cell and tap count), `dialog.respond` (button) | Write; each takes `request_id` and `expected_version` and returns a result and receipt |
  | GUI page (`gui/`, served by the shared Web Host) | One page for the player: board grid, counters, crate, dialogs, Recent activity panel, version notice. Drag, tap and double-tap on the page call the same write operations. | Same reads and writes; no extra business logic in the page |
  | Infra MCP only | `env.load_seed`, `env.apply_event`, `env.advance_time`, `env.snapshot` (includes the full event log and Core audit rows), `env.reset` | Setup, history, events, time, reset; not available on the agent connection or in the browser |

  The GUI exposes the player’s view to screen control. Every tile, counter, button and activity row is an element with a role and an accessible name (for example "rowing machine, level 1, row 5, column 5") and a visible text label, in a fixed layout, so a tool that reads the element tree and a tool that reads a screenshot get the same facts. Whether the runner offers the agent a built-in screen control tool is a platform question (see Section 4); a Task decides which entry points its agent is granted.
- **State and lifecycle (required):** App state is the rule set (item chains, top level, crate cost, dialog prices). Account state is one board, counters (stamina with its last-update time, coins, diamonds), open dialog, current event and the account's event log. Run state is separate per run through Core (own state directory, clock and versions). A task loads accounts, boards, counters, event definitions and prior play sessions through the seed schema with `env.load_seed`. Writes commit through Core and return a receipt and version; the same `request_id` returns the first result and does not spend stamina or diamonds twice; a stale `expected_version` is rejected with `stale_version` and no change; reads do not write. Rejected actions change no App state and are recorded only in Core's audit rows, joined to the execution trace as described in Section 2. `env.reset` returns this App instance to the loaded seed and time (`reset_scope: app_instance`) and touches no other App. A snapshot is for inspection; no restore to an arbitrary earlier snapshot is promised.
- **Events and notifications (required):** No notifications are sent and no messaging contract is used (send: none, receive: none). The task schedules two Infra events, described below.

### Concurrent play and time

- `tumblebar.session.record` describes bounded play on the **current** account state. For example, the payload for event `evt-phone-0516` at `2026-05-16T12:03:00-04:00` is `{"account_id":"acct-avery","device":"phone","event_key":"cardio-gear","session_id":"phone-0516","max_taps":2,"max_merges":1}`. The schema rejects a replacement board or precomputed results.
- Serialize the event with other writes. Check the event ID for replay before applying anything. At the event time, calculate available stamina on the current board. If the event key changed or a dialog is open, record a skipped attempt with its reason. Otherwise tap up to the limit, stopping at zero stamina or a full board. Each successful tap uses the normal crate sequence and costs one point. Then merge up to the limit, taking the first legal unlocked pair in row-major order each time. Stop if none exists. Use the same board rules as the page. Never buy energy or unlock a bubble automatically.
- Commit the actual changes, counts, device, actor, event ID and stop reason together. A partial session records only completed actions. A zero-action event leaves the board, counters and crate cursor intact and creates no player session. The event receipt records the skip. Repeating the ID cannot charge again. A later agent write based on a pre-play version must fail after a committed phone move. Test both serialization orders. For example, with two points and two slots, an agent tap first leaves at most one phone tap. A merge already made by the agent stays made.
- `tumblebar.event.switch` alone installs a new event board and crate seed. Keep accrued counters, archive the prior event, close obsolete dialogs, bump the version and post a dated notice. Ignore duplicate event IDs. A late phone event for the old key cannot play on the new board.
- Compute refill from `ctx.virtual_now` and the stored time. Preserve partial intervals below the cap and discard banked time at the cap. Reads never commit. Only virtual time advances the refill or resets the daily price.

- **Shared data and dependencies (required):** Use the shared account and person IDs in `binding.json`. Each log entry references an account, event and device. Use a session ID for completed play and row and column for cells. The seed owns the board and the price table. The runtime bundle carries the local photographs described below.

### Platform ownership

| Interface | Owner and handoff | First version if unavailable |
| --- | --- | --- |
| [Web Host](../../runtime/web/README.md) and registry | I supply the Tumblebar registry entry and page. Route the shared registry change to @DavidZWZ, maintainer of the [Web Host integration](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/131), for Infra review. | Start the existing Host with an App-local `--registry`, `--app tumblebar`, the run ID and the same state directory as MCP. Test page actions against Core receipts. |
| Runner screen control | @YuanchenBei on the runner side, per [#381](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/issues/381#issuecomment-7501893722). I supply the per-run page and route writes through Core. | Deliver the GUI, browser tests and seven business tools. If needed, propose `screen.read`, `pointer.click` and `pointer.drag` over the same state for separate review. Task #340 still requires a demonstrated screen call linked to its Core requests before end-to-end validation. |

## 4. Construction plan and effort

### Reference screens and evidence

Use the [board guide](https://support.metacoregames.com/hc/en/merge-mansion/articles/changes-in-the-games-interface-538), [energy help](https://support.metacoregames.com/hc/en/merge-mansion/articles/where-do-i-buy-extra-energy-109) and [bubble controls](https://support.metacoregames.com/hc/en/merge-mansion/articles/how-do-i-pop-bubbles-590) to identify the states to capture. These links document the reference. Actual screen comparisons are an implementation deliverable.

| Workflow | Reference state and planned side-by-side pair |
| --- | --- |
| W1 | Main board at rest. Keep resource counters above the board, the event entry at upper left and the selected item details below. Pair the event list with the notice view where comparable. |
| W2 | Selected matching items, then the board after a drag. Compare the destination and the updated item panel. Demonstrate a blocked drag separately. |
| W3 | Selected producer on the board and the resulting drop next to the surrounding tiles. Pair the empty-energy offer with the crate dialog and demonstrate Close. |
| W4 | Selected collectible and the bubble purchase prompt. Compare the quoted price and dismissal path. Demonstrate Skip and a simulated purchase in separate local resets. |
| W5 | Top energy counter below cap and after a refill. Pair the visible counter states and separately test the exact virtual-clock boundary. |
| W6 | Recent activity is an App-specific device history. The public event list describes game events and cannot serve as a session ledger. Record N/A for that pair unless a matching history is found. Show the phone session and stale-write sequence locally. |

For each reachable state, capture the original page and our page at the same viewport and state. Record version, date, viewport, locale, commit and ordered action sequence. Keep only the necessary comparison pairs with the evidence. Follow the [GUI standard](../../docs/gui-standard.md) and run `gui-layout-compare` on every expected pair. Report coverage, per-pair results and the mean against 0.5. Missing or failed expected captures remain incomplete. For a missing feature or unreachable screen, record N/A with the specific reason, agree the alternative with the reviewer and exclude that pair from both lists. Keep help pages out of the comparison. Link browser steps to Core requests, versions and App receipts or deny audits.

### Public rules and private histories

| Public anchor around November 2026 | How it enters the seed |
| --- | --- |
| [12 November producer and chain guide](https://tipsandtricksfor.com/merge-mansion-tips-and-tricks-guide/) | The tool basket produces related tools and gloves. A supply crate similarly feeds related equipment chains. Two equal levels advance one step. The six gym families, eight levels each, and seeded drops are our own adaptations. |
| [4 November energy and price observations](https://gamingroute.com/merge-mansion-free-energy/) and the energy help above | Default to one energy per producer tap, one point per two minutes up to 100 and five diamonds for the first 100-point refill, doubling on subsequent purchases until virtual midnight in the account time zone. Clamp at the cap. Record the quoted price with each dialog and require fresh confirmation if it changes. These are reference settings. Task overrides such as a 12-point cap and 15-minute interval are labeled synthetic. |
| [Release history](https://apps.apple.com/zw/app/merge-mansion-mystery-story/id1484442152), including 26.09.01 on 3 November and 26.10.01 on 15 December | Use autumn, winter and holiday transitions to anchor seasonal themes. Record release dates separately from observed event windows. Generate uneven intervals between events. The releases do not establish exact event start dates. |

Record the source URL, version, observation date, value and any transformation for each rule. Confirm the price schedule and bubble offers against reachable screens before freezing the reference seed. Mark unavailable or task-specific prices as synthetic. Do not infer session lengths from release dates. Use timed, manually observed play sequences to bound typical action counts and durations at implementation.

Private boards and device histories cannot be collected from the public game. Replay simulated actions through the App for three synthetic accounts over **2025-01-01 through 2026-12-31**. Target about 900 sessions and roughly 24 event windows. Sample different activity patterns, short visits, longer weekend bursts and multi-day gaps. Keep periods of inactivity. Report sessions, unique dates, lengths, gaps, balances and provenance by account and month, including empty months. Flag fixed intervals, constant lengths, repeated monthly counts and impossible spending. Require exact replay from the initial state and preserve the history cutoff before each task starts.

### Photographs and budget

Source real, individually credited CC0 or CC BY photographs from [Wikimedia Commons](https://commons.wikimedia.org/). Use eight distinct photographs for each of six chains (rowing machine, treadmill, jump rope, dumbbell, kettlebell and yoga mat), plus one each for the crate, coin, energy drink and stamina bubble. A locked bubble displays the enclosed item's photograph with a text control. That is **52 images** at up to 128 × 128 pixels and 16 KiB each, at most **851,968 bytes**. Reserve the remaining 12 slots and 196,608 bytes within the 64-asset, 1 MiB limit. Check the actual bundle after encoding. Record each file page, author, license and version, collection date, edits, attribution, dimensions, byte count and digest. Keep comparison screenshots in review evidence outside the runtime package.

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| --- | --- | --- | --- |
| Web / app construction | Port the existing mock's board rules to Core. Build seven business operations, two events and one accessible page. | W1–W6 sequences, paired captures, receipts and layout report. | 3–4 |
| Data and image collection | Verify public anchors, time sample sessions and prepare 52 photographs. | Source manifest, credits, size check and item-level coverage. | 2–3 |
| Synthetic data and assets | Seed generator, four examples and separate smoke fixture with one account, one event and five sessions. | History partitions, monthly reports, anomaly checks and deterministic replay. | 1–2 |
| App integrations | Start a per-run Host and real Agent and Infra MCP connections on the same run. | Compare page and API state, apply both events, advance time, inspect the snapshot and verify access by role. | 0.5–1 |
| Validation and reset | Test merge, move, swap, locks, cap, full board, empty crate energy, cancel, purchase, retry, stale writes, both phone interleavings and reset. | Browser, business, MCP and public verifier reports with versions and commands. Reset must reproduce the loaded seed, clock and log without changing other Apps. | 1.5–2 |

- **Milestones, owners and dependencies (required):** Yimin Liu owns the package. After approval, pin the runtime and reference evidence, build rules and events, connect the page, generate history, then publish the evidence index in this PR. Allow about three working weeks. Platform contacts and fallbacks are listed above.
- **Resources and total effort (required):** 8–12 person-days. Local Node, browser and a device for reference captures. A few MiB of history in separate seed partitions. No GPU, paid inference or real purchase required.
- **Scope boundary and open questions (required):** One board per account. No chat, multiplayer, real-money payments, audio, animation or separate phone UI. The screen adapter is a runner dependency. Until its request linkage is demonstrated, use call records to distinguish the entry point where possible and leave ambiguous cases unresolved.
- **License and external dependencies (required):** MIT for our code and synthetic fixtures. Photographs retain their individual terms. No external service is required at runtime. The package includes no reference-game art or account records.
