# Changes made elsewhere: slot.opened, slot.closed and an MCP write appear when the page reads again

Workflow `independent-update`, written by `apps/visitwise/tests/browser/gui.test.cjs` against the PALE Web Host. The run was loaded from `apps/visitwise/seeds/seed-1.json` through Infra `env.load_seed`; the virtual clock starts at 2026-12-19T09:00:00-08:00 (America/Los_Angeles); the viewport is 1600×1000.

- **Action**: unless it says otherwise, a real click, keystroke or page load in Chromium. A numbered row without a screenshot is an Infra or MCP step taken by the test, or a check that the row describes; the unnumbered rows under a step are more calls of that step.
- **MCP call** and **Arguments**: the Agent tool the GUI called through `/api/call`, and its arguments without request_id and expected_version. A step lists every write it sent; its reads are listed in full when the step says so, otherwise as the last two with a count of the rest. “No App call” means the page sent none.
- **Record**: the record the call names or returned. **Receipt**: the reply the page got, with the request_id of a write; a refused write also shows the expected_version it sent, and “nothing applied” means the App changed nothing.
- **Readback**: what a separate Agent MCP connection (or an Infra snapshot) returned afterwards.

| # | Screenshot | Action | MCP call | Arguments | Record | Receipt | Readback |
|---|---|---|---|---|---|---|---|
| 1 | [01-before.png](01-before.png) | Dr. Natalie Marino, MD’s profile: 2026-12-20 has no open times, 2026-12-21 has 6 | `visitwise.providers.availability` | `{"provider_id":"prv-z462768","location_id":"loc-dghbcpbckp","date_from":"2026-12-19","date_to":"2027-01-01"}` | prv-z462768 2026-12-19..2027-01-01: 71 open | ok (read), version 12.0 |  |
|  |  |  | `visitwise.reviews.list` | `{"provider_id":"prv-z462768","page":1,"sort":"newest"}` | provider prv-z462768 | ok (read), version 12.0 |  |
|  |  |  | 4 more reads, not listed |  |  |  |  |
| 2 |  | Infra applies visitwise.slot.opened: slot:prv-z462768:loc-dghbcpbckp:in_person:20261220T1000 | `env.apply_event` | `{"slot_id":"slot:prv-z462768:loc-dghbcpbckp:in_person:20261220T1000","start":"2026-12-20T10:00:00-08:00","visit_type":"in_person"}` | event evt-gui-open-2026-12-20 | committed, version 12.1 | providers.availability: slot:prv-z462768:loc-dghbcpbckp:in_person:20261220T1000 open |
| 3 | [02-not-yet.png](02-not-yet.png) | Right after the event the open page still shows the grid it read (the GUI reads when it renders; nothing is pushed to it) | No App call |  |  |  |  |
| 4 | [03-opened.png](03-opened.png) | Reload and pick 2026-12-20: the new 10:00 time is there | `visitwise.providers.availability` | `{"provider_id":"prv-z462768","location_id":"loc-dghbcpbckp","date_from":"2026-12-19","date_to":"2027-01-01"}` | prv-z462768 2026-12-19..2027-01-01: 72 open | ok (read), version 12.1 |  |
|  |  |  | `visitwise.reviews.list` | `{"provider_id":"prv-z462768","page":1,"sort":"newest"}` | provider prv-z462768 | ok (read), version 12.1 |  |
|  |  |  | 6 more reads, not listed |  |  |  |  |
| 5 |  | Infra applies visitwise.slot.closed (blocked): slot:prv-z462768:loc-dghbcpbckp:in_person:20261221T0730 | `env.apply_event` | `{"slot_id":"slot:prv-z462768:loc-dghbcpbckp:in_person:20261221T0730","reason":"blocked"}` | event evt-gui-close-2026-12-21 | committed, version 12.2 | providers.availability: slot:prv-z462768:loc-dghbcpbckp:in_person:20261221T0730 not listed |
| 6 | [04-closed.png](04-closed.png) | Pick 2026-12-21 (the page reads again): 5 open times; 7:30 AM is gone | `visitwise.providers.availability` | `{"provider_id":"prv-z462768","location_id":"loc-dghbcpbckp","date_from":"2026-12-19","date_to":"2027-01-01"}` | prv-z462768 2026-12-19..2027-01-01: 71 open | ok (read), version 12.2 |  |
|  |  |  | `visitwise.reviews.list` | `{"provider_id":"prv-z462768","page":1,"sort":"newest"}` | provider prv-z462768 | ok (read), version 12.2 |  |
|  |  |  | 2 more reads, not listed |  |  |  |  |
| 7 |  | A separate Agent MCP connection saves the provider | `visitwise.saved.add` | `{"provider_id":"prv-z462768"}` | saved prv-z462768 = true | committed, version 12.3, request_id gui-mcp-save-prv-z462768 |  |
| 8 | [05-mcp-saved.png](05-mcp-saved.png) | Reload: the profile shows Saved | `visitwise.providers.availability` | `{"provider_id":"prv-z462768","location_id":"loc-dghbcpbckp","date_from":"2026-12-19","date_to":"2027-01-01"}` | prv-z462768 2026-12-19..2027-01-01: 71 open | ok (read), version 12.3 |  |
|  |  |  | `visitwise.reviews.list` | `{"provider_id":"prv-z462768","page":1,"sort":"newest"}` | provider prv-z462768 | ok (read), version 12.3 |  |
|  |  |  | 2 more reads, not listed |  |  |  |  |
