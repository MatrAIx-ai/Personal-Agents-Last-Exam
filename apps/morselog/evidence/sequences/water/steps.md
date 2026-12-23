# Water

Workflow `water`, written by `apps/morselog/tests/browser/tour.test.cjs` against the PALE Web Host
(run loaded from `apps/morselog/seeds/default.json`, virtual clock 2026-11-18 09:00 in the account’s zone, America/Los_Angeles). Unless its row
says otherwise, each step is a real click, keystroke or page load in Chromium; the MCP column is the Agent MCP tool the GUI called through
`/api/call`, the receipt is the reply the page got, and the readback column is what a separate MCP connection (or an Infra snapshot)
returned afterwards.

| # | Screenshot | Action | MCP call | Record / version | Receipt | Readback |
|---|---|---|---|---|---|---|
| 1 | [01-start.png](01-start.png) | The water card beside the diary | `—` |  |  | water.get: 0 ml |
| 2 | [02-glass.png](02-glass.png) | Press the next empty glass: it fills, and the Water row of the nutrient table counts it | `morselog.water.add` | added wat-000363 | committed, version 2.4, request_id ml-web-bee756a2-d498-4dfa-a874-615eb5754b89 | water.get: 237 ml |
| 3 | [03-other-amount.png](03-other-amount.png) | OTHER AMOUNT: any amount, and the entries of the day to remove | `—` |  |  |  |
| 4 | [04-removed.png](04-removed.png) | Press the full glass: it empties | `morselog.water.remove` | date 2026-11-18 | committed, version 2.5, request_id ml-web-35c91715-e298-4e37-bd1b-7798c5cb80a1 | water.get: 0 ml |
| 5 | [05-settings.png](05-settings.png) | SETTINGS: unit, daily goal and glass sizes | `—` |  |  |  |
