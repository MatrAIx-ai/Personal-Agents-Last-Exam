# Move a visit to another time

Workflow `reschedule`, written by `apps/visitwise/tests/browser/gui.test.cjs` against the PALE Web Host. The run was loaded from `apps/visitwise/seeds/default.json` through Infra `env.load_seed`; the virtual clock starts at 2026-12-19T09:00:00-08:00 (America/Los_Angeles); the viewport is 1600×1000.

- **Action**: unless it says otherwise, a real click, keystroke or page load in Chromium. A numbered row without a screenshot is an Infra or MCP step taken by the test, or a check that the row describes; the unnumbered rows under a step are more calls of that step.
- **MCP call** and **Arguments**: the Agent tool the GUI called through `/api/call`, and its arguments without request_id and expected_version. A step lists every write it sent; its reads are listed in full when the step says so, otherwise as the last two with a count of the rest. “No App call” means the page sent none.
- **Record**: the record the call names or returned. **Receipt**: the reply the page got, with the request_id of a write; a refused write also shows the expected_version it sent, and “nothing applied” means the App changed nothing.
- **Readback**: what a separate Agent MCP connection (or an Infra snapshot) returned afterwards.

| # | Screenshot | Action | MCP call | Arguments | Record | Receipt | Readback |
|---|---|---|---|---|---|---|---|
| 1 | [01-pick.webp](01-pick.webp) | Appointments, Reschedule on the visit: the office’s open times for the next two weeks | `visitwise.providers.get` | `{"provider_id":"prv-1043446982","patient_id":"pat-001"}` | provider prv-1043446982, saved false | ok (read), version 20.2 |  |
|  |  |  | `visitwise.providers.availability` | `{"provider_id":"prv-1043446982","location_id":"loc-la-0d082f5f5b","visit_type":"in_person","date_from":"2026-12-19","date_to":"2027-01-01"}` | prv-1043446982 2026-12-19..2027-01-01: 99 open | ok (read), version 20.2 |  |
|  |  |  | 4 more reads, not listed |  |  |  |  |
| 2 | [02-confirm.webp](02-confirm.webp) | Pick 2026-12-26 at 8:30 AM: the time is held and the page asks to move the visit | `visitwise.slots.hold` | `{"slot_id":"slot:prv-1043446982:loc-la-0d082f5f5b:in_person:20261226T0830","patient_id":"pat-001","visit_reason_id":"back-pain"}` | hold hold-0002 on slot:prv-1043446982:loc-la-0d082f5f5b:in_person:20261226T0830 until 2026-12-19T09:10:00-08:00 | committed, version 20.3, request_id vw-web-b4d97f2a-5296-478a-8ba4-32035f505537 |  |
|  |  |  | 4 more reads, not listed |  |  |  |  |
| 3 | [03-moved.webp](03-moved.webp) | Move the visit: the new visit with its confirmation | `visitwise.appointments.reschedule` | `{"appointment_id":"appt-0078","hold_id":"hold-0002"}` | appointment appt-0079 (booked), notice ntc-0216 | committed, version 20.4, request_id vw-web-0dec7801-2da6-4803-b0e7-d1ea43213897 | appointments.get appt-0078: rescheduled, replaced by appt-0079 |
|  |  |  | 4 more reads, not listed |  |  |  |  |
