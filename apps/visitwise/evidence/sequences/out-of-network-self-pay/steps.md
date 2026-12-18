# Out of network on the visit date, then self-pay

Workflow `out-of-network-self-pay`, written by `apps/visitwise/tests/browser/gui.test.cjs` against the PALE Web Host. The run was loaded from `apps/visitwise/seeds/seed-1.json` through Infra `env.load_seed`; the virtual clock starts at 2026-11-18 09:00 America/Los_Angeles; the viewport is 1600×1000.

- **Action**: unless it says otherwise, a real click, keystroke or page load in Chromium. A numbered row without a screenshot is an Infra or MCP step taken by the test; the unnumbered rows under a step are more calls of that step.
- **MCP call** and **Arguments**: the Agent tool the GUI called through `/api/call`, and its arguments without request_id and expected_version. A step lists every write it sent; its reads are listed in full when the step says so, otherwise as the last two with a count of the rest. “No App call” means the page sent none.
- **Record**: the record the call names or returned. **Receipt**: the reply the page got, with the request_id of a write; a refused write also shows the expected_version it sent, and “nothing applied” means the App changed nothing.
- **Readback**: what a separate Agent MCP connection (or an Infra snapshot) returned afterwards.

| # | Screenshot | Action | MCP call | Arguments | Record | Receipt | Readback |
|---|---|---|---|---|---|---|---|
| 1 | [01-profile.png](01-profile.png) | Dr. Tiana Gaines, MD’s profile, Plan and patient: “Mia: Harborline Health · Choice EPO”: the card says the plan is not in network and self-pay is possible | `visitwise.providers.availability` | `{"provider_id":"prv-0013","location_id":"loc-0013","date_from":"2026-11-18","date_to":"2026-12-01"}` | prv-0013 2026-11-18..2026-12-01: 124 open | ok (read), version 8.0 |  |
|  |  |  | `visitwise.reviews.list` | `{"provider_id":"prv-0013","page":1,"sort":"newest"}` | provider prv-0013 | ok (read), version 8.0 |  |
|  |  |  | 8 more reads, not listed |  |  |  |  |
| 2 | [02-held.png](02-held.png) | Pick 2026-11-19 and hold 7:30 AM: the booking page chooses harborline-epo, marked “Not in network on the visit date” | `visitwise.slots.hold` | `{"slot_id":"slot:prv-0013:loc-0013:in_person:20261119T0730","patient_id":"pat-003"}` | hold hold-0001 on slot:prv-0013:loc-0013:in_person:20261119T0730 until 2026-11-18T09:10:00-08:00 | committed, version 8.1, request_id vw-web-97505683-3b49-4b78-9c86-4ca5f905ef1d |  |
|  |  |  | 30 more reads, not listed |  |  |  |  |
| 3 | [03-out-of-network.png](03-out-of-network.png) | Book this visit: the App answers out_of_network; the page names the plan and the date and offers to pay for the visit | `visitwise.appointments.book` | `{"hold_id":"hold-0001","patient_id":"pat-003","visit_reason_id":"eye-exam","intake_answers":{"q-reason-detail":"None","q-allergies":false,"q-pharmacy":"None","q-records":false,"q-oph-drops":false},"coverage_id":"cov-004"}` | hold hold-0001 | out_of_network: “Dr. Tiana Gaines, MD does not take Harborline Choice EPO on 2026-11-19. Book with self_pay true to pay yourself.”, request_id vw-web-3f74ad59-6071-49b6-ae8d-1b74f931592a, expected 8.1, nothing applied | appointments.list: nothing booked on slot:prv-0013:loc-0013:in_person:20261119T0730 |
| 4 | [04-self-pay.png](04-self-pay.png) | Pay for this visit myself: the payment step switches to self-pay | `visitwise.providers.availability` | `{"provider_id":"prv-0013","location_id":"loc-0013","date_from":"2026-11-19","date_to":"2026-11-19"}` | prv-0013 2026-11-19..2026-11-19: 13 open | ok (read), version 8.1 |  |
|  |  |  | `visitwise.practices.get` | `{"practice_id":"prac-011"}` | practice prac-011 | ok (read), version 8.1 |  |
|  |  |  | 3 more reads, not listed |  |  |  |  |
| 5 | [05-booked.png](05-booked.png) | Book this visit: booked as self-pay | `visitwise.appointments.book` | `{"hold_id":"hold-0001","patient_id":"pat-003","visit_reason_id":"eye-exam","intake_answers":{"q-reason-detail":"None","q-allergies":false,"q-pharmacy":"None","q-records":false,"q-oph-drops":false},"self_pay":true}` | appointment appt-0078 (booked), notice ntc-0172 | committed, version 8.2, request_id vw-web-318f09aa-a274-4fc1-bddd-cfdf5eefd160 | appointments.get appt-0078: booked, coverage {"kind":"self_pay","coverage_id":null,"plan_id":null,"plan_name":null,"carrier_name":null,"member_id":null} |
|  |  |  | 4 more reads, not listed |  |  |  |  |
