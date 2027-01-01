# What keeps its place and says that it is not available here

Workflow `not-available`, written by `apps/visitwise/tests/browser/gui.test.cjs` against the PALE Web Host. The run was loaded from `apps/visitwise/seeds/default.json` through Infra `env.load_seed`; the virtual clock starts at 2026-12-19T09:00:00-08:00 (America/Los_Angeles); the viewport is 1600×1000.

- **Action**: unless it says otherwise, a real click, keystroke or page load in Chromium. A numbered row without a screenshot is an Infra or MCP step taken by the test, or a check that the row describes; the unnumbered rows under a step are more calls of that step.
- **MCP call** and **Arguments**: the Agent tool the GUI called through `/api/call`, and its arguments without request_id and expected_version. A step lists every write it sent; its reads are listed in full when the step says so, otherwise as the last two with a count of the rest. “No App call” means the page sent none.
- **Record**: the record the call names or returned. **Receipt**: the reply the page got, with the request_id of a write; a refused write also shows the expected_version it sent, and “nothing applied” means the App changed nothing.
- **Readback**: what a separate Agent MCP connection (or an Infra snapshot) returned afterwards.

| # | Screenshot | Action | MCP call | Arguments | Record | Receipt | Readback |
|---|---|---|---|---|---|---|---|
| 1 | [01-message.webp](01-message.webp) | A visit, Message the office: what to do instead | No App call |  |  |  |  |
| 2 | [02-form.webp](02-form.webp) | Your answers before the visit, Upload a form | No App call |  |  |  |  |
| 3 | [03-card.webp](03-card.webp) | Insurance, Upload a photo of your card | No App call |  |  |  |  |
| 4 | [04-code.webp](04-code.webp) | The home page, the QR code of the phone app | No App call |  |  |  |  |
| 5 | [05-video.webp](05-video.webp) | A video visit, Join video visit | No App call |  |  |  |  |
