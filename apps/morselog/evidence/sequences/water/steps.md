# Water

Workflow `water`, written by `apps/morselog/tests/browser/tour.test.cjs` against the PALE Web Host
(run loaded from `apps/morselog/seeds/default.json`, virtual clock 2026-11-18 09:00 in the account’s zone, America/Los_Angeles). Unless its row
says otherwise, each step is a real click, keystroke or page load in Chromium; the MCP column is the Agent MCP tool the GUI called through
`/api/call`, the receipt is the reply the page got, and the readback column is what a separate MCP connection (or an Infra snapshot)
returned afterwards.

| # | Screenshot | Action | MCP call | Record / version | Receipt | Readback |
|---|---|---|---|---|---|---|
| 1 | [01-start.webp](01-start.webp) | The water card beside the diary | `—` |  |  | water.get: 0 ml |
| 2 | [02-glass.webp](02-glass.webp) | Press the next empty glass: it fills, and the Water row of the nutrient table counts it | `morselog.water.add` | added wat-000363 | committed, version 2.4, request_id ml-web-af085e0c-40d7-47e1-9882-36a71058a0af | water.get: 237 ml |
| 3 | [03-other-amount.webp](03-other-amount.webp) | ADD CUSTOM: any amount, and the entries of the day to remove | `—` |  |  |  |
| 4 | [04-removed.webp](04-removed.webp) | Press the full glass: it empties | `morselog.water.remove` | date 2026-11-18 | committed, version 2.5, request_id ml-web-0a2dcef1-de24-43f7-9475-6a25ae2eafef | water.get: 0 ml |
| 5 | [05-settings.webp](05-settings.webp) | WATER SETTINGS: unit, daily goal and glass sizes | `—` |  |  |  |
