# Every route by its address, deep links, back and forward, and a released hold

Workflow `navigation`, written by `apps/visitwise/tests/browser/gui.test.cjs` against the PALE Web Host. The run was loaded from `apps/visitwise/seeds/default.json` through Infra `env.load_seed`; the virtual clock starts at 2026-12-19T09:00:00-08:00 (America/Los_Angeles); the viewport is 1600×1000.

- **Action**: unless it says otherwise, a real click, keystroke or page load in Chromium. A numbered row without a screenshot is an Infra or MCP step taken by the test, or a check that the row describes; the unnumbered rows under a step are more calls of that step.
- **MCP call** and **Arguments**: the Agent tool the GUI called through `/api/call`, and its arguments without request_id and expected_version. A step lists every write it sent; its reads are listed in full when the step says so, otherwise as the last two with a count of the rest. “No App call” means the page sent none.
- **Record**: the record the call names or returned. **Receipt**: the reply the page got, with the request_id of a write; a refused write also shows the expected_version it sent, and “nothing applied” means the App changed nothing.
- **Readback**: what a separate Agent MCP connection (or an Infra snapshot) returned afterwards.

| # | Screenshot | Action | MCP call | Arguments | Record | Receipt | Readback |
|---|---|---|---|---|---|---|---|
| 1 | [01-home.webp](01-home.webp) | Direct visit to / | No App call |  |  |  |  |
| 2 | [02-practice.webp](02-practice.webp) | Direct visit to /practices/prac-la-1578970380 | No App call |  |  |  |  |
| 3 | [03-insurance-cards.webp](03-insurance-cards.webp) | Direct visit to /account/insurance | No App call |  |  |  |  |
| 4 | [04-how-it-works.webp](04-how-it-works.webp) | Direct visit to /how-it-works | No App call |  |  |  |  |
| 5 | [05-released.webp](05-released.webp) | Let this time go, then Back: the page says so and offers to hold it again | No App call |  |  |  |  |
