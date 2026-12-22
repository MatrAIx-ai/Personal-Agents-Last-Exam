# Specialty page rows: the accepted plans and “Next available”

Workflow `specialty-rows`, written by `apps/visitwise/tests/browser/gui.test.cjs` against the PALE Web Host. The run was loaded from `apps/visitwise/seeds/seed-1.json` through Infra `env.load_seed`; the virtual clock starts at 2026-12-19T09:00:00-08:00 (America/Los_Angeles); the viewport is 1600×1000.

- **Action**: unless it says otherwise, a real click, keystroke or page load in Chromium. A numbered row without a screenshot is an Infra or MCP step taken by the test, or a check that the row describes; the unnumbered rows under a step are more calls of that step.
- **MCP call** and **Arguments**: the Agent tool the GUI called through `/api/call`, and its arguments without request_id and expected_version. A step lists every write it sent; its reads are listed in full when the step says so, otherwise as the last two with a count of the rest. “No App call” means the page sent none.
- **Record**: the record the call names or returned. **Receipt**: the reply the page got, with the request_id of a write; a refused write also shows the expected_version it sent, and “nothing applied” means the App changed nothing.
- **Readback**: what a separate Agent MCP connection (or an Infra snapshot) returned afterwards.

| # | Screenshot | Action | MCP call | Arguments | Record | Receipt | Readback |
|---|---|---|---|---|---|---|---|
| 1 |  | Infra closes the 22 open slots of one clinician in the week (visitwise.slot.closed), so a row has no open time this week | `env.apply_event` | `22 × visitwise.slot.closed` |  |  |  |
| 2 | [01-row.png](01-row.png) | Dr. Daniel Maghen, MD: no open time this week; the row offers “Next available Sat, Dec 26” | `visitwise.specialties.get` | `{"specialty_id":"pediatricians"}` | specialty pediatricians | ok (read), version 19.22 |  |
|  |  |  | `visitwise.search` | `{"specialty_id":"pediatricians","zip":"90034","date_from":"2026-12-19","date_to":"2026-12-25","include_later":true}` | 3 results, page 1 of 1: prv-z340286, prv-z12637, prv-z740118 | ok (read), version 19.22 |  |
|  |  |  | 1 more read, not listed |  |  |  |  |
| 3 | [02-profile.png](02-profile.png) | Next available opens the profile on Sat, Dec 26: Sat Dec 26: 8 open slots | `visitwise.providers.availability` | `{"provider_id":"prv-z740118","location_id":"loc-ghdkiabpml","date_from":"2026-12-26","date_to":"2027-01-08"}` | prv-z740118 2026-12-26..2027-01-08: 119 open | ok (read), version 19.22 |  |
|  |  |  | `visitwise.reviews.list` | `{"provider_id":"prv-z740118","page":1,"sort":"newest"}` | provider prv-z740118 | ok (read), version 19.22 |  |
|  |  |  | 2 more reads, not listed |  |  |  |  |
