# The same booking sent twice: one appointment

Workflow `duplicate-retry`, written by `apps/visitwise/tests/browser/gui.test.cjs` against the PALE Web Host. The run was loaded from `apps/visitwise/seeds/seed-1.json` through Infra `env.load_seed`; the virtual clock starts at 2026-11-18 09:00 America/Los_Angeles; the viewport is 1600×1000.

- **Action**: unless it says otherwise, a real click, keystroke or page load in Chromium. A numbered row without a screenshot is an Infra or MCP step taken by the test; the unnumbered rows under a step are more calls of that step.
- **MCP call** and **Arguments**: the Agent tool the GUI called through `/api/call`, and its arguments without request_id and expected_version. A step lists every write it sent; its reads are listed in full when the step says so, otherwise as the last two with a count of the rest. “No App call” means the page sent none.
- **Record**: the record the call names or returned. **Receipt**: the reply the page got, with the request_id of a write; a refused write also shows the expected_version it sent, and “nothing applied” means the App changed nothing.
- **Readback**: what a separate Agent MCP connection (or an Infra snapshot) returned afterwards.
- “Connection cut by the test”: the test aborted the request with `page.route`.

| # | Screenshot | Action | MCP call | Arguments | Record | Receipt | Readback |
|---|---|---|---|---|---|---|---|
| 1 | [01-form.png](01-form.png) | Hold a time and fill the booking page | `visitwise.slots.hold` | `{"slot_id":"slot:prv-0013:loc-0013:in_person:20261119T0730","patient_id":"pat-001"}` | hold hold-0001 on slot:prv-0013:loc-0013:in_person:20261119T0730 until 2026-11-18T09:10:00-08:00 | committed, version 10.1, request_id vw-web-1b8679d0-5c3c-4c30-9317-b8ad3bfecfed |  |
|  |  |  | 40 more reads, not listed |  |  |  |  |
| 2 | [02-double-click.png](02-double-click.png) | Double-click Book this visit: one request, one appointment | `visitwise.appointments.book` | `{"hold_id":"hold-0001","patient_id":"pat-001","visit_reason_id":"eye-exam","intake_answers":{"q-reason-detail":"None","q-allergies":false,"q-pharmacy":"None","q-records":false,"q-oph-drops":false},"coverage_id":"cov-001"}` | appointment appt-0078 (booked), notice ntc-0172 | committed, version 10.2, request_id vw-web-c140d3fe-b61f-4e7c-ae14-8443d09a3a59 | appointments.list: 1 visit on slot:prv-0013:loc-0013:in_person:20261119T0730; holds.get hold-0001: booked (appt-0078) |
|  |  |  | 4 more reads, not listed |  |  |  |  |
| 3 | [03-second-form.png](03-second-form.png) | Hold another time and fill the booking page | `visitwise.slots.hold` | `{"slot_id":"slot:prv-0017:loc-0018:in_person:20261120T0930","patient_id":"pat-001"}` | hold hold-0002 on slot:prv-0017:loc-0018:in_person:20261120T0930 until 2026-11-18T09:10:00-08:00 | committed, version 10.3, request_id vw-web-ea6bf3f5-70cf-4b7c-a982-4c87a49c8fb5 |  |
|  |  |  | 33 more reads, not listed |  |  |  |  |
| 4 | [04-retried.png](04-retried.png) | Book this visit while the test drops the first reply (the App had committed): the page resends the same request_id, Core answers duplicate: true with the stored receipt, and the confirmation opens without an error | `visitwise.appointments.book` | `{"hold_id":"hold-0002","patient_id":"pat-001","visit_reason_id":"new-patient-visit","intake_answers":{"q-reason-detail":"None","q-allergies":false,"q-medications":"None","q-fm-forms":false},"coverage_id":"cov-001"}` | hold hold-0002 | no reply: connection cut by the test | appointments.list: 1 visit on slot:prv-0017:loc-0018:in_person:20261120T0930 (appt-0079); notices.list: 1 notice; holds.get hold-0002: booked (appt-0079); the dropped first reply: committed, version 10.4 |
|  |  |  | `visitwise.appointments.book` | `{"hold_id":"hold-0002","patient_id":"pat-001","visit_reason_id":"new-patient-visit","intake_answers":{"q-reason-detail":"None","q-allergies":false,"q-medications":"None","q-fm-forms":false},"coverage_id":"cov-001"}` | appointment appt-0079 (booked), notice ntc-0173 | committed, version 10.4 (duplicate: the earlier receipt returned), request_id vw-web-04e51169-79b9-440e-b992-85da70c188c1 |  |
|  |  |  | `visitwise.household.get` | `{}` |  | ok (read), version 10.4 |  |
|  |  |  | `visitwise.appointments.get` | `{"appointment_id":"appt-0079"}` | appointment appt-0079 (booked) | ok (read), version 10.4 |  |
|  |  |  | `visitwise.notices.list` | `{"appointment_id":"appt-0079"}` | 1 notices: ntc-0173 | ok (read), version 10.4 |  |
|  |  |  | `visitwise.practices.get` | `{"practice_id":"prac-015"}` | practice prac-015 | ok (read), version 10.4 |  |

Row 4: the first request reached the App and committed (version 10.4, appointment appt-0079). The test fetched that reply with `route.fetch()` and then aborted the page’s request, so the page saw a lost connection. The second request is the bridge’s own single resend with the same request_id (`vw-web-04e51169-79b9-440e-b992-85da70c188c1`). The browser logs the aborted request as a console error; that one is expected.
