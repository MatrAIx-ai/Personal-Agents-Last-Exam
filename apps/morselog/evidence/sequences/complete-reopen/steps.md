# Complete and reopen a day

Workflow `complete-reopen`, written by `apps/morselog/tests/browser/gui.test.cjs` against the PALE Web Host
(run loaded from `apps/morselog/seeds/default.json`, virtual clock 2026-11-18 09:00 in the account’s zone, America/Los_Angeles). Unless its row
says otherwise, each step is a real click, keystroke or page load in Chromium; the MCP column is the Agent MCP tool the GUI called through
`/api/call`, the receipt is the reply the page got, and the readback column is what a separate MCP connection (or an Infra snapshot)
returned afterwards.

| # | Screenshot | Action | MCP call | Record / version | Receipt | Readback |
|---|---|---|---|---|---|---|
| 1 | [01-completed.png](01-completed.png) | Mark day complete on the day card | `morselog.days.complete` | day 2026-11-18 rev 4 | committed, version 2.11, request_id ml-web-cf300f26-bd93-42d7-bfce-8dc59d154df4 | diary.get 2026-11-18: status completed |
| 2 | [02-refused.png](02-refused.png) | Try to add a banana: the App refuses with day_completed, shown in the dialog | `morselog.entries.add` | food fdc-173944 | day_completed, request_id ml-web-e61db78d-a927-455e-9fe5-6ced4e049100, nothing applied | diary.get: entry count unchanged (24) |
| 3 | [03-reopened.png](03-reopened.png) | Reopen day from the banner | `morselog.days.reopen` | day 2026-11-18 rev 5 | committed, version 2.12, request_id ml-web-fbeadf2d-f9a5-4f12-a5bf-7beb1c42cbdc | diary.get 2026-11-18: status reopened |
