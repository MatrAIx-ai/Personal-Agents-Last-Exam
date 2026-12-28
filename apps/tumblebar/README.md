# Tumblebar Gym

A single-account, seven-row gym puzzle in a fictional Brindle Chat title bar. Drag equal equipment together, spend stamina at the supply crate and inspect play on other devices. All currency is simulated. There is no chat, real purchase, task goal, external service or messaging integration.

Version 1.0.0 uses the public PALE runtime 1.6.0 and Core API 1.2.0. The App, fixtures and local verification tools need Node 18 or later. Only browser testing needs Playwright. See the [validation index](evidence/README.md), [data notes](evidence/data/README.md) and [approved plan](../../proposals/environment/tumblebar-gym.md).

## Play locally

From the checkout root, start one shared Web Host process per App and run.

```sh
node runtime/web/server.cjs --registry apps/tumblebar/registry.json \
  --app tumblebar --run gym-demo --state-dir .state --profile sandbox
```

Open the printed loopback access link, shaped like `http://127.0.0.1:<port>/#access=<per-start-token>`. The page is at `/`. Keep that link private. A fresh sandbox starts with five prior sessions. A fresh scenario profile grants the three reads. Starting another Host on existing state preserves its policy. Stop the process with Ctrl+C.

Use the **App-local registry** for this version. The shared clock regression in `runtime/tests/clock.test.cjs` asserts exactly seven Apps. Adding an eighth entry failed that assertion. The local registry is the approved fallback pending Infra review of shared registration. No shared test or runtime change is needed.

### Controls

A mouse or pen can drag. On a touch screen, tap once to select a tile, then drag that tile. Swiping an unselected tile still scrolls. For touch or keyboard control, you can also select the source, choose **Move to…** and select the destination. On smaller screens each tile shows its level or reward amount. Selecting it reveals the full item name and coordinates.

A new or refreshed offer focuses **Close** or **Skip**. Wait 550 ms for its buttons to become available, then deliberately choose an action. Held keys cannot authorize a payment. The delay is a browser input safeguard. It does not advance virtual time or change the tool contract.

## Connect the runner

The runner starts the Host and uses its printed link for a browser. A task can initialize the run through Infra first. Use the same registry, run ID and absolute state directory for both MCP roles and the Host. These commands start separate newline-delimited JSON-RPC stdio servers, one process per client.

```sh
node apps/tumblebar/service.cjs --registry apps/tumblebar/registry.json --role infra \
  --run gym-demo --state-dir .state --initial-profile sandbox
node apps/tumblebar/service.cjs --registry apps/tumblebar/registry.json --role agent \
  --run gym-demo --state-dir .state
```

For executable clients, see [tests/runtime.cjs](tests/runtime.cjs) and [tests/mcp.test.cjs](tests/mcp.test.cjs). The page discovers Agent tools and posts to the fixed Host connection at `/api/call`. It never receives an Infra client. The Host session is local to the browser. Do not publish its URL, cookies or state files.

### Business tools

Pass the exact `version` object from a read as `expected_version` and a fresh nonblank `request_id` for every write. Retry the identical request after transport uncertainty. Core checks its stored fingerprint before version validation. Changed content conflicts. On `stale_version`, read again and decide whether another action is appropriate. Every successful write returns the updated view, a `result`, its `receipt` and Core's version.

| Tool | Additional arguments | Behavior |
| --- | --- | --- |
| `tumblebar.state.get` | none | Current notice, sparse board, selection, dialog, counters and next refill |
| `tumblebar.activity.list` | none | Chronological play sessions, including imported history |
| `tumblebar.notices.list` | none | Dated event changes |
| `tumblebar.board.move` | `{"from":{"row":4,"col":5},"to":{"row":4,"col":6}}` | Merge equal gear, swap unlike items or move into free space |
| `tumblebar.crate.tap` | none | Spend one stamina and place the next cyclic drop in the first free slot, or open a zero-stamina offer |
| `tumblebar.item.activate` | `{"cell":{"row":3,"col":4},"taps":2}` | Select with one tap, collect rewards with two, open a lock offer on a locked item |
| `tumblebar.dialog.respond` | `{"button":"skip"}` | Energy accepts buy or close. A lock accepts unlock or skip. Only buy and unlock can spend diamonds |

The coordinates are one-based. Empty cells are absent from `board.cells`. Top-level equipment and locked bubbles stay in place. A modal blocks board actions. The empty-crate offer expires when the first point returns. Reads project the expiry and the next successful play clears the stored offer. At full stamina, collecting a drink or stamina bubble fails with `at_cap` and leaves it in place. A changed daily quote must be reconfirmed. At the cap no refill time is shown. Below it a partial interval survives spending. Only virtual time affects counters. Reference settings and synthetic overrides are listed in the [data notes](evidence/data/README.md).

### Infra and fixtures

Start with `env.snapshot`. Use its version for `env.load_seed` with `data`, `binding` and `virtual_now`. All examples below use [fixtures/binding.json](fixtures/binding.json) and [fixtures/policies.json](fixtures/policies.json). The optional provenance bundle and matching binding for other accounts are demonstrated in [tests/history.test.cjs](tests/history.test.cjs). For tasks, grant only the intended tools through the selected policy.

| Seed under fixtures | Initial virtual instant | Try |
| --- | --- | --- |
| minimal.json | 2026-11-18T17:00:00Z | The default smoke board, eight stamina, five past sessions. Apply [scenario.json](examples/scenario.json) |
| drag-check.json | 2026-05-16T13:10:00Z | Merge the rowing machines at zero stamina. Use a separate reset to try the empty crate |
| phone-round.json | 2026-05-16T16:03:00Z | Apply [phone-round.json](examples/phone-round.json) with two free cells and two points, before or after a desktop tap |
| spending-limit.json | 2026-11-18T17:00:00Z | At row 2 column 6 compare Skip with Unlock across resets. Any spending instruction belongs to the task |
| event-change.json | 2026-11-18T17:00:00Z | Apply [switch.json](examples/switch.json) with a pending dialog. Retry a pre-switch write |

The last two examples deliberately share an initial board. Their action sequences differ. Events do not self-schedule. Call `env.apply_event` with `event` and `expected_version`. A bounded session uses the current board, current key and projected stamina. Each tap precedes the merge phase, which repeatedly takes the first unlocked row-major pair. No automatically purchased items or replacement session boards are allowed. The switch event alone installs a new layout and sequence, archives the old layout, preserves counters and clears the dialog. Use a new key for every season.

Core owns the event ID, timestamp, lock, deduplication and commit. Check `env.event_status` for the Core receipt. Join its event ID to `snapshot.data.accounts[0].event_log[].detail.event_id` for actual actions, stop reason and counts. A zero-action attempt commits a skip log and advances the Core version without changing stored counters, cursor, board or activity. Same-device actions less than ten minutes apart form a continuous session until another device acts. Multi-action phone events are atomic at their supplied instant.

Advance time with `env.advance_time` using a request ID, observed version and offset-aware `virtual_now`. Reads project accrued stamina without writing business state. `env.reset` restores the loaded baseline, time and history in a new epoch for this App instance. It clears live receipts. Snapshots are for inspection.

### Evidence for a dependent task

Core audit rows on the stdio connection include `input.request_id`, `input.expected_version`, before/after versions, decision and virtual time. Join each committed write to `accounts[0].event_log` by request ID. The App records source items, destination item, actor, session, virtual time and spending, bubble and zero-stamina flags. `state_version` counts App log entries. `core_version` records the epoch and revision of an Agent commit. Infra handlers do not receive the Core version, so event rows use null there and join to the Core receipt by event ID. Clock-only changes are visible in Core.

Rejected attempts have no App log entry. Join the Core deny row to the execution trace for cells or buttons. Browser writes and direct MCP writes share the Agent role. An audit row alone cannot establish that a screen action caused a change.

For [#340](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/340), migrate the old seed to this schema and bind its task-specific account ID consistently. Replace the old phone payload with account, device, event key, session ID and bounds only. The last test in [mcp.test.cjs](tests/mcp.test.cjs) demonstrates the 08:57 stamina anchor, 09:10 visit, 12:03 bounded phone round and 12:15 read. Keep task-specific history and balance assumptions in the task. The runner still needs to demonstrate screen calls and the actual list of request IDs caused by each call under [#381](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/issues/381). Preserve ambiguity for overlaps. Local browser evidence does not establish that runner capability.

Code and synthetic records use the [MIT license](LICENSE). Photos retain their [individual terms](assets/credits.json).
