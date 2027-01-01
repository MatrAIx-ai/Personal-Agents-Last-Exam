# Out of network on the visit date, then self-pay

Workflow `out-of-network-self-pay`, written by `apps/visitwise/tests/browser/gui.test.cjs` against the PALE Web Host. The run was loaded from `apps/visitwise/seeds/default.json` through Infra `env.load_seed`; the virtual clock starts at 2026-12-19T09:00:00-08:00 (America/Los_Angeles); the viewport is 1600×1000.

- **Action**: unless it says otherwise, a real click, keystroke or page load in Chromium. A numbered row without a screenshot is an Infra or MCP step taken by the test, or a check that the row describes; the unnumbered rows under a step are more calls of that step.
- **MCP call** and **Arguments**: the Agent tool the GUI called through `/api/call`, and its arguments without request_id and expected_version. A step lists every write it sent; its reads are listed in full when the step says so, otherwise as the last two with a count of the rest. “No App call” means the page sent none.
- **Record**: the record the call names or returned. **Receipt**: the reply the page got, with the request_id of a write; a refused write also shows the expected_version it sent, and “nothing applied” means the App changed nothing.
- **Readback**: what a separate Agent MCP connection (or an Infra snapshot) returned afterwards.

| # | Screenshot | Action | MCP call | Arguments | Record | Receipt | Readback |
|---|---|---|---|---|---|---|---|
| 1 | [01-profile.webp](01-profile.webp) | Angela Stroth, CNM’s profile, plan “Mia: Aetna · PPO”: out of network, and one can still pay oneself | `visitwise.providers.availability` | `{"provider_id":"prv-1023223518","location_id":"loc-la-7d01063f8c","date_from":"2026-12-19","date_to":"2027-01-01"}` | prv-1023223518 2026-12-19..2027-01-01: 121 open | ok (read), version 16.0 |  |
|  |  |  | `visitwise.reviews.list` | `{"provider_id":"prv-1023223518","page":1,"sort":"relevant"}` | provider prv-1023223518 | ok (read), version 16.0 |  |
|  |  |  | 9 more reads, not listed |  |  |  |  |
| 2 | [02-held.webp](02-held.webp) | Hold 8:30 AM on 2026-12-21: the booking page marks aetna-ppo “Out of network on the visit date” and waits for another way to pay | `visitwise.slots.hold` | `{"slot_id":"slot:prv-1023223518:loc-la-7d01063f8c:in_person:20261221T0830","patient_id":"pat-003","visit_reason_id":"birth-control"}` | hold hold-0001 on slot:prv-1023223518:loc-la-7d01063f8c:in_person:20261221T0830 until 2026-12-19T09:10:00-08:00 | committed, version 16.1, request_id vw-web-3b5f0183-9a16-40c3-862b-9debb687ae75 |  |
|  |  |  | 4 more reads, not listed |  |  |  |  |
| 3 | [03-self-pay.webp](03-self-pay.webp) | Pay for this visit myself: the payment step switches to self-pay | `visitwise.household.get` | `{}` |  | ok (read), version 16.1 |  |
| 4 | [04-booked.webp](04-booked.webp) | Book this visit: booked as self-pay | `visitwise.appointments.book` | `{"hold_id":"hold-0001","patient_id":"pat-003","visit_reason_id":"birth-control","intake_answers":{"q-reason-detail":"None","q-allergies":false,"q-medications":"None","q-ob-pregnant":"No","q-ob-lmp":"None"},"self_pay":true}` | appointment appt-0078 (booked), notice ntc-0215 | committed, version 16.2, request_id vw-web-71089b96-3652-4419-a05e-9f7483a7b88d | appointments.get appt-0078: booked, coverage {"kind":"self_pay","coverage_id":null,"plan_id":null,"plan_name":null,"carrier_name":null,"member_id":null} |
|  |  |  | 4 more reads, not listed |  |  |  |  |
