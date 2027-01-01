# Log out, an account page that asks to log in, and back in

Workflow `log-in`, written by `apps/visitwise/tests/browser/gui.test.cjs` against the PALE Web Host. The run was loaded from `apps/visitwise/seeds/default.json` through Infra `env.load_seed`; the virtual clock starts at 2026-12-19T09:00:00-08:00 (America/Los_Angeles); the viewport is 1600×1000.

- **Action**: unless it says otherwise, a real click, keystroke or page load in Chromium. A numbered row without a screenshot is an Infra or MCP step taken by the test, or a check that the row describes; the unnumbered rows under a step are more calls of that step.
- **MCP call** and **Arguments**: the Agent tool the GUI called through `/api/call`, and its arguments without request_id and expected_version. A step lists every write it sent; its reads are listed in full when the step says so, otherwise as the last two with a count of the rest. “No App call” means the page sent none.
- **Record**: the record the call names or returned. **Receipt**: the reply the page got, with the request_id of a write; a refused write also shows the expected_version it sent, and “nothing applied” means the App changed nothing.
- **Readback**: what a separate Agent MCP connection (or an Infra snapshot) returned afterwards.

| # | Screenshot | Action | MCP call | Arguments | Record | Receipt | Readback |
|---|---|---|---|---|---|---|---|
| 1 | [01-logged-out.webp](01-logged-out.webp) | Log out: the public home page | `visitwise.session.sign_out` | `{}` |  | committed, version 30.1, request_id vw-web-ea135eb2-9af8-42fb-ae95-334b715bbc19 |  |
|  |  |  | 12 more reads, not listed |  |  |  |  |
| 2 | [02-wall.webp](02-wall.webp) | An account page asks to log in | `—` |  |  |  |  |
| 3 | [03-logged-in.webp](03-logged-in.webp) | Log in: the care team page opens | `visitwise.session.sign_in` | `{"email":"hui.lin@example.com"}` |  | committed, version 30.2, request_id vw-web-958739bb-a0c0-4858-8ea2-d0724af2e45a |  |
|  |  |  | 2 more reads, not listed |  |  |  |  |
