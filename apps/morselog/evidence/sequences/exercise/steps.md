# Exercise

Workflow `exercise`, written by `apps/morselog/tests/browser/tour.test.cjs` against the PALE Web Host
(run loaded from `apps/morselog/seeds/default.json`, virtual clock 2026-11-18 09:00 in the account’s zone, America/Los_Angeles). Unless its row
says otherwise, each step is a real click, keystroke or page load in Chromium; the MCP column is the Agent MCP tool the GUI called through
`/api/call`, the receipt is the reply the page got, and the readback column is what a separate MCP connection (or an Infra snapshot)
returned afterwards.

| # | Screenshot | Action | MCP call | Record / version | Receipt | Readback |
|---|---|---|---|---|---|---|
| 1 | [01-headings.webp](01-headings.webp) | EXERCISE in the toolbar: the 22 headings of the Compendium | `morselog.exercise.search` | date 2026-11-18 | ok (read), version 2.0 |  |
|  |  |  | `morselog.exercise.list` | exercise  | ok (read), version 2.0 |  |
| 2 | [02-chosen.webp](02-chosen.webp) | Search “bicycling general”, choose it, 40 minutes: the burn follows from the weight in effect that day | `morselog.exercise.search` | date 2026-11-18 | ok (read), version 2.0 | MET 7 × 67.6 kg × 40/60 h = 315 kcal |
| 3 | [03-added.webp](03-added.webp) | ADD TO DIARY: the exercise is a row of the day, and Expenditure rises | `morselog.exercise.add` | exercise ex-000301 rev 1 | committed, version 2.1, request_id ml-web-f26ac6d5-b768-4398-8b8a-f06ee5887ffb | diary.get: expenditure 2013 to 2329 kcal |
| 4 | [04-edited.webp](04-edited.webp) | Open the row, enter 42.5 minutes and 280 kcal of one’s own, SAVE | `morselog.exercise.update` | exercise ex-000301 rev 2 | committed, version 2.2, request_id ml-web-cfc442f0-f1c9-45ea-9997-7c4b32afe187 | exercise.list: 280 kcal, entered by the person |
| 5 | [05-deleted.webp](05-deleted.webp) | DELETE and confirm: the row is gone | `morselog.exercise.delete` | exercise ex-000301 rev 2 | committed, version 2.3, request_id ml-web-5304b749-88aa-40e7-9e10-a84ad47a7e47 | exercise.list: 1 left on the day |
