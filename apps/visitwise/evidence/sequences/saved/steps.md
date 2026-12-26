# Saved providers: save from a profile, see it in the list, remove it

Workflow `saved`, written by `apps/visitwise/tests/browser/gui.test.cjs` against the PALE Web Host. The run was loaded from `apps/visitwise/seeds/seed-1.json` through Infra `env.load_seed`; the virtual clock starts at 2026-12-19T09:00:00-08:00 (America/Los_Angeles); the viewport is 1600×1000.

- **Action**: unless it says otherwise, a real click, keystroke or page load in Chromium. A numbered row without a screenshot is an Infra or MCP step taken by the test, or a check that the row describes; the unnumbered rows under a step are more calls of that step.
- **MCP call** and **Arguments**: the Agent tool the GUI called through `/api/call`, and its arguments without request_id and expected_version. A step lists every write it sent; its reads are listed in full when the step says so, otherwise as the last two with a count of the rest. “No App call” means the page sent none.
- **Record**: the record the call names or returned. **Receipt**: the reply the page got, with the request_id of a write; a refused write also shows the expected_version it sent, and “nothing applied” means the App changed nothing.
- **Readback**: what a separate Agent MCP connection (or an Infra snapshot) returned afterwards.

| # | Screenshot | Action | MCP call | Arguments | Record | Receipt | Readback |
|---|---|---|---|---|---|---|---|
| 1 | [01-profile.png](01-profile.png) | Dr. Natalie Marino, MD’s profile: not saved | `visitwise.reviews.list` | `{"provider_id":"prv-z462768","page":1,"sort":"newest"}` | provider prv-z462768 | ok (read), version 15.0 |  |
|  |  |  | `visitwise.providers.availability` | `{"provider_id":"prv-z462768","location_id":"loc-dghbcpbckp","date_from":"2026-12-19","date_to":"2027-01-01"}` | prv-z462768 2026-12-19..2027-01-01: 71 open | ok (read), version 15.0 |  |
|  |  |  | 4 more reads, not listed |  |  |  |  |
| 2 | [02-saved.png](02-saved.png) | Save: the button reads Saved | `visitwise.saved.add` | `{"provider_id":"prv-z462768"}` | saved prv-z462768 = true (4 saved) | committed, version 15.1, request_id vw-web-3d4a7c3a-5d81-473e-acc9-0ed73914b7da | household.get saved: prv-z12637, prv-z601676, prv-z740118, prv-z462768 |
|  |  |  | 4 more reads, not listed |  |  |  |  |
| 3 | [03-list.png](03-list.png) | Account menu → Saved providers: 4 saved clinicians, Dr. Natalie Marino, MD among them | `visitwise.appointments.list` | `{"when":"upcoming"}` | 2 appointments (upcoming) | ok (read), version 15.1 |  |
|  |  |  | `visitwise.household.get` | `{}` |  | ok (read), version 15.1 |  |
|  |  |  | 1 more read, not listed |  |  |  |  |
| 4 | [04-removed.png](04-removed.png) | Remove Dr. Natalie Marino, MD (its heart button): gone from the list | `visitwise.saved.remove` | `{"provider_id":"prv-z462768"}` | saved prv-z462768 = false (3 saved) | committed, version 15.2, request_id vw-web-67682d68-0b36-4dbd-a75d-232d625f9a12 | household.get saved: prv-z12637, prv-z601676, prv-z740118 |
|  |  |  | 1 more read, not listed |  |  |  |  |
| 5 | [05-home.png](05-home.png) | The home page’s Saved clinicians row shows the same list | `visitwise.search` | `{"specialty_id":"pediatricians","sort":"soonest","zip":"90034"}` | 3 results, page 1 of 1: prv-z740118, prv-z340286, prv-z12637 | ok (read), version 15.2 |  |
|  |  |  | `visitwise.appointments.list` | `{"when":"upcoming"}` | 2 appointments (upcoming) | ok (read), version 15.2 |  |
|  |  |  | 2 more reads, not listed |  |  |  |  |
