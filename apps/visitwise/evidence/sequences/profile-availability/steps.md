# A profile: the sheet over the results, offices, plans, reviews and open times by office and week

Workflow `profile-availability`, written by `apps/visitwise/tests/browser/gui.test.cjs` against the PALE Web Host. The run was loaded from `apps/visitwise/seeds/default.json` through Infra `env.load_seed`; the virtual clock starts at 2026-12-19T09:00:00-08:00 (America/Los_Angeles); the viewport is 1600×1000.

- **Action**: unless it says otherwise, a real click, keystroke or page load in Chromium. A numbered row without a screenshot is an Infra or MCP step taken by the test, or a check that the row describes; the unnumbered rows under a step are more calls of that step.
- **MCP call** and **Arguments**: the Agent tool the GUI called through `/api/call`, and its arguments without request_id and expected_version. A step lists every write it sent; its reads are listed in full when the step says so, otherwise as the last two with a count of the rest. “No App call” means the page sent none.
- **Record**: the record the call names or returned. **Receipt**: the reply the page got, with the request_id of a write; a refused write also shows the expected_version it sent, and “nothing applied” means the App changed nothing.
- **Readback**: what a separate Agent MCP connection (or an Infra snapshot) returned afterwards.

| # | Screenshot | Action | MCP call | Arguments | Record | Receipt | Readback |
|---|---|---|---|---|---|---|---|
| 1 | [01-sheet.webp](01-sheet.webp) | Click Dr. Reut Pagi, MD in the results: the profile opens as a sheet | `visitwise.household.get` | `{}` |  | ok (read), version 6.0 |  |
|  |  |  | `visitwise.providers.get` | `{"provider_id":"prv-z340286","patient_id":"pat-001"}` | provider prv-z340286, saved false | ok (read), version 6.0 |  |
|  |  |  | `visitwise.providers.availability` | `{"provider_id":"prv-z340286","location_id":"loc-pbljipicmc","date_from":"2026-12-19","date_to":"2027-01-01"}` | prv-z340286 2026-12-19..2027-01-01: 140 open | ok (read), version 6.0 |  |
|  |  |  | `visitwise.reviews.list` | `{"provider_id":"prv-z340286","page":1,"sort":"relevant"}` | provider prv-z340286 | ok (read), version 6.0 |  |
|  |  |  | `visitwise.providers.get` | `{"provider_id":"prv-z340286","patient_id":"pat-003"}` | provider prv-z340286, saved false | ok (read), version 6.0 |  |
| 2 | [02-next-weeks.webp](02-next-weeks.webp) | Later dates and a day: its open times | `visitwise.reviews.list` | `{"provider_id":"prv-z340286","page":1,"sort":"relevant"}` | provider prv-z340286 | ok (read), version 6.0 |  |
|  |  |  | `visitwise.providers.get` | `{"provider_id":"prv-z340286","patient_id":"pat-003"}` | provider prv-z340286, saved false | ok (read), version 6.0 |  |
|  |  |  | 8 more reads, not listed |  |  |  |  |
| 3 | [03-open-again.webp](03-open-again.webp) | Twelve minutes after a hold on 8:40 AM the time is offered again | `—` |  |  |  | holds.get hold-0001: expired |
