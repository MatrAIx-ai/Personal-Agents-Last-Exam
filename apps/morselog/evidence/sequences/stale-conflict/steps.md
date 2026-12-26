# Two tabs: a stale form is refused, reloaded and saved

Workflow `stale-conflict`, written by `apps/morselog/tests/browser/gui.test.cjs` against the PALE Web Host
(run loaded from `apps/morselog/seeds/default.json`, virtual clock 2026-11-18 09:00 in the account’s zone, America/Los_Angeles). Unless its row
says otherwise, each step is a real click, keystroke or page load in Chromium; the MCP column is the Agent MCP tool the GUI called through
`/api/call`, the receipt is the reply the page got, and the readback column is what a separate MCP connection (or an Infra snapshot)
returned afterwards.

| # | Screenshot | Action | MCP call | Record / version | Receipt | Readback |
|---|---|---|---|---|---|---|
| 1 | [01-tab-a-open.png](01-tab-a-open.png) | Tab A: open the day note and type | `—` |  |  |  |
| 2 | [02-tab-b-saved.png](02-tab-b-saved.png) | Tab B: write and save a different note | `morselog.days.set_note` | day 2026-11-18 rev 1 | committed, version 2.1, request_id ml-web-020ecf37-1cd8-41ce-937d-33f09ef6971a | diary.get: note “Written in tab B.” |
| 3 | [03-tab-a-conflict.png](03-tab-a-conflict.png) | Tab A: SAVE NOTE is refused (stale_version) and says so; nothing was overwritten | `morselog.days.set_note` | date 2026-11-18 | stale_version, request_id ml-web-b4349301-bce5-4300-bfaf-3eb541cbfa19, nothing applied | diary.get: still tab B’s note |
| 4 | [04-tab-a-reloaded.png](04-tab-a-reloaded.png) | Reload and review: the saved note is shown, the typed text kept | `morselog.diary.get` | exercise  | ok (read), version 2.1 |  |
| 5 | [05-tab-a-saved.png](05-tab-a-saved.png) | SAVE NOTE again with the new version: committed | `morselog.days.set_note` | day 2026-11-18 rev 2 | committed, version 2.2, request_id ml-web-9cc2b085-d934-4e22-aec1-ce85f6033c11 | diary.get: note “Written in tab A.” |
