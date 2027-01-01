# Cancel a visit in time

Workflow `cancel-free`, written by `apps/visitwise/tests/browser/gui.test.cjs` against the PALE Web Host. The run was loaded from `apps/visitwise/seeds/default.json` through Infra `env.load_seed`; the virtual clock starts at 2026-12-19T09:00:00-08:00 (America/Los_Angeles); the viewport is 1600×1000.

- **Action**: unless it says otherwise, a real click, keystroke or page load in Chromium. A numbered row without a screenshot is an Infra or MCP step taken by the test, or a check that the row describes; the unnumbered rows under a step are more calls of that step.
- **MCP call** and **Arguments**: the Agent tool the GUI called through `/api/call`, and its arguments without request_id and expected_version. A step lists every write it sent; its reads are listed in full when the step says so, otherwise as the last two with a count of the rest. “No App call” means the page sent none.
- **Record**: the record the call names or returned. **Receipt**: the reply the page got, with the request_id of a write; a refused write also shows the expected_version it sent, and “nothing applied” means the App changed nothing.
- **Readback**: what a separate Agent MCP connection (or an Infra snapshot) returned afterwards.

| # | Screenshot | Action | MCP call | Arguments | Record | Receipt | Readback |
|---|---|---|---|---|---|---|---|
| 1 | [01-ask.webp](01-ask.webp) | Cancel visit: free until 2026-12-25T08:30:00-08:00; a reason and a note | `visitwise.household.get` | `{}` |  | ok (read), version 21.2 |  |
|  |  |  | `visitwise.appointments.get` | `{"appointment_id":"appt-0078"}` | appointment appt-0078 (booked) | ok (read), version 21.2 |  |
|  |  |  | 4 more reads, not listed |  |  |  |  |
| 2 | [02-canceled.webp](02-canceled.webp) | Cancel this visit: canceled, no fee | `visitwise.appointments.cancel` | `{"appointment_id":"appt-0078","reason_code":"booked_by_mistake","note":"Sorry, wrong week."}` | appointment appt-0078 (cancelled_by_patient), notice ntc-0216 | committed, version 21.3, request_id vw-web-fd825105-4223-47ea-b6a2-aea2526aaa8f | appointments.get: cancelled_by_patient, fee none |
|  |  |  | 4 more reads, not listed |  |  |  |  |
