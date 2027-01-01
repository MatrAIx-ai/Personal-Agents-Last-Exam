# Hold and book for a dependent (Mia, booked by her guardian), the notice, and the Mail record

Workflow `book-dependent`, written by `apps/visitwise/tests/browser/gui.test.cjs` against the PALE Web Host. The run was loaded from `apps/visitwise/seeds/default.json` through Infra `env.load_seed`; the virtual clock starts at 2026-12-19T09:00:00-08:00 (America/Los_Angeles); the viewport is 1600×1000.

- **Action**: unless it says otherwise, a real click, keystroke or page load in Chromium. A numbered row without a screenshot is an Infra or MCP step taken by the test, or a check that the row describes; the unnumbered rows under a step are more calls of that step.
- **MCP call** and **Arguments**: the Agent tool the GUI called through `/api/call`, and its arguments without request_id and expected_version. A step lists every write it sent; its reads are listed in full when the step says so, otherwise as the last two with a count of the rest. “No App call” means the page sent none.
- **Record**: the record the call names or returned. **Receipt**: the reply the page got, with the request_id of a write; a refused write also shows the expected_version it sent, and “nothing applied” means the App changed nothing.
- **Readback**: what a separate Agent MCP connection (or an Infra snapshot) returned afterwards.

| # | Screenshot | Action | MCP call | Arguments | Record | Receipt | Readback |
|---|---|---|---|---|---|---|---|
| 1 | [01-results.webp](01-results.webp) | Search pediatricians near 90034 with Mia’s plan: Dr. David Keene, MD is in network | `visitwise.specialties.list` | `{}` |  | ok (read), version 13.0 |  |
|  |  |  | `visitwise.plans.list` | `{"metro":"la"}` |  | ok (read), version 13.0 |  |
|  |  |  | 3 more reads, not listed |  |  |  |  |
| 2 | [02-profile-day.webp](02-profile-day.webp) | Click the 2026-12-21 cell of the row: the profile opens on that day for Mia; choose the reason “Abdominal Pain” | `visitwise.providers.availability` | `{"provider_id":"prv-1235219031","location_id":"loc-la-c1bbabf054","date_from":"2026-12-19","date_to":"2027-01-01"}` | prv-1235219031 2026-12-19..2027-01-01: 132 open | ok (read), version 13.0 |  |
|  |  |  | `visitwise.reviews.list` | `{"provider_id":"prv-1235219031","page":1,"sort":"relevant"}` | provider prv-1235219031 | ok (read), version 13.0 |  |
|  |  |  | 6 more reads, not listed |  |  |  |  |
| 3 | [03-held.webp](03-held.webp) | Click 10:30 AM: the time is held for 10 minutes and the booking page opens | `visitwise.slots.hold` | `{"slot_id":"slot:prv-1235219031:loc-la-c1bbabf054:in_person:20261221T1030","patient_id":"pat-003","visit_reason_id":"abdominal-pain"}` | hold hold-0001 on slot:prv-1235219031:loc-la-c1bbabf054:in_person:20261221T1030 until 2026-12-19T09:10:00-08:00 | committed, version 13.1, request_id vw-web-c8cd3df4-a878-4769-be75-3c29cd6c188e | providers.availability: slot:prv-1235219031:loc-la-c1bbabf054:in_person:20261221T1030 is held |
|  |  |  | 4 more reads, not listed |  |  |  |  |
| 4 | [04-form.webp](04-form.webp) | The booking page: reason, patient Mia (booked by her guardian), aetna-ppo in network on 2026-12-21, and 8 answers | No App call |  |  |  |  |
| 5 | [05-confirmed.webp](05-confirmed.webp) | Book this visit: the visit’s page with the confirmation | `visitwise.appointments.book` | `{"hold_id":"hold-0001","patient_id":"pat-003","visit_reason_id":"abdominal-pain","intake_answers":{"q-reason-detail":"None","q-medications":"None","q-pharmacy":"None","q-interpreter":"No","q-contact":"Phone call","q-ped-vaccines":"Yes","q-ped-forms":false,"…` | appointment appt-0078 (booked), notice ntc-0215 | committed, version 13.2, request_id vw-web-a2e5e566-7347-46d0-a5c9-bb9b8392bbc0 | appointments.get appt-0078: booked, patient pat-003, new patient; the slot reads booked; holds.get hold-0001: booked (appt-0078), slot_unavailable_reason booked_by_household |
|  |  |  | 4 more reads, not listed |  |  |  |  |
| 6 | [06-appointments.webp](06-appointments.webp) | All visits: the household’s upcoming visits, the soonest first; the new one is for Mia | `visitwise.household.get` | `{}` |  | ok (read), version 13.2 | appointments.list upcoming: 6 visits, including appt-0078 |
|  |  |  | `visitwise.appointments.list` | `{"when":"upcoming"}` | 6 appointments (upcoming) | ok (read), version 13.2 |  |
| 7 | [07-notice.webp](07-notice.webp) | Open the visit: its details, history and the notice to the account holder | `visitwise.household.get` | `{}` |  | ok (read), version 13.2 | notices.list appt-0078: ntc-0215 booking_confirmed, “Visit booked with Dr. David Keene, MD” |
|  |  |  | `visitwise.appointments.get` | `{"appointment_id":"appt-0078"}` | appointment appt-0078 (booked) | ok (read), version 13.2 |  |
|  |  |  | `visitwise.notices.list` | `{"appointment_id":"appt-0078"}` | 1 notices: ntc-0215 | ok (read), version 13.2 |  |
|  |  |  | `visitwise.practices.get` | `{"practice_id":"prac-la-1235219031"}` | practice prac-la-1235219031 | ok (read), version 13.2 |  |
| 8 |  | Infra publishes the notice’s outbound event with the Messaging Router (source urn:pale:app:visitwise:account:acct-patient-001) | `router.publish` | `{"request_id":"visitwise-ntc-0215-e13"}` | Router event router-47d197d1f20f7dd7f9084398e6394c6b | committed; the same request again: committed (duplicate) | mail.get: message router-47d197d1f20f7dd7f9084398e6394c6b in mail-patient-001, folder inbox |
| 9 | [08-mail-inbox.webp](08-mail-inbox.webp) | Mail’s own GUI on the same run (port 4332): the confirmation is in the account holder’s inbox | No App call |  |  |  |  |
| 10 | [09-mail-message.webp](09-mail-message.webp) | Open it in Mail: the notice text, which leaves out the visit reason and the answers | No App call |  |  |  |  |
