# Two tabs: a stale form is refused, reloaded and saved

Workflow `stale-conflict`, written by `apps/morselog/tests/browser/gui.test.cjs` against the PALE Web Host
(run loaded from `apps/morselog/seeds/default.json`, virtual clock 2026-11-18 09:00 in the account’s zone, America/Los_Angeles). Unless its row
says otherwise, each step is a real click, keystroke or page load in Chromium; the MCP column is the Agent MCP tool the GUI called through
`/api/call`, the receipt is the reply the page got, and the readback column is what a separate MCP connection (or an Infra snapshot)
returned afterwards.

| # | Screenshot | Action | MCP call | Record / version | Receipt | Readback |
|---|---|---|---|---|---|---|
| 1 | [01-tab-a-open.webp](01-tab-a-open.webp) | Tab A: open the day note and type | `—` |  |  |  |
| 2 | [02-tab-b-saved.webp](02-tab-b-saved.webp) | Tab B: write and save a different note | `morselog.days.set_note` | day 2026-11-18 rev 9 | committed, version 2.40, request_id ml-web-47fc4f55-9add-4915-b4cb-aa88e67fcc07 | diary.get: note “Written in tab B.” |
| 3 | [03-tab-a-conflict.webp](03-tab-a-conflict.webp) | Tab A: SAVE NOTE is refused (stale_version) and says so; nothing was overwritten | `morselog.days.set_note` | date 2026-11-18 | stale_version, request_id ml-web-73f41ab8-b766-483b-8032-b9bfdccdf152, nothing applied | diary.get: still tab B’s note |
| 4 | [04-tab-a-reloaded.webp](04-tab-a-reloaded.webp) | Reload and review: the saved note is shown, the typed text kept | `morselog.diary.get` | exercise  | ok (read), version 2.40 |  |
| 5 | [05-tab-a-saved.webp](05-tab-a-saved.webp) | SAVE NOTE again with the new version: committed | `morselog.days.set_note` | day 2026-11-18 rev 10 | committed, version 2.41, request_id ml-web-428bf3ce-e1fc-41a9-89b2-a7fadae60e2b | diary.get: note “Written in tab A.” |
