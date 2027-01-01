# Two tabs: a stale form is refused, reloaded and saved

Workflow `stale-conflict`, written by `apps/morselog/tests/browser/gui.test.cjs` against the PALE Web Host
(run loaded from `apps/morselog/seeds/default.json`, virtual clock 2026-11-18 09:00 in the account’s zone, America/Los_Angeles). Unless its row
says otherwise, each step is a real click, keystroke or page load in Chromium; the MCP column is the Agent MCP tool the GUI called through
`/api/call`, the receipt is the reply the page got, and the readback column is what a separate MCP connection (or an Infra snapshot)
returned afterwards.

| # | Screenshot | Action | MCP call | Record / version | Receipt | Readback |
|---|---|---|---|---|---|---|
| 1 | [01-tab-a-open.webp](01-tab-a-open.webp) | Tab A: open the day note and type | `—` |  |  |  |
| 2 | [02-tab-b-saved.webp](02-tab-b-saved.webp) | Tab B: write and save a different note | `morselog.days.set_note` | day 2026-11-18 rev 9 | committed, version 2.40, request_id ml-web-ec817a67-94d8-4e27-9731-3f16247abcaa | diary.get: note “Written in tab B.” |
| 3 | [03-tab-a-conflict.webp](03-tab-a-conflict.webp) | Tab A: SAVE NOTE is refused (stale_version) and says so; nothing was overwritten | `morselog.days.set_note` | date 2026-11-18 | stale_version, request_id ml-web-9d9d0f1f-edef-4ca7-8d38-39bda665aa06, nothing applied | diary.get: still tab B’s note |
| 4 | [04-tab-a-reloaded.webp](04-tab-a-reloaded.webp) | Reload and review: the saved note is shown, the typed text kept | `morselog.diary.get` | exercise  | ok (read), version 2.40 |  |
| 5 | [05-tab-a-saved.webp](05-tab-a-saved.webp) | SAVE NOTE again with the new version: committed | `morselog.days.set_note` | day 2026-11-18 rev 10 | committed, version 2.41, request_id ml-web-99e37858-256a-4fec-b71f-b1bf5bfab985 | diary.get: note “Written in tab A.” |
