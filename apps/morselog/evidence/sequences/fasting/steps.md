# Fasting

Workflow `fasting`, written by `apps/morselog/tests/browser/tour.test.cjs` against the PALE Web Host
(run loaded from `apps/morselog/seeds/default.json`, virtual clock 2026-11-18 09:00 in the account’s zone, America/Los_Angeles). Unless its row
says otherwise, each step is a real click, keystroke or page load in Chromium; the MCP column is the Agent MCP tool the GUI called through
`/api/call`, the receipt is the reply the page got, and the readback column is what a separate MCP connection (or an Infra snapshot)
returned afterwards.

| # | Screenshot | Action | MCP call | Record / version | Receipt | Readback |
|---|---|---|---|---|---|---|
| 1 | [01-start-form.webp](01-start-form.webp) | FAST in the toolbar: 16:8, started at 6:30 this morning | `—` |  |  |  |
| 2 | [02-running.webp](02-running.webp) | START: the running fast is a row of the day, and the day card says so | `morselog.fasting.start` | fast fast-0038 rev 1 | committed, version 2.6, request_id ml-web-d3f697fe-6346-41ed-9077-49143f699400 | fasting.get: fast-0038, goal 16 h, 2.5 h so far |
| 3 | [03-timer.webp](03-timer.webp) | Rail: More, Fasting: the timer on the App’s clock, statistics and history | `—` |  |  |  |
| 4 | [04-ended.webp](04-ended.webp) | END FAST with a note: it is in the history with its length | `morselog.fasting.end` | fast fast-0038 rev 2 | committed, version 2.7, request_id ml-web-3f7040fc-ade1-495a-9a6c-746f32d5e09f | fasting.list: 38 finished fasts |
