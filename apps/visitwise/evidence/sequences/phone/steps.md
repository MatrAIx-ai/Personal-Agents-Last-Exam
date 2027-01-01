# The site at a phone’s width

Workflow `phone`, written by `apps/visitwise/tests/browser/gui.test.cjs` against the PALE Web Host. The run was loaded from `apps/visitwise/seeds/default.json` through Infra `env.load_seed`; the virtual clock starts at 2026-12-19T09:00:00-08:00 (America/Los_Angeles); the viewport is 390×844.

- **Action**: unless it says otherwise, a real click, keystroke or page load in Chromium. A numbered row without a screenshot is an Infra or MCP step taken by the test, or a check that the row describes; the unnumbered rows under a step are more calls of that step.
- **MCP call** and **Arguments**: the Agent tool the GUI called through `/api/call`, and its arguments without request_id and expected_version. A step lists every write it sent; its reads are listed in full when the step says so, otherwise as the last two with a count of the rest. “No App call” means the page sent none.
- **Record**: the record the call names or returned. **Receipt**: the reply the page got, with the request_id of a write; a refused write also shows the expected_version it sent, and “nothing applied” means the App changed nothing.
- **Readback**: what a separate Agent MCP connection (or an Infra snapshot) returned afterwards.

| # | Screenshot | Action | MCP call | Arguments | Record | Receipt | Readback |
|---|---|---|---|---|---|---|---|
| 1 | [01-home.webp](01-home.webp) | / | No App call |  |  |  |  |
| 2 | [02-results.webp](02-results.webp) | /search | No App call |  |  |  |  |
| 3 | [03-provider.webp](03-provider.webp) | /doctor/prv-1043446982 | No App call |  |  |  |  |
| 4 | [04-book.webp](04-book.webp) | /book/hold-0001 | No App call |  |  |  |  |
| 5 | [05-appointments.webp](05-appointments.webp) | /appointments | No App call |  |  |  |  |
| 6 | [06-insurance-cards.webp](06-insurance-cards.webp) | /account/insurance | No App call |  |  |  |  |
| 7 | [07-menu.webp](07-menu.webp) | The menu button: the account and every directory | No App call |  |  |  |  |
