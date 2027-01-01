# Review a finished visit, then edit the review

Workflow `review`, written by `apps/visitwise/tests/browser/gui.test.cjs` against the PALE Web Host. The run was loaded from `apps/visitwise/seeds/default.json` through Infra `env.load_seed`; the virtual clock starts at 2026-12-19T09:00:00-08:00 (America/Los_Angeles); the viewport is 1600×1000.

- **Action**: unless it says otherwise, a real click, keystroke or page load in Chromium. A numbered row without a screenshot is an Infra or MCP step taken by the test, or a check that the row describes; the unnumbered rows under a step are more calls of that step.
- **MCP call** and **Arguments**: the Agent tool the GUI called through `/api/call`, and its arguments without request_id and expected_version. A step lists every write it sent; its reads are listed in full when the step says so, otherwise as the last two with a count of the rest. “No App call” means the page sent none.
- **Record**: the record the call names or returned. **Receipt**: the reply the page got, with the request_id of a write; a refused write also shows the expected_version it sent, and “nothing applied” means the App changed nothing.
- **Readback**: what a separate Agent MCP connection (or an Infra snapshot) returned afterwards.

| # | Screenshot | Action | MCP call | Arguments | Record | Receipt | Readback |
|---|---|---|---|---|---|---|---|
| 1 | [01-write.webp](01-write.webp) | Past visits, Leave a review: three ratings and a few words | `visitwise.household.get` | `{}` |  | ok (read), version 24.0 |  |
|  |  |  | `visitwise.appointments.get` | `{"appointment_id":"appt-0072"}` | appointment appt-0072 (completed) | ok (read), version 24.0 |  |
|  |  |  | 5 more reads, not listed |  |  |  |  |
| 2 | [02-posted.webp](02-posted.webp) | Post your review: it is listed under Reviews | `visitwise.reviews.submit` | `{"appointment_id":"appt-0072","ratings":{"overall":5,"bedside":4,"wait":3},"text":"Listened and explained everything."}` | appointment appt-0072 | committed, version 24.1, request_id vw-web-a8c4ad0f-5415-4cad-bd9d-24004f5a2c11 |  |
|  |  |  | 2 more reads, not listed |  |  |  |  |
| 3 | [03-profile.webp](03-profile.webp) | The clinician’s profile: “Your review” above the published ones; the rating is unchanged | `—` |  |  |  |  |
