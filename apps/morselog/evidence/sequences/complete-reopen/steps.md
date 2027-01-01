# Complete and reopen a day

Workflow `complete-reopen`, written by `apps/morselog/tests/browser/gui.test.cjs` against the PALE Web Host
(run loaded from `apps/morselog/seeds/default.json`, virtual clock 2026-11-18 09:00 in the account’s zone, America/Los_Angeles). Unless its row
says otherwise, each step is a real click, keystroke or page load in Chromium; the MCP column is the Agent MCP tool the GUI called through
`/api/call`, the receipt is the reply the page got, and the readback column is what a separate MCP connection (or an Infra snapshot)
returned afterwards.

| # | Screenshot | Action | MCP call | Record / version | Receipt | Readback |
|---|---|---|---|---|---|---|
| 1 | [01-completed.webp](01-completed.webp) | Mark day complete on the day card | `morselog.days.complete` | day 2026-11-18 rev 5 | committed, version 2.12, request_id ml-web-8b202fb8-21f5-4699-8243-8ff833f31eb3 | diary.get 2026-11-18: status completed |
| 2 | [02-asks-first.webp](02-asks-first.webp) | FOOD on the completed day: the page asks to reopen it before any form opens | `—` |  |  | diary.get: entry count unchanged (24) |
| 3 | [03-reopened.webp](03-reopened.webp) | Reopen day from the banner | `morselog.days.reopen` | day 2026-11-18 rev 6 | committed, version 2.13, request_id ml-web-ed4c0689-7d44-44b0-a32d-f7661740a790 | diary.get 2026-11-18: status reopened |
