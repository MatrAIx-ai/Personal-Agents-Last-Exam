# The same booking sent twice: one appointment

Workflow `duplicate-retry`, written by `apps/visitwise/tests/browser/gui.test.cjs` against the PALE Web Host. The run was loaded from `apps/visitwise/seeds/default.json` through Infra `env.load_seed`; the virtual clock starts at 2026-12-19T09:00:00-08:00 (America/Los_Angeles); the viewport is 1600×1000.

- **Action**: unless it says otherwise, a real click, keystroke or page load in Chromium. A numbered row without a screenshot is an Infra or MCP step taken by the test, or a check that the row describes; the unnumbered rows under a step are more calls of that step.
- **MCP call** and **Arguments**: the Agent tool the GUI called through `/api/call`, and its arguments without request_id and expected_version. A step lists every write it sent; its reads are listed in full when the step says so, otherwise as the last two with a count of the rest. “No App call” means the page sent none.
- **Record**: the record the call names or returned. **Receipt**: the reply the page got, with the request_id of a write; a refused write also shows the expected_version it sent, and “nothing applied” means the App changed nothing.
- **Readback**: what a separate Agent MCP connection (or an Infra snapshot) returned afterwards.
- “Connection cut by the test”: the test aborted the request with `page.route`.

| # | Screenshot | Action | MCP call | Arguments | Record | Receipt | Readback |
|---|---|---|---|---|---|---|---|
| 1 | [01-form.webp](01-form.webp) | Hold a time and fill the booking page | `visitwise.slots.hold` | `{"slot_id":"slot:prv-1043446982:loc-la-0d082f5f5b:in_person:20261221T0940","patient_id":"pat-001","visit_reason_id":"back-pain"}` | hold hold-0001 on slot:prv-1043446982:loc-la-0d082f5f5b:in_person:20261221T0940 until 2026-12-19T09:10:00-08:00 | committed, version 18.1, request_id vw-web-d797063e-fab0-4911-b945-bdd58db8f16a |  |
|  |  |  | 15 more reads, not listed |  |  |  |  |
| 2 | [02-double-click.webp](02-double-click.webp) | Double-click Book this visit: one request, one appointment | `visitwise.appointments.book` | `{"hold_id":"hold-0001","patient_id":"pat-001","visit_reason_id":"back-pain","intake_answers":{"q-reason-detail":"None","q-medications":"None"},"coverage_id":"cov-001"}` | appointment appt-0078 (booked), notice ntc-0215 | committed, version 18.2, request_id vw-web-ccc88066-a9e8-4d6b-a9f4-3f0f8ef63b62 | holds.get hold-0001: booked (appt-0078), slot_unavailable_reason booked_by_household |
|  |  |  | 4 more reads, not listed |  |  |  |  |
| 3 | [03-second-form.webp](03-second-form.webp) | Hold another time and fill the booking page | `visitwise.slots.hold` | `{"slot_id":"slot:prv-1467464156:loc-la-1f0ccaff16:in_person:20261221T1000","patient_id":"pat-001","visit_reason_id":"arthritis"}` | hold hold-0002 on slot:prv-1467464156:loc-la-1f0ccaff16:in_person:20261221T1000 until 2026-12-19T09:10:00-08:00 | committed, version 18.3, request_id vw-web-5fcf4c1d-23a4-4a9c-94cb-83e722d1b8d6 |  |
|  |  |  | 12 more reads, not listed |  |  |  |  |
| 4 | [04-retried.webp](04-retried.webp) | Book this visit while the test drops the first reply (the App had committed): the page resends the same request_id, Core answers duplicate: true, and the confirmation opens without an error | `visitwise.appointments.book` | `{"hold_id":"hold-0002","patient_id":"pat-001","visit_reason_id":"arthritis","intake_answers":{"q-reason-detail":"None","q-pharmacy":"None","q-ortho-area":"Knee"},"coverage_id":"cov-001"}` | hold hold-0002 | no reply: connection cut by the test | 1 visit on slot:prv-1467464156:loc-la-1f0ccaff16:in_person:20261221T1000; 1 notice; holds.get hold-0002: booked (appt-0079), slot_unavailable_reason booked_by_household |
|  |  |  | `visitwise.appointments.book` | `{"hold_id":"hold-0002","patient_id":"pat-001","visit_reason_id":"arthritis","intake_answers":{"q-reason-detail":"None","q-pharmacy":"None","q-ortho-area":"Knee"},"coverage_id":"cov-001"}` | appointment appt-0079 (booked), notice ntc-0216 | committed, version 18.4 (duplicate: the earlier receipt returned), request_id vw-web-82cb0a16-fe34-42b0-b2e9-a166c50f43a4 |  |
|  |  |  | `visitwise.household.get` | `{}` |  | ok (read), version 18.4 |  |
|  |  |  | `visitwise.appointments.get` | `{"appointment_id":"appt-0079"}` | appointment appt-0079 (booked) | ok (read), version 18.4 |  |
|  |  |  | `visitwise.notices.list` | `{"appointment_id":"appt-0079"}` | 1 notices: ntc-0216 | ok (read), version 18.4 |  |
|  |  |  | `visitwise.practices.get` | `{"practice_id":"prac-la-1467464156"}` | practice prac-la-1467464156 | ok (read), version 18.4 |  |
