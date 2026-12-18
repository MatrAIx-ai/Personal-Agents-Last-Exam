# Two tabs: a stale form is refused, reloaded and saved

Workflow `stale-conflict`, written by `apps/morselog/tests/browser/gui.test.cjs` against the PALE Web Host
(run loaded from `apps/morselog/seeds/default.json`, virtual clock 2026-11-18 09:00 in the account’s zone, America/Los_Angeles). Each step is a real
click or keystroke in Chromium; the MCP column is the Agent MCP tool the GUI called through `/api/call`, and the readback
column is what a separate MCP connection (or an Infra snapshot) returned afterwards.

| # | Screenshot | Action | MCP call | Record / version | Receipt | Readback |
|---|---|---|---|---|---|---|
| 1 | [01-tab-a-open.png](01-tab-a-open.png) | Tab A: open the day note and type | `—` |  |  |  |
| 2 | [02-tab-b-saved.png](02-tab-b-saved.png) | Tab B: write and save a different note | `morselog.days.set_note` | day 2026-11-18 rev 6 | committed, version 2.26, request_id ml-web-0c056eb2-0610-4f50-a129-d23828a8cd9c | diary.get: note “Written in tab B.” |
| 3 | [03-tab-a-conflict.png](03-tab-a-conflict.png) | Tab A: SAVE NOTE is refused (stale_version) and says so; nothing was overwritten | `morselog.days.set_note` | date 2026-11-18 | stale_version, request_id ml-web-705156f8-1bdb-446f-8cc5-73c7c080c8e1, nothing applied | diary.get: still tab B’s note |
| 4 | [04-tab-a-reloaded.png](04-tab-a-reloaded.png) | Reload and review: the saved note is shown, the typed text kept | `morselog.diary.get` | day 2026-11-18 rev 6 | ok (read), version 2.26 |  |
| 5 | [05-tab-a-saved.png](05-tab-a-saved.png) | SAVE NOTE again with the new version: committed | `morselog.days.set_note` | day 2026-11-18 rev 7 | committed, version 2.27, request_id ml-web-879b5175-f0fa-430a-9295-6afea2e25463 | diary.get: note “Written in tab A.” |
