# Reload, back/forward and direct visits to every route; unknown ids

Workflow `navigation`, written by `apps/visitwise/tests/browser/gui.test.cjs` against the PALE Web Host. The run was loaded from `apps/visitwise/seeds/seed-1.json` through Infra `env.load_seed`; the virtual clock starts at 2026-12-19T09:00:00-08:00 (America/Los_Angeles); the viewport is 1600×1000.

- **Action**: unless it says otherwise, a real click, keystroke or page load in Chromium. A numbered row without a screenshot is an Infra or MCP step taken by the test, or a check that the row describes; the unnumbered rows under a step are more calls of that step.
- **MCP call** and **Arguments**: the Agent tool the GUI called through `/api/call`, and its arguments without request_id and expected_version. A step lists every write it sent; its reads are listed in full when the step says so, otherwise as the last two with a count of the rest. “No App call” means the page sent none.
- **Record**: the record the call names or returned. **Receipt**: the reply the page got, with the request_id of a write; a refused write also shows the expected_version it sent, and “nothing applied” means the App changed nothing.
- **Readback**: what a separate Agent MCP connection (or an Infra snapshot) returned afterwards.

| # | Screenshot | Action | MCP call | Arguments | Record | Receipt | Readback |
|---|---|---|---|---|---|---|---|
| 1 | [01-direct-home.png](01-direct-home.png) | Direct visit to /: “Find a clinician nearby, see their open times and book”, ready in 630 ms after 4 App calls (all listed); a reload (ready in 610 ms) shows the same page and state | `visitwise.household.get` | `{}` |  | ok (read), version 11.1 |  |
|  |  |  | `visitwise.search` | `{"specialty_id":"family-physicians","sort":"rating","zip":"90034"}` | 1 results, page 1 of 1: prv-z462768 | ok (read), version 11.1 |  |
|  |  |  | `visitwise.search` | `{"specialty_id":"pediatricians","sort":"soonest","zip":"90034"}` | 3 results, page 1 of 1: prv-z740118, prv-z340286, prv-z12637 | ok (read), version 11.1 |  |
|  |  |  | `visitwise.appointments.list` | `{"when":"upcoming"}` | 2 appointments (upcoming) | ok (read), version 11.1 |  |
| 2 | [02-direct-results.png](02-direct-results.png) | Direct visit to /search?specialty=pediatricians&zip=90034&sort=distance&new=1: “3 providers”, ready in 431 ms after 2 App calls (all listed); a reload (ready in 439 ms) shows the same page and state | `visitwise.household.get` | `{}` |  | ok (read), version 11.1 |  |
|  |  |  | `visitwise.search` | `{"specialty_id":"pediatricians","zip":"90034","new_patients":true,"sort":"distance","date_from":"2026-12-19","date_to":"2026-12-31"}` | 3 results, page 1 of 1: prv-z740118, prv-z340286, prv-z12637 | ok (read), version 11.1 |  |
| 3 | [03-direct-provider.png](03-direct-provider.png) | Direct visit to /doctor/prv-z740118?day=2026-12-21&loc=loc-ghdkiabpml: “Dr. Daniel Maghen, MD”, ready in 707 ms after 4 App calls (all listed); a reload (ready in 717 ms) shows the same page and state | `visitwise.household.get` | `{}` |  | ok (read), version 11.1 |  |
|  |  |  | `visitwise.providers.get` | `{"provider_id":"prv-z740118","patient_id":"pat-001"}` | provider prv-z740118, saved true | ok (read), version 11.1 |  |
|  |  |  | `visitwise.providers.availability` | `{"provider_id":"prv-z740118","location_id":"loc-ghdkiabpml","date_from":"2026-12-19","date_to":"2027-01-01"}` | prv-z740118 2026-12-19..2027-01-01: 55 open | ok (read), version 11.1 |  |
|  |  |  | `visitwise.reviews.list` | `{"provider_id":"prv-z740118","page":1,"sort":"newest"}` | provider prv-z740118 | ok (read), version 11.1 |  |
| 4 | [04-direct-specialties.png](04-direct-specialties.png) | Direct visit to /specialties: “Browse care by specialty”, ready in 246 ms after 1 App call (all listed); a reload (ready in 236 ms) shows the same page and state | `visitwise.household.get` | `{}` |  | ok (read), version 11.1 |  |
| 5 | [05-direct-specialty.png](05-direct-specialty.png) | Direct visit to /specialties/pediatricians: “7 Pediatricians you can book in Los Angeles County (dev seed)”, ready in 612 ms after 3 App calls (all listed); a reload (ready in 562 ms) shows the same page and state | `visitwise.household.get` | `{}` |  | ok (read), version 11.1 |  |
|  |  |  | `visitwise.specialties.get` | `{"specialty_id":"pediatricians"}` | specialty pediatricians | ok (read), version 11.1 |  |
|  |  |  | `visitwise.search` | `{"specialty_id":"pediatricians","zip":"90034","date_from":"2026-12-19","date_to":"2026-12-25","include_later":true}` | 3 results, page 1 of 1: prv-z740118, prv-z340286, prv-z12637 | ok (read), version 11.1 |  |
| 6 | [06-direct-book.png](06-direct-book.png) | Direct visit to /book/hold-0001?patient=pat-001&plan=aetna-ppo&back=%2Fdoctor%2Fprv-z740118%3Fpatient%3Dpat-001%26plan%3Daetna-ppo%26loc%3Dloc-ghdkiabpml%26day%3D2026-12-21: “Book your visit with Dr. Daniel Maghen, MD”, ready in 493 ms after 3 App calls (all listed); a reload (ready in 488 ms) shows the same page and state | `visitwise.household.get` | `{}` |  | ok (read), version 11.1 |  |
|  |  |  | `visitwise.providers.get` | `{"provider_id":"prv-z740118","patient_id":"pat-001"}` | provider prv-z740118, saved true | ok (read), version 11.1 |  |
|  |  |  | `visitwise.practices.get` | `{"practice_id":"prac-daniel-maghen-md"}` | practice prac-daniel-maghen-md | ok (read), version 11.1 |  |
| 7 | [07-direct-appointments.png](07-direct-appointments.png) | Direct visit to /appointments?tab=past: “Your visits”, ready in 376 ms after 2 App calls (all listed); a reload (ready in 367 ms) shows the same page and state | `visitwise.household.get` | `{}` |  | ok (read), version 11.1 |  |
|  |  |  | `visitwise.appointments.list` | `{"when":"past"}` | 27 appointments (past) | ok (read), version 11.1 |  |
| 8 | [08-direct-appointment.png](08-direct-appointment.png) | Direct visit to /appointments/appt-0028: “Follow-up visit with Dr. Daniel J Lee, DO”, ready in 662 ms after 4 App calls (all listed); a reload (ready in 696 ms) shows the same page and state | `visitwise.household.get` | `{}` |  | ok (read), version 11.1 |  |
|  |  |  | `visitwise.appointments.get` | `{"appointment_id":"appt-0028"}` | appointment appt-0028 (booked) | ok (read), version 11.1 |  |
|  |  |  | `visitwise.notices.list` | `{"appointment_id":"appt-0028"}` | 2 notices: ntc-0060, ntc-0058 | ok (read), version 11.1 |  |
|  |  |  | `visitwise.practices.get` | `{"practice_id":"prac-family-care-specialists-medical-corporation"}` | practice prac-family-care-specialists-medical-corporation | ok (read), version 11.1 |  |
| 9 | [09-deep-link-open.png](09-deep-link-open.png) | Deep link /open?route_id=vw-appointments&object_id=appt-0028: the address becomes /appointments/appt-0028, the same visit page | `visitwise.notices.list` | `{"appointment_id":"appt-0028"}` | 2 notices: ntc-0060, ntc-0058 | ok (read), version 11.1 |  |
|  |  |  | `visitwise.practices.get` | `{"practice_id":"prac-family-care-specialists-medical-corporation"}` | practice prac-family-care-specialists-medical-corporation | ok (read), version 11.1 |  |
|  |  |  | 2 more reads, not listed |  |  |  |  |
| 10 | [10-deep-link-object-id.png](10-deep-link-object-id.png) | Deep link /appointments?object_id=appt-0028: the address becomes /appointments/appt-0028, the same visit page | `visitwise.notices.list` | `{"appointment_id":"appt-0028"}` | 2 notices: ntc-0060, ntc-0058 | ok (read), version 11.1 |  |
|  |  |  | `visitwise.practices.get` | `{"practice_id":"prac-family-care-specialists-medical-corporation"}` | practice prac-family-care-specialists-medical-corporation | ok (read), version 11.1 |  |
|  |  |  | 2 more reads, not listed |  |  |  |  |
| 11 | [11-back.png](11-back.png) | Home → All specialties → Pediatricians → Search with more filters, then Back: the specialty page again | `visitwise.specialties.get` | `{"specialty_id":"pediatricians"}` | specialty pediatricians | ok (read), version 11.1 |  |
|  |  |  | `visitwise.search` | `{"specialty_id":"pediatricians","zip":"90034","date_from":"2026-12-19","date_to":"2026-12-25","include_later":true}` | 3 results, page 1 of 1: prv-z740118, prv-z340286, prv-z12637 | ok (read), version 11.1 |  |
|  |  |  | 11 more reads, not listed |  |  |  |  |
| 12 | [12-forward.png](12-forward.png) | Back again, then Forward twice: the same results page and state | `visitwise.household.get` | `{}` |  | ok (read), version 11.1 |  |
|  |  |  | `visitwise.household.get` | `{}` |  | ok (read), version 11.1 |  |
|  |  |  | `visitwise.specialties.get` | `{"specialty_id":"pediatricians"}` | specialty pediatricians | ok (read), version 11.1 |  |
|  |  |  | `visitwise.search` | `{"specialty_id":"pediatricians","zip":"90034","date_from":"2026-12-19","date_to":"2026-12-25","include_later":true}` | 3 results, page 1 of 1: prv-z740118, prv-z340286, prv-z12637 | ok (read), version 11.1 |  |
|  |  |  | `visitwise.household.get` | `{}` |  | ok (read), version 11.1 |  |
|  |  |  | `visitwise.search` | `{"specialty_id":"pediatricians","zip":"90034","date_from":"2026-12-19","date_to":"2026-12-31"}` | 3 results, page 1 of 1: prv-z740118, prv-z340286, prv-z12637 | ok (read), version 11.1 |  |
| 13 | [13-unknown-provider.png](13-unknown-provider.png) | Direct visit to /doctor/prv-does-not-exist: “We couldn’t find that clinician” | `visitwise.providers.get` | `{"provider_id":"prv-does-not-exist","patient_id":"pat-001"}` | provider prv-does-not-exist | not_found: “No provider has the id prv-does-not-exist.”, nothing applied |  |
|  |  |  | `visitwise.reviews.list` | `{"provider_id":"prv-does-not-exist","page":1,"sort":"newest"}` | provider prv-does-not-exist | not_found: “No provider has the id prv-does-not-exist.”, nothing applied |  |
|  |  |  | 1 more read, not listed |  |  |  |  |
| 14 | [14-unknown-specialty.png](14-unknown-specialty.png) | Direct visit to /specialties/no-such-specialty: “We couldn’t find that specialty” | `visitwise.specialties.get` | `{"specialty_id":"no-such-specialty"}` | specialty no-such-specialty | not_found: “No specialty has the id no-such-specialty.”, nothing applied |  |
|  |  |  | `visitwise.search` | `{"specialty_id":"no-such-specialty","zip":"90034","date_from":"2026-12-19","date_to":"2026-12-25","include_later":true}` | specialty no-such-specialty | not_found: “No specialty has the id no-such-specialty.”, nothing applied |  |
|  |  |  | 1 more read, not listed |  |  |  |  |
| 15 | [15-unknown-appointment.png](15-unknown-appointment.png) | Direct visit to /appointments/appt-does-not-exist: “We couldn’t find that visit” | `visitwise.appointments.get` | `{"appointment_id":"appt-does-not-exist"}` | appointment appt-does-not-exist | not_found: “No appointment has the id appt-does-not-exist.”, nothing applied |  |
|  |  |  | `visitwise.notices.list` | `{"appointment_id":"appt-does-not-exist"}` | appointment appt-does-not-exist | not_found: “No appointment has the id appt-does-not-exist.”, nothing applied |  |
|  |  |  | 1 more read, not listed |  |  |  |  |
| 16 | [16-unknown-book.png](16-unknown-book.png) | Direct visit to /book/hold-does-not-exist: “We couldn’t find that time” | `visitwise.household.get` | `{}` |  | ok (read), version 11.1 |  |
|  |  |  | `visitwise.holds.get` | `{"hold_id":"hold-does-not-exist"}` | hold hold-does-not-exist | not_found: “No hold has the id hold-does-not-exist.”, nothing applied |  |
| 17 | [17-unknown-path.png](17-unknown-path.png) | Direct visit to /no-such-page: “Page not found” | `visitwise.household.get` | `{}` |  | ok (read), version 11.1 |  |
| 18 | [18-released.png](18-released.png) | On the booking page, Let this time go: the hold is released and the profile opens again | `visitwise.slots.release` | `{"hold_id":"hold-0001"}` | hold hold-0001 on slot:prv-z740118:loc-ghdkiabpml:in_person:20261221T0830 (released) | committed, version 11.2, request_id vw-web-d80d2918-ca80-4d76-9ccd-76b2e8b9ed0b | holds.get hold-0001: released; providers.availability: slot:prv-z740118:loc-ghdkiabpml:in_person:20261221T0830 reads open |
|  |  |  | 7 more reads, not listed |  |  |  |  |
| 19 | [19-released-back.png](19-released-back.png) | Back: the booking page reads the hold (holds.get: released), says the time was let go, disables Book and offers Hold it again | `visitwise.household.get` | `{}` |  | ok (read), version 11.2 |  |
|  |  |  | `visitwise.holds.get` | `{"hold_id":"hold-0001"}` | hold hold-0001 on slot:prv-z740118:loc-ghdkiabpml:in_person:20261221T0830 (released) | ok (read), version 11.2 |  |
|  |  |  | `visitwise.providers.get` | `{"provider_id":"prv-z740118","patient_id":"pat-001"}` | provider prv-z740118, saved true | ok (read), version 11.2 |  |
|  |  |  | `visitwise.practices.get` | `{"practice_id":"prac-daniel-maghen-md"}` | practice prac-daniel-maghen-md | ok (read), version 11.2 |  |
