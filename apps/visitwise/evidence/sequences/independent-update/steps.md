# Changes made elsewhere: slot.opened, slot.closed and an MCP write appear when the page reads again

Workflow `independent-update`, written by `apps/visitwise/tests/browser/gui.test.cjs` against the PALE Web Host. The run was loaded from `apps/visitwise/seeds/default.json` through Infra `env.load_seed`; the virtual clock starts at 2026-12-19T09:00:00-08:00 (America/Los_Angeles); the viewport is 1600×1000.

- **Action**: unless it says otherwise, a real click, keystroke or page load in Chromium. A numbered row without a screenshot is an Infra or MCP step taken by the test, or a check that the row describes; the unnumbered rows under a step are more calls of that step.
- **MCP call** and **Arguments**: the Agent tool the GUI called through `/api/call`, and its arguments without request_id and expected_version. A step lists every write it sent; its reads are listed in full when the step says so, otherwise as the last two with a count of the rest. “No App call” means the page sent none.
- **Record**: the record the call names or returned. **Receipt**: the reply the page got, with the request_id of a write; a refused write also shows the expected_version it sent, and “nothing applied” means the App changed nothing.
- **Readback**: what a separate Agent MCP connection (or an Infra snapshot) returned afterwards.

| # | Screenshot | Action | MCP call | Arguments | Record | Receipt | Readback |
|---|---|---|---|---|---|---|---|
| 1 | [01-before.webp](01-before.webp) | Dr. Reekesh Patel, MD’s profile: 2026-12-20 has no open times, 2026-12-21 has 9 | `visitwise.providers.availability` | `{"provider_id":"prv-1043446982","location_id":"loc-la-0d082f5f5b","date_from":"2026-12-19","date_to":"2027-01-01"}` | prv-1043446982 2026-12-19..2027-01-01: 100 open | ok (read), version 29.0 |  |
|  |  |  | `visitwise.reviews.list` | `{"provider_id":"prv-1043446982","page":1,"sort":"relevant"}` | provider prv-1043446982 | ok (read), version 29.0 |  |
|  |  |  | 5 more reads, not listed |  |  |  |  |
| 2 | [02-opened.webp](02-opened.webp) | Infra opens 10:00 on 2026-12-20; reload and pick the day: the new time is there | `visitwise.providers.availability` | `{"provider_id":"prv-1043446982","location_id":"loc-la-0d082f5f5b","date_from":"2026-12-19","date_to":"2027-01-01"}` | prv-1043446982 2026-12-19..2027-01-01: 101 open | ok (read), version 29.1 |  |
|  |  |  | `visitwise.reviews.list` | `{"provider_id":"prv-1043446982","page":1,"sort":"relevant"}` | provider prv-1043446982 | ok (read), version 29.1 |  |
|  |  |  | 6 more reads, not listed |  |  |  |  |
| 3 | [03-closed.webp](03-closed.webp) | Infra closes 8:00 AM on 2026-12-21; pick the day (the page reads again): it is gone | `visitwise.providers.availability` | `{"provider_id":"prv-1043446982","location_id":"loc-la-0d082f5f5b","date_from":"2026-12-19","date_to":"2027-01-01"}` | prv-1043446982 2026-12-19..2027-01-01: 100 open | ok (read), version 29.2 |  |
|  |  |  | `visitwise.reviews.list` | `{"provider_id":"prv-1043446982","page":1,"sort":"relevant"}` | provider prv-1043446982 | ok (read), version 29.2 |  |
|  |  |  | 2 more reads, not listed |  |  |  |  |
| 4 | [04-mcp-saved.webp](04-mcp-saved.webp) | An Agent saves the clinician over MCP (version 29.3); reload: the profile shows Saved | `visitwise.providers.availability` | `{"provider_id":"prv-1043446982","location_id":"loc-la-0d082f5f5b","date_from":"2026-12-19","date_to":"2027-01-01"}` | prv-1043446982 2026-12-19..2027-01-01: 100 open | ok (read), version 29.3 |  |
|  |  |  | `visitwise.reviews.list` | `{"provider_id":"prv-1043446982","page":1,"sort":"relevant"}` | provider prv-1043446982 | ok (read), version 29.3 |  |
|  |  |  | 2 more reads, not listed |  |  |  |  |
