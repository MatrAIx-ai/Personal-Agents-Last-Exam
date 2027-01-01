# Cancel late: the fee is named first, then noted

Workflow `cancel-late-fee`, written by `apps/visitwise/tests/browser/gui.test.cjs` against the PALE Web Host. The run was loaded from `apps/visitwise/seeds/default.json` through Infra `env.load_seed`; the virtual clock starts at 2026-12-19T09:00:00-08:00 (America/Los_Angeles); the viewport is 1600×1000.

- **Action**: unless it says otherwise, a real click, keystroke or page load in Chromium. A numbered row without a screenshot is an Infra or MCP step taken by the test, or a check that the row describes; the unnumbered rows under a step are more calls of that step.
- **MCP call** and **Arguments**: the Agent tool the GUI called through `/api/call`, and its arguments without request_id and expected_version. A step lists every write it sent; its reads are listed in full when the step says so, otherwise as the last two with a count of the rest. “No App call” means the page sent none.
- **Record**: the record the call names or returned. **Receipt**: the reply the page got, with the request_id of a write; a refused write also shows the expected_version it sent, and “nothing applied” means the App changed nothing.
- **Readback**: what a separate Agent MCP connection (or an Infra snapshot) returned afterwards.

| # | Screenshot | Action | MCP call | Arguments | Record | Receipt | Readback |
|---|---|---|---|---|---|---|---|
| 1 | [01-fee-named.webp](01-fee-named.webp) | Cancel one hour before the visit: the page names the $50 late fee | `visitwise.household.get` | `{}` |  | ok (read), version 22.3 |  |
|  |  |  | `visitwise.appointments.get` | `{"appointment_id":"appt-0078"}` | appointment appt-0078 (booked) | ok (read), version 22.3 |  |
| 2 | [02-canceled.webp](02-canceled.webp) | Cancel and accept: canceled, the fee noted on the visit | `visitwise.appointments.cancel` | `{"appointment_id":"appt-0078"}` | appointment appt-0078 (cancelled_by_patient), notice ntc-0216 | committed, version 22.4, request_id vw-web-f0f58f90-7468-4113-9381-bf3be3d9c914 | fees.list: 5 fees |
|  |  |  | 4 more reads, not listed |  |  |  |  |
| 3 | [03-fees.webp](03-fees.webp) | Your account, Fees: the fee with its visit | `visitwise.appointments.cancel` | `{"appointment_id":"appt-0078"}` | appointment appt-0078 (cancelled_by_patient), notice ntc-0216 | committed, version 22.4, request_id vw-web-f0f58f90-7468-4113-9381-bf3be3d9c914 |  |
|  |  |  | 6 more reads, not listed |  |  |  |  |
